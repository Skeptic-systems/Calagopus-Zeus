//! Messages to the players. Most games take them from their console, which schedules can write to.
//! For games that only listen to their remote console, the schedule asks the panel to do it.

use crate::modules::olympia::{
    self,
    format::encoding,
    games::{Game, Lookup, Remote, RemoteProtocol},
    query::{Target, battleye, rcon},
    status,
};
use regex::Regex;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use shared::{State, models::server::Server};
use tokio::io::AsyncReadExt;

pub const KEY_HEADER: &str = "X-Zeus-Key";
const LONGEST: usize = 300;
const LARGEST_FILE: u64 = 1024 * 1024;

/// How the schedules of a server reach its players.
pub enum Channel {
    Console(&'static Game),
    Panel {
        url: String,
        key: String,
    },
    /// The game could be reached over its remote console, but it is off or has no allocation.
    Closed,
    None,
}

impl Channel {
    pub fn name(&self) -> &'static str {
        match self {
            Self::Console(_) => "console",
            Self::Panel { .. } => "remote",
            Self::Closed => "closed",
            Self::None => "none",
        }
    }

    /// The step that writes this into the chat. A message that gets lost stops nothing.
    pub fn say(&self, text: &str) -> Option<Value> {
        match self {
            Self::Console(game) => Some(json!({
                "type": "send_command",
                "ignore_failure": true,
                "command": game.say(text)?,
            })),
            Self::Panel { url, key } => Some(json!({
                "type": "http_request",
                "ignore_failure": true,
                "method": "post",
                "url": url,
                "headers": [{ "name": KEY_HEADER, "value": key }],
                "body": text,
                "timeout": 20_000,
            })),
            Self::Closed | Self::None => None,
        }
    }
}

/// Lets a schedule write to the players of its own server and nothing else.
pub fn key(state: &State, server: uuid::Uuid) -> String {
    let mut hash = Sha256::new();
    hash.update(b"zeus schedules say\0");
    hash.update(state.env.app_encryption_key.as_bytes());
    hash.update(server.as_bytes());

    hash.finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

pub async fn channel(
    state: &State,
    server: &Server,
    game: Option<&'static Game>,
) -> Result<Channel, anyhow::Error> {
    let Some(game) = game.filter(|game| game.say("").is_some()) else {
        return Ok(Channel::None);
    };
    let Some(remote) = game.remote() else {
        return Ok(Channel::Console(game));
    };
    if targets(state, server, remote).await?.is_empty() {
        return Ok(Channel::Closed);
    }
    let panel = state.settings.get_as(|s| s.app.url.to_string()).await?;

    Ok(Channel::Panel {
        url: format!(
            "{}/api/zeus/schedules/say/{}",
            panel.trim_end_matches('/'),
            server.uuid
        ),
        key: key(state, server.uuid),
    })
}

/// The value of a key, no matter whether the file is an ini, a json or a cfg.
fn find(text: &str, after: Option<&str>, key: &str) -> Option<String> {
    let text = match after {
        Some(after) => &text[text.find(after)? + after.len()..],
        None => text,
    };
    let line = format!(
        r#"(?mi)^[ \t]*"?{}"?[ \t]*[:= \t][ \t]*"?([^"\r\n,;]*)"#,
        regex::escape(key)
    );
    let value = Regex::new(&line).ok()?.captures(text)?[1]
        .trim()
        .to_string();

    Some(value).filter(|value| !value.is_empty())
}

/// `None` for everything that cannot be read, because then the game has no remote console either.
async fn read(state: &State, server: &Server, path: &str) -> Option<String> {
    let node = server.node.api_client(&state.database).await.ok()?;
    let reader = node
        .get_servers_server_files_contents(
            server.uuid,
            &wings_api::servers_server_files_contents::get::Query {
                file: Some(path.into()),
                max_size: Some(LARGEST_FILE),
                ..Default::default()
            },
        )
        .await
        .ok()?;
    let mut bytes = Vec::new();
    reader
        .take(LARGEST_FILE)
        .read_to_end(&mut bytes)
        .await
        .ok()?;

    Some(encoding::decode(&bytes).0)
}

async fn targets(
    state: &State,
    server: &Server,
    remote: &Remote,
) -> Result<Vec<Target>, anyhow::Error> {
    let variables = status::variables(state, server).await?;
    let variable = |lookup: &Lookup| {
        status::value_of(&variables, lookup.variable.as_deref()?).filter(|value| !value.is_empty())
    };
    let (mut port, mut password) = (variable(&remote.port), variable(&remote.password));
    for path in &remote.files {
        if port.is_some() && password.is_some() {
            break;
        }
        let Some(text) = read(state, server, path).await else {
            continue;
        };
        let find = |lookup: &Lookup| find(&text, remote.after.as_deref(), lookup.key.as_deref()?);
        port = port.or_else(|| find(&remote.port));
        password = password.or_else(|| find(&remote.password));
    }
    let port = port.and_then(|port| port.parse().ok());
    let (Some(port), Some(password)) = (port, password) else {
        return Ok(Vec::new());
    };

    status::reach(state, server, port, &password).await
}

/// One line, because the next one would be another command.
fn tidy(text: &str) -> String {
    text.chars()
        .map(|c| if c.is_control() { ' ' } else { c })
        .take(LONGEST)
        .collect::<String>()
        .trim()
        .to_string()
}

/// Writes to the players over the remote console. `false` if nobody took the message.
pub async fn say(state: &State, server: &Server, text: &str) -> Result<bool, anyhow::Error> {
    let settings = olympia::settings::saved(state).await?;
    let text = tidy(text);
    let Some(game) = olympia::recognised(&settings, server).filter(|_| !text.is_empty()) else {
        return Ok(false);
    };
    let (Some(remote), Some(command)) = (game.remote(), game.say(&text)) else {
        return Ok(false);
    };
    for target in targets(state, server, remote).await? {
        let taken = match remote.protocol {
            RemoteProtocol::Source => rcon::run(&target, &command).await,
            RemoteProtocol::Battleye => battleye::run(&target, &command).await,
        };
        if taken {
            return Ok(true);
        }
    }

    Ok(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_values_in_the_files_of_games() {
        let json = "{\n  \"Port\": 9876,\n  \"Rcon\": {\n    \"Enabled\": true,\n    \"Port\": 25575,\n    \"Password\": \"a b\"\n  }\n}";
        assert_eq!(
            find(json, Some("\"Rcon\""), "Port").as_deref(),
            Some("25575")
        );
        assert_eq!(
            find(json, Some("\"Rcon\""), "Password").as_deref(),
            Some("a b")
        );
        let ini = "[Other]\nPassword=x\n\n[Rcon]\nbEnabled=True\r\nPassword=geheim\r\nListenPort=27015\r\n";
        assert_eq!(
            find(ini, Some("[Rcon]"), "Password").as_deref(),
            Some("geheim")
        );
        assert_eq!(
            find(ini, Some("[Rcon]"), "ListenPort").as_deref(),
            Some("27015")
        );
        let cfg = "RConPassword secret\nRConPort 2305\nRestrictRCon 0\n";
        assert_eq!(find(cfg, None, "RConPort").as_deref(), Some("2305"));
        assert_eq!(find(cfg, None, "RConPassword").as_deref(), Some("secret"));
        assert_eq!(find("Password=\nPort=1\n", None, "Password"), None);
        assert_eq!(find("Password=x", Some("[Rcon]"), "Password"), None);
    }

    #[test]
    fn a_message_is_one_line() {
        assert_eq!(tidy(" Hello\nDoExit\0 "), "Hello DoExit");
        assert_eq!(tidy(&"a".repeat(999)).len(), LONGEST);
    }
}
