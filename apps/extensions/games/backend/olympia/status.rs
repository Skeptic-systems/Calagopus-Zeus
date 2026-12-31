//! Who is playing on a server right now.

use super::{
    games::{Game, Rcon},
    query::{self, Player, Protocol, Status, Target},
};
use futures_util::{StreamExt, stream::FuturesUnordered};
use shared::{
    State,
    models::{
        server::Server, server_allocation::ServerAllocation, server_variable::ServerVariable,
    },
};
#[cfg(feature = "games")]
use std::net::IpAddr;
use std::time::Duration;

/// Everybody who looks at a server shares one answer for this many seconds.
#[cfg(feature = "games")]
const FRESH: u64 = 10;
const MOST_PORTS: usize = 12;
const MOST_TARGETS: usize = 36;
/// The port of the game itself is asked first, all others follow at this distance.
const STAGGER: Duration = Duration::from_millis(120);

/// Variables that only eggs of games on Steam have. Most of those answer Valve's protocol.
const STEAM: [&str; 3] = ["SRCDS_APPID", "STEAM_APPID", "APP_ID"];

pub async fn variables(
    state: &State,
    server: &Server,
) -> Result<Vec<ServerVariable>, anyhow::Error> {
    Ok(
        ServerVariable::all_by_server_uuid_egg_uuid(&state.database, server.uuid, server.egg.uuid)
            .await?,
    )
}

/// Whether an egg without a known game looks like one on Steam.
pub async fn is_steam(state: &State, server: &Server) -> Result<bool, anyhow::Error> {
    let variables = variables(state, server).await?;

    Ok(variables
        .iter()
        .any(|variable| STEAM.contains(&variable.variable.env_variable.as_str())))
}

/// The addresses at which the panel may reach a server, the most likely one first.
fn hosts(server: &Server, allocation: &ServerAllocation) -> Vec<String> {
    let node = server.node.url.host_str().map(str::to_string);
    let ip = allocation.allocation.ip.ip();
    let usable = !ip.is_unspecified() && !ip.is_loopback();

    let mut found: Vec<String> = Vec::new();
    let alias = allocation
        .allocation
        .ip_alias
        .as_ref()
        .map(ToString::to_string);
    for host in [usable.then(|| ip.to_string()), node, alias]
        .into_iter()
        .flatten()
    {
        // The node's address may be an IPv6 one in brackets.
        let host = host.trim_matches(['[', ']']).to_string();
        if !found.contains(&host) {
            found.push(host);
        }
    }

    found
}

/// The targets behind the ports of a server. Only ports that belong to it are asked, also with an
/// offset.
fn targets(
    server: &Server,
    allocations: &[ServerAllocation],
    wanted: impl Fn(i32) -> Option<i32>,
    password: Option<&str>,
) -> Vec<Target> {
    let ports: Vec<i32> = allocations.iter().map(|a| a.allocation.port).collect();
    let mut targets: Vec<Target> = Vec::new();
    let depth = allocations
        .iter()
        .map(|allocation| hosts(server, allocation).len())
        .max()
        .unwrap_or(0);
    for round in 0..depth {
        for allocation in allocations {
            let Some(port) = wanted(allocation.allocation.port).filter(|port| ports.contains(port))
            else {
                continue;
            };
            let Some(host) = hosts(server, allocation).into_iter().nth(round) else {
                continue;
            };
            let Ok(port) = u16::try_from(port) else {
                continue;
            };
            if !targets.iter().any(|t| t.host == host && t.port == port) {
                targets.push(Target {
                    host,
                    port,
                    password: password.map(String::from),
                });
            }
        }
    }

    targets
}

pub fn value_of(variables: &[ServerVariable], name: &str) -> Option<String> {
    variables
        .iter()
        .find(|variable| variable.variable.env_variable == name)
        .map(|variable| variable.value.trim().to_string())
}

/// Where a port of a server can be reached, nowhere if it does not belong to it.
pub async fn reach(
    state: &State,
    server: &Server,
    port: i32,
    password: &str,
) -> Result<Vec<Target>, anyhow::Error> {
    let allocations = ServerAllocation::all_by_server_uuid(&state.database, server.uuid).await?;

    Ok(targets(
        server,
        &allocations,
        |own| (own == port).then_some(port),
        Some(password),
    ))
}

/// The first answer of any of them.
async fn first<T, F: Future<Output = Option<T>>>(
    targets: &[Target],
    ask: impl Fn(Target) -> F,
) -> Option<T> {
    let mut answers: FuturesUnordered<_> = targets
        .iter()
        .take(MOST_TARGETS)
        .enumerate()
        .map(|(position, target)| {
            let answer = ask(target.clone());
            async move {
                tokio::time::sleep(STAGGER * position as u32).await;
                answer.await
            }
        })
        .collect();
    while let Some(answer) = answers.next().await {
        if answer.is_some() {
            return answer;
        }
    }

    None
}

#[cfg(feature = "games")]
async fn ask(
    state: &State,
    server: &Server,
    game: Option<&Game>,
) -> Result<Option<Status>, anyhow::Error> {
    let rcon = game.and_then(|game| game.rcon.as_ref());
    if let Some(rcon) = rcon {
        let (status, list) = tokio::join!(
            ask_query(state, server, game),
            ask_rcon(state, server, rcon)
        );
        return Ok(match (status?, list?) {
            // The remote console also knows the numbers needed to kick somebody.
            (Some(mut status), Some((list, _))) => {
                if !list.is_empty() {
                    status.list = list;
                }
                Some(status)
            }
            (None, Some((list, max))) => Some(Status {
                players: list.len() as u32,
                max,
                list,
                ..Default::default()
            }),
            (status, None) => status,
        });
    }

    ask_query(state, server, game).await
}

async fn ask_rcon(
    state: &State,
    server: &Server,
    rcon: &Rcon,
) -> Result<Option<(Vec<Player>, u32)>, anyhow::Error> {
    let variables = variables(state, server).await?;
    let value = |name: &str| value_of(&variables, name);
    let port = value(&rcon.port).and_then(|port| port.parse::<i32>().ok());
    let password = value(&rcon.password).filter(|password| !password.is_empty());
    let (Some(port), Some(password)) = (port, password) else {
        return Ok(None);
    };
    let targets = reach(state, server, port, &password).await?;
    let max = value(&rcon.max)
        .and_then(|max| max.parse().ok())
        .unwrap_or(0);
    let talk = rcon.talk;

    Ok(first(&targets, |target| async move {
        query::players(talk, &target).await
    })
    .await
    .map(|list| (list, max)))
}

async fn ask_query(
    state: &State,
    server: &Server,
    game: Option<&Game>,
) -> Result<Option<Status>, anyhow::Error> {
    let known = game.and_then(|game| game.query.as_ref());
    let wants_password = known.and_then(|query| query.password.as_deref());

    let (protocol, offset) = match known {
        Some(query) => (query.protocol, query.offset),
        None if game.is_none() && is_steam(state, server).await? => (Protocol::Source, 0),
        None => return Ok(None),
    };
    let password = match wants_password {
        Some(name) => variables(state, server)
            .await?
            .into_iter()
            .find(|variable| variable.variable.env_variable == name)
            .map(|variable| variable.value),
        None => None,
    };

    let mut allocations =
        ServerAllocation::all_by_server_uuid(&state.database, server.uuid).await?;
    let primary = server.allocation.as_ref().map(|primary| primary.uuid);
    allocations
        .sort_by_key(|allocation| (Some(allocation.uuid) != primary, allocation.allocation.port));

    allocations.truncate(MOST_PORTS);
    let targets = targets(
        server,
        &allocations,
        |port| Some(port + offset),
        password.as_deref(),
    );

    Ok(first(&targets, |target| async move {
        query::ask(protocol, &target).await
    })
    .await)
}

/// Only the number of players. The remote console is asked last, because every visit there ends up
/// in the log of the game.
pub async fn count(
    state: &State,
    server: &Server,
    game: Option<&Game>,
) -> Result<Option<u32>, anyhow::Error> {
    if let Some(status) = ask_query(state, server, game).await? {
        return Ok(Some(status.players));
    }
    let Some(rcon) = game.and_then(|game| game.rcon.as_ref()) else {
        return Ok(None);
    };

    Ok(ask_rcon(state, server, rcon)
        .await?
        .map(|(list, _)| list.len() as u32))
}

/// `None` if the game does not answer. That is remembered as well, so a silent server is not
/// asked by every visitor.
#[cfg(feature = "games")]
pub async fn current(
    state: &State,
    server: &Server,
    game: Option<&Game>,
) -> Result<Option<Status>, anyhow::Error> {
    // As text, because the cache cannot hold structs that leave out empty fields.
    let text: String = state
        .cache
        .cached(
            &format!("zeus::olympia::status::{}", server.uuid),
            FRESH,
            || async {
                let status = ask(state, server, game).await?;
                Ok::<_, anyhow::Error>(serde_json::to_string(&status)?)
            },
        )
        .await?;

    Ok(serde_json::from_str(&text)?)
}

/// The address players type in: the alias if there is one.
#[cfg(feature = "games")]
pub fn address(server: &Server) -> Option<String> {
    let allocation = &server.allocation.as_ref()?.allocation;
    let host = match &allocation.ip_alias {
        Some(alias) => alias.to_string(),
        None => match allocation.ip.ip() {
            IpAddr::V6(ip) => format!("[{ip}]"),
            IpAddr::V4(ip) => ip.to_string(),
        },
    };

    Some(format!("{host}:{}", allocation.port))
}
