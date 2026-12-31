//! Suspends a server and wakes it up again.

use super::rules;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use shared::{
    State,
    models::{
        CreatableModel, UpdatableModel,
        server::{AdminApiServerLimits, Server, UpdateServerOptions},
        server_activity::{CreateServerActivityOptions, ServerActivity},
    },
};

/// Kept while a server sleeps.
#[derive(Serialize, Deserialize)]
pub struct Limits {
    pub before: AdminApiServerLimits,
    pub after: AdminApiServerLimits,
}

fn limits_of(server: &Server) -> AdminApiServerLimits {
    AdminApiServerLimits {
        cpu: server.cpu,
        memory: server.memory,
        memory_overhead: server.memory_overhead,
        swap: server.swap,
        disk: server.disk,
        io_weight: server.io_weight,
        // Left out it stays as it is.
        bandwidth: None,
    }
}

/// The owner finds the reason in the activity of the server.
pub async fn log(state: &State, server: &Server, event: &str, data: Value) {
    let entry = CreateServerActivityOptions {
        server_uuid: server.uuid,
        user_uuid: None,
        impersonator_uuid: None,
        api_key_uuid: None,
        schedule_uuid: None,
        event: event.into(),
        ip: None,
        data,
        created: None,
    };
    if let Err(err) = ServerActivity::create(state, entry).await {
        tracing::warn!(server = %server.uuid, "zeus: cannot log what Hypnos did: {err:?}");
    }
}

pub async fn suspend(
    state: &State,
    mut server: Server,
    shrink: bool,
    disk_bytes: Option<u64>,
    days: i64,
) -> Result<(), anyhow::Error> {
    let before = limits_of(&server);
    let after = if shrink {
        rules::shrunk(before, disk_bytes)
    } else {
        before
    };

    // First of all, because the old limits must never get lost.
    sqlx::query(
        "UPDATE zeus_hypnos_servers SET suspended = now(), limits = $2 WHERE server_uuid = $1",
    )
    .bind(server.uuid)
    .bind(serde_json::to_value(Limits { before, after })?)
    .execute(state.database.write())
    .await?;

    let update = UpdateServerOptions {
        suspended: Some(true),
        limits: Some(after),
        ..Default::default()
    };
    if let Err(err) = server.update(state, update).await {
        sqlx::query(
            "UPDATE zeus_hypnos_servers SET suspended = NULL, limits = NULL WHERE server_uuid = $1",
        )
        .bind(server.uuid)
        .execute(state.database.write())
        .await?;
        return Err(err.into());
    }

    tracing::info!(server = %server.uuid, "zeus: suspended after {days} days without players");
    log(
        state,
        &server,
        "zeus-hypnos:suspend",
        json!({ "days": days, "before": before, "after": after }),
    )
    .await;

    server.sync(state).await
}

/// Also after somebody lifted the suspension on the page of the server, where the limits of a
/// sleeping server would be useless.
pub async fn wake(state: &State, mut server: Server) -> Result<(), anyhow::Error> {
    let saved: Option<Option<Value>> =
        sqlx::query_scalar("SELECT limits FROM zeus_hypnos_servers WHERE server_uuid = $1")
            .bind(server.uuid)
            .fetch_optional(state.database.write())
            .await?;
    let limits = saved
        .flatten()
        .map(serde_json::from_value::<Limits>)
        .transpose()?
        .map(|saved| rules::restored(limits_of(&server), saved.before, saved.after));

    let update = UpdateServerOptions {
        suspended: Some(false),
        limits,
        ..Default::default()
    };
    server.update(state, update).await?;
    sqlx::query(
        "UPDATE zeus_hypnos_servers
        SET suspended = NULL, limits = NULL, stopped = NULL, idle_seconds = 0, checked = now()
        WHERE server_uuid = $1",
    )
    .bind(server.uuid)
    .execute(state.database.write())
    .await?;
    log(
        state,
        &server,
        "zeus-hypnos:wake",
        json!({ "limits": limits }),
    )
    .await;

    server.sync(state).await
}
