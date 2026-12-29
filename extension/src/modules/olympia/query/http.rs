//! Games that answer in JSON.

use super::{PATIENCE, Player, Status, Target};
use serde_json::{Value, json};
use std::sync::LazyLock;

const MAX_ANSWER: usize = 1024 * 1024;

/// Game servers sign their certificates themselves, and none of them has a reason to send the
/// panel somewhere else.
static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(PATIENCE * 2)
        .connect_timeout(PATIENCE)
        .redirect(reqwest::redirect::Policy::none())
        .no_proxy()
        .danger_accept_invalid_certs(true)
        .build()
        .unwrap_or_default()
});

async fn answer(request: reqwest::RequestBuilder) -> Option<Value> {
    let mut response = request.send().await.ok()?.error_for_status().ok()?;
    let mut body = Vec::new();
    while let Some(part) = response.chunk().await.ok()? {
        body.extend_from_slice(&part);
        if body.len() > MAX_ANSWER {
            return None;
        }
    }
    serde_json::from_slice(&body).ok()
}

impl Target {
    fn url(&self, scheme: &str, path: &str) -> String {
        let host = if self.host.contains(':') {
            format!("[{}]", self.host)
        } else {
            self.host.clone()
        };
        format!("{scheme}://{host}:{}{path}", self.port)
    }

    async fn get(&self, path: &str) -> Option<Value> {
        answer(CLIENT.get(self.url("http", path))).await
    }
}

/// FiveM writes some numbers as texts.
fn count(value: &Value) -> Option<u32> {
    value
        .as_u64()
        .or_else(|| value.as_str()?.parse().ok())
        .and_then(|number| number.try_into().ok())
}

fn text(value: &Value) -> String {
    value.as_str().unwrap_or_default().to_string()
}

fn names(list: &Value, key: &str) -> Vec<Player> {
    list.as_array()
        .into_iter()
        .flatten()
        .filter_map(|player| player[key].as_str())
        .map(Player::named)
        .collect()
}

pub async fn fivem(target: &Target) -> Option<Status> {
    let (info, players) = tokio::join!(target.get("/dynamic.json"), target.get("/players.json"));
    let info = info?;

    Some(Status {
        name: text(&info["hostname"]),
        players: count(&info["clients"])?,
        max: count(&info["sv_maxclients"])?,
        map: text(&info["mapname"]),
        list: players
            .iter()
            .flat_map(|players| players.as_array())
            .flatten()
            .filter_map(|player| {
                Some(Player {
                    id: player["id"].as_u64().map(|id| id.to_string()),
                    ping: player["ping"].as_i64(),
                    ..Player::named(player["name"].as_str()?)
                })
            })
            .collect(),
        ..Default::default()
    })
}

pub async fn satisfactory(target: &Target) -> Option<Status> {
    let url = target.url("https", "/api/v1");
    let login = answer(CLIENT.post(&url).json(&json!({
        "function": "PasswordlessLogin",
        "data": { "MinimumPrivilegeLevel": "Client" },
    })))
    .await?;
    let state = answer(
        CLIENT
            .post(&url)
            .bearer_auth(login["data"]["authenticationToken"].as_str()?)
            .json(&json!({ "function": "QueryServerState", "data": {} })),
    )
    .await?;
    let state = &state["data"]["serverGameState"];

    Some(Status {
        name: text(&state["activeSessionName"]),
        players: count(&state["numConnectedPlayers"])?,
        max: count(&state["playerLimit"])?,
        ..Default::default()
    })
}

pub async fn palworld(target: &Target) -> Option<Status> {
    let password = target.password.as_deref()?;
    let get = |path| {
        answer(
            CLIENT
                .get(target.url("http", path))
                .basic_auth("admin", Some(password)),
        )
    };
    let (info, metrics, players) = tokio::join!(
        get("/v1/api/info"),
        get("/v1/api/metrics"),
        get("/v1/api/players")
    );
    let (info, metrics) = (info?, metrics?);

    Some(Status {
        name: text(&info["servername"]),
        version: text(&info["version"]),
        players: count(&metrics["currentplayernum"])?,
        max: count(&metrics["maxplayernum"])?,
        list: players
            .iter()
            .flat_map(|players| players["players"].as_array())
            .flatten()
            .filter_map(|player| {
                Some(Player {
                    id: player["userId"].as_str().map(String::from),
                    ping: player["ping"].as_f64().map(|ping| ping as i64),
                    score: player["level"].as_i64(),
                    ..Player::named(player["name"].as_str()?)
                })
            })
            .collect(),
        ..Default::default()
    })
}

pub async fn eco(target: &Target) -> Option<Status> {
    let info = target.get("/info").await?;

    Some(Status {
        name: text(&info["Description"]),
        players: count(&info["OnlinePlayers"])?,
        // Eco counts everybody who ever joined, a limit is not part of the answer.
        max: 0,
        version: text(&info["Version"]),
        list: info["OnlinePlayersNames"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .map(Player::named)
            .collect(),
        ..Default::default()
    })
}

pub async fn assetto_corsa(target: &Target) -> Option<Status> {
    let (info, cars) = tokio::join!(target.get("/INFO"), target.get("/JSON%7C0"));
    let info = info?;

    Some(Status {
        name: text(&info["name"]),
        players: count(&info["clients"])?,
        max: count(&info["maxclients"])?,
        map: text(&info["track"]),
        list: cars
            .iter()
            .flat_map(|cars| cars["Cars"].as_array())
            .flatten()
            .filter(|car| car["IsConnected"] == true)
            .filter_map(|car| car["DriverName"].as_str())
            .map(Player::named)
            .collect(),
        ..Default::default()
    })
}

pub async fn tshock(target: &Target) -> Option<Status> {
    let status = target.get("/v2/server/status?players=true").await?;

    Some(Status {
        name: text(&status["name"]),
        players: count(&status["playercount"])?,
        max: count(&status["maxplayers"])?,
        map: text(&status["world"]),
        version: text(&status["serverversion"]),
        list: names(&status["players"], "nickname"),
        ..Default::default()
    })
}
