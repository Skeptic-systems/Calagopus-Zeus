//! Looks at every server once a minute.

use super::{
    rules::{self, Action, Seen, Situation},
    settings::{self, HypnosSettings},
    sleep,
};
use crate::modules::olympia;
use chrono::{DateTime, TimeDelta, Utc};
use futures_util::{StreamExt, stream};
use serde_json::json;
use shared::{
    State,
    models::{ByUuid, server::Server},
};
use std::{collections::HashMap, time::Duration};
use wings_api::{ResourceUsage, ServerPowerAction, ServerState};

const EVERY: Duration = Duration::from_secs(60);
const AT_ONCE: usize = 16;
const PAGE: i64 = 100;

#[derive(sqlx::FromRow)]
struct Row {
    exempt: bool,
    packets: i64,
    disk_bytes: i64,
    idle_seconds: i64,
    checked: DateTime<Utc>,
    stopped: Option<DateTime<Utc>>,
    suspended: Option<DateTime<Utc>>,
}

/// One look at all servers, and the wait until the next one.
pub async fn round(state: State) -> Result<(), anyhow::Error> {
    let started = tokio::time::Instant::now();
    let result = look(&state).await;
    tokio::time::sleep_until(started + EVERY).await;

    result
}

async fn look(state: &State) -> Result<(), anyhow::Error> {
    let rules = settings::current(state).await?;
    if !rules.enabled {
        return Ok(());
    }

    let mut servers = Vec::new();
    for page in 1.. {
        let found = Server::all_with_pagination(&state.database, page, PAGE, None).await?;
        let last = found.data.len() < PAGE as usize;
        servers.extend(found.data);
        if last {
            break;
        }
    }

    let mut nodes = HashMap::new();
    for server in &servers {
        nodes
            .entry(server.node.uuid)
            .or_insert_with(|| server.node.clone());
    }
    let usages: HashMap<uuid::Uuid, ResourceUsage> = stream::iter(nodes.into_values())
        .map(|node| async move { node.fetch_server_resources(&state.database).await })
        .buffer_unordered(AT_ONCE)
        // A node that is away was logged by the panel. The clocks of its servers pause.
        .filter_map(|usages| async move { usages.ok() })
        .flat_map(stream::iter)
        .collect()
        .await;

    stream::iter(servers)
        .for_each_concurrent(AT_ONCE, |server| {
            let (rules, usage) = (&rules, usages.get(&server.uuid));
            async move {
                let uuid = server.uuid;
                if let Err(err) = visit(state, rules, server, usage).await {
                    tracing::warn!(server = %uuid, "zeus: Hypnos could not check a server: {err:?}");
                }
            }
        })
        .await;

    Ok(())
}

async fn visit(
    state: &State,
    rules: &HypnosSettings,
    server: Server,
    usage: Option<&ResourceUsage>,
) -> Result<(), anyhow::Error> {
    let before: Option<Row> =
        sqlx::query_as("SELECT * FROM zeus_hypnos_servers WHERE server_uuid = $1")
            .bind(server.uuid)
            .fetch_optional(state.database.write())
            .await?;
    if let Some(row) = &before {
        // Somebody lifted the suspension without Hypnos.
        if row.suspended.is_some() && !server.suspended {
            let server = Server::by_uuid(&state.database, server.uuid).await?;
            return if server.suspended {
                Ok(())
            } else {
                sleep::wake(state, server).await
            };
        }
        if row.exempt {
            return Ok(());
        }
    }
    if server.suspended {
        return Ok(());
    }

    let uptime = usage.map_or(TimeDelta::zero(), |usage| {
        TimeDelta::milliseconds(usage.uptime.try_into().unwrap_or(0))
    });
    let seen = see(state, rules, &server, before.as_ref(), usage, uptime).await?;
    let packets = usage.map_or(0, |usage| usage.network.rx_packets);
    let disk = usage.map_or(0, |usage| usage.disk_bytes);
    let players = match seen {
        Seen::Players(players) => i32::try_from(players).ok(),
        Seen::Empty => Some(0),
        _ => None,
    };

    // After a day without a look nobody knows what happened, so the clock starts over. Shorter
    // gaps, such as a restart of the panel, do not count.
    let row: Row = sqlx::query_as(
        "INSERT INTO zeus_hypnos_servers AS own (server_uuid, seen, players, packets, disk_bytes, last_player)
        VALUES ($1, $2, $3, $4, $5, CASE WHEN $6 THEN now() END)
        ON CONFLICT (server_uuid) DO UPDATE SET
            seen = excluded.seen,
            players = excluded.players,
            packets = excluded.packets,
            disk_bytes = excluded.disk_bytes,
            last_player = COALESCE(excluded.last_player, own.last_player),
            stopped = CASE WHEN $7 THEN NULL ELSE own.stopped END,
            idle_seconds = CASE
                WHEN $7 OR own.checked < now() - interval '1 day' THEN 0
                WHEN $8 THEN own.idle_seconds + LEAST(EXTRACT(EPOCH FROM now() - own.checked), 600)::bigint
                ELSE own.idle_seconds
            END,
            checked = now()
        RETURNING *",
    )
    .bind(server.uuid)
    .bind(seen.name())
    .bind(players)
    .bind(i64::try_from(packets).unwrap_or(0))
    .bind(i64::try_from(disk).unwrap_or(0))
    .bind(matches!(seen, Seen::Players(_) | Seen::Busy))
    .bind(seen.active())
    .bind(seen.deserted())
    .fetch_one(state.database.write())
    .await?;

    let situation = Situation {
        seen,
        idle: TimeDelta::seconds(row.idle_seconds),
        uptime,
        stopped: row.stopped,
        measured: disk > 0 && before.is_some_and(|before| before.disk_bytes == row.disk_bytes),
    };
    let days = situation.idle.num_days();
    let action = rules::decide(rules, Utc::now(), &situation);
    if action == Action::Nothing || row.exempt {
        return Ok(());
    }

    // The list of servers is a moment old by now.
    let server = Server::by_uuid(&state.database, server.uuid).await?;
    if server.unavailable_reason().is_some() {
        return Ok(());
    }
    match action {
        Action::Nothing => Ok(()),
        Action::Stop => stop(state, &server, days).await,
        Action::Suspend => {
            let size = situation.measured.then_some(disk);
            sleep::suspend(state, server, rules.shrink, size, days).await
        }
    }
}

async fn see(
    state: &State,
    rules: &HypnosSettings,
    server: &Server,
    before: Option<&Row>,
    usage: Option<&ResourceUsage>,
    uptime: TimeDelta,
) -> Result<Seen, anyhow::Error> {
    if !olympia::is_game(state, server).await? {
        return Ok(Seen::NoGame);
    }
    let Some(usage) = usage.filter(|_| server.unavailable_reason().is_none()) else {
        return Ok(Seen::Unclear);
    };
    if matches!(usage.state, ServerState::Offline) {
        return Ok(Seen::Offline);
    }

    let rate = before.and_then(|before| {
        rules::rate(
            before.packets,
            usage.network.rx_packets.try_into().unwrap_or(0),
            Utc::now() - before.checked,
            uptime,
        )
    });
    let players = olympia::count_players(state, server).await?;

    Ok(rules::judge(players, rate, uptime, rules.traffic))
}

async fn stop(state: &State, server: &Server, days: i64) -> Result<(), anyhow::Error> {
    server
        .node
        .api_client(&state.database)
        .await?
        .post_servers_server_power(
            server.uuid,
            &wings_api::servers_server_power::post::RequestBody {
                action: ServerPowerAction::Stop,
                wait_seconds: None,
            },
        )
        .await?;
    sqlx::query("UPDATE zeus_hypnos_servers SET stopped = now() WHERE server_uuid = $1")
        .bind(server.uuid)
        .execute(state.database.write())
        .await?;
    tracing::info!(server = %server.uuid, "zeus: stopped after {days} days without players");
    sleep::log(state, server, "zeus-hypnos:stop", json!({ "days": days })).await;

    Ok(())
}
