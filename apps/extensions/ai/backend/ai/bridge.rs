//! The connection to the service on the host.

use axum::http::{Method, StatusCode};
use sha2::{Digest, Sha256};
use shared::response::ApiResponse;
use std::{
    path::PathBuf,
    sync::LazyLock,
    time::{Duration, Instant},
};

const BRIDGE: &str = include_str!("host/bridge.py");
const PANEL_MCP: &str = include_str!("host/panel_mcp.py");
const FILES: [(&str, &str); 6] = [
    ("bridge.py", BRIDGE),
    ("panel_mcp.py", PANEL_MCP),
    ("install.sh", include_str!("host/install.sh")),
    ("agents.md", include_str!("host/agents.md")),
    ("users.md", include_str!("host/users.md")),
    ("memory.md", include_str!("host/memory.md")),
];

/// The compose files of the panel mount a folder of the host here. A socket in it reaches the
/// host without a change to the compose file.
static FOLDER: LazyLock<PathBuf> = LazyLock::new(|| {
    std::env::var_os("ZEUS_AI_DIR")
        .map_or_else(|| "/var/lib/calagopus/zeus-ai".into(), PathBuf::from)
});

static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    let builder = reqwest::Client::builder()
        .no_proxy()
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(45));
    #[cfg(unix)]
    let builder = builder.unix_socket(FOLDER.join("bridge.sock"));

    builder
        .build()
        .expect("the client for the ai bridge has no invalid options")
});

/// Everywhere but on Windows the address is only a name, the client always uses the socket.
#[cfg(unix)]
static ADDRESS: LazyLock<String> = LazyLock::new(|| "http://bridge".into());
#[cfg(not(unix))]
static ADDRESS: LazyLock<String> = LazyLock::new(|| {
    std::env::var("ZEUS_AI_DEV_URL").unwrap_or_else(|_| "http://127.0.0.1:1".into())
});

/// The same number that `build_id` in bridge.py makes of its files.
pub static BUILD: LazyLock<String> = LazyLock::new(|| {
    let mut hasher = Sha256::new();
    for file in [BRIDGE, PANEL_MCP] {
        hasher.update(file.as_bytes());
        hasher.update([0]);
    }

    hasher
        .finalize()
        .iter()
        .take(8)
        .map(|byte| format!("{byte:02x}"))
        .collect()
});

/// Puts the files for the installation into the folder that the host can see.
pub fn provide_files() {
    let folder = FOLDER.join("setup");
    let result = std::fs::create_dir_all(&folder).and_then(|()| {
        for (name, content) in FILES {
            let path = folder.join(name);
            if std::fs::read(&path).is_ok_and(|old| old == content.as_bytes()) {
                continue;
            }
            std::fs::write(path, content)?;
        }

        Ok(())
    });

    if let Err(err) = result {
        tracing::warn!(
            folder = %folder.display(),
            "zeus: cannot provide the files of the ai service: {err}"
        );
    }
}

/// An update of Zeus brings new files for the service as well. It takes them over as soon as no
/// chat is being answered.
pub async fn keep_current() {
    let identity = Identity {
        uuid: uuid::Uuid::nil(),
        username: "Zeus".into(),
        admin: true,
    };

    for _ in 0..60 {
        match Request::get("/health").send(&identity).await {
            Ok(health) if health["build"] == BUILD.as_str() => return,
            Ok(_) => {
                if Request::post("/update").send(&identity).await.is_ok() {
                    tracing::info!("zeus: the ai service on the host was updated");
                    return;
                }
            }
            // Not installed, or not started yet.
            Err(_) => {}
        }
        tokio::time::sleep(Duration::from_secs(60)).await;
    }
}

/// Who a request is made for. The bridge trusts this without checking it again.
#[derive(Clone)]
pub struct Identity {
    pub uuid: uuid::Uuid,
    pub username: String,
    pub admin: bool,
}

pub struct Request<'a> {
    pub method: Method,
    pub path: &'a str,
    pub query: &'a [(&'a str, &'a str)],
    pub body: Option<serde_json::Value>,
}

impl<'a> Request<'a> {
    pub fn new(method: Method, path: &'a str) -> Self {
        Self {
            method,
            path,
            query: &[],
            body: None,
        }
    }

    pub fn get(path: &'a str) -> Self {
        Self::new(Method::GET, path)
    }

    pub fn post(path: &'a str) -> Self {
        Self::new(Method::POST, path)
    }

    pub fn query(mut self, query: &'a [(&'a str, &'a str)]) -> Self {
        self.query = query;
        self
    }

    pub fn body(mut self, body: serde_json::Value) -> Self {
        self.body = Some(body);
        self
    }

    pub async fn send_raw(self, identity: &Identity) -> Result<reqwest::Response, ApiResponse> {
        let started = Instant::now();
        let mut request = CLIENT
            .request(self.method, format!("{}{}", *ADDRESS, self.path))
            .query(self.query)
            .header("X-Zeus-User", percent_encode(&identity.username))
            .header("X-Zeus-User-Id", identity.uuid.to_string())
            .header(
                "X-Zeus-Scope",
                if identity.admin { "admin" } else { "user" },
            );
        if let Some(body) = &self.body {
            request = request.json(body);
        }

        let response = request.send().await.map_err(|err| {
            tracing::debug!(elapsed = ?started.elapsed(), "zeus: ai bridge: {err:?}");
            let (message, status) = if err.is_timeout() && !err.is_connect() {
                (
                    "the ai service on the host takes too long to answer",
                    StatusCode::GATEWAY_TIMEOUT,
                )
            } else {
                (
                    "the ai service on the host is not running",
                    StatusCode::SERVICE_UNAVAILABLE,
                )
            };
            ApiResponse::error(message).with_status(status)
        })?;
        if response.status().is_success() {
            return Ok(response);
        }

        let status =
            StatusCode::from_u16(response.status().as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
        let message = response
            .json::<serde_json::Value>()
            .await
            .ok()
            .and_then(|body| body["error"].as_str().map(String::from))
            .unwrap_or_else(|| "the ai service on the host had a problem".into());

        Err(ApiResponse::error(message).with_status(status))
    }

    pub async fn send(self, identity: &Identity) -> Result<serde_json::Value, ApiResponse> {
        self.send_raw(identity).await?.json().await.map_err(|err| {
            tracing::warn!("zeus: unreadable answer of the ai bridge: {err:?}");
            ApiResponse::error("the ai service on the host sent an unreadable answer")
                .with_status(StatusCode::BAD_GATEWAY)
        })
    }
}

/// Headers can only hold ASCII, names can be anything.
fn percent_encode(value: &str) -> String {
    value.bytes().map(|byte| format!("%{byte:02X}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_survive_a_header() {
        assert_eq!(percent_encode("aé\n"), "%61%C3%A9%0A");
    }

    #[test]
    fn the_host_files_have_unix_line_ends() {
        for (name, content) in FILES {
            assert!(!content.contains('\r'), "{name} has windows line ends");
        }
    }
}
