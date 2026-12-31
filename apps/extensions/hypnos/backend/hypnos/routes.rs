use super::{
    PERMISSION_READ, PERMISSION_UPDATE,
    settings::{self, HypnosSettings},
    sleep,
};
use crate::settings::ZeusSettings;
use axum::{
    Json,
    extract::Path,
    http::StatusCode,
    routing::{get, post, put},
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use shared::{
    GetState, State,
    models::{
        ByUuid, admin_activity::GetAdminActivityLogger, server::Server, user::GetPermissionManager,
    },
    response::{ApiResponse, ApiResponseResult},
};
use utoipa_axum::router::OpenApiRouter;

fn answer(value: Value) -> ApiResponseResult {
    ApiResponse::new_serialized(value).ok()
}

#[derive(sqlx::FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
struct Entry {
    uuid: uuid::Uuid,
    name: String,
    node: String,
    seen: String,
    players: Option<i32>,
    exempt: bool,
    idle_seconds: i64,
    last_player: Option<DateTime<Utc>>,
    stopped: Option<DateTime<Utc>>,
    /// Suspended by Hypnos.
    asleep: Option<DateTime<Utc>>,
    /// Suspended by anybody.
    suspended: bool,
    disk: i64,
    /// In MiB, before Hypnos suspended the server.
    disk_before: Option<i64>,
}

async fn show(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
    permissions.has_admin_permission(PERMISSION_READ)?;

    let servers: Vec<Entry> = sqlx::query_as(
        "SELECT servers.uuid, servers.name, nodes.name AS node, servers.suspended, servers.disk,
            COALESCE(own.seen, 'unclear') AS seen, own.players, COALESCE(own.exempt, false) AS exempt,
            COALESCE(own.idle_seconds, 0) AS idle_seconds, own.last_player, own.stopped,
            own.suspended AS asleep, (own.limits -> 'before' ->> 'disk')::bigint AS disk_before
        FROM servers
        JOIN nodes ON nodes.uuid = servers.node_uuid
        LEFT JOIN zeus_hypnos_servers own ON own.server_uuid = servers.uuid
        ORDER BY own.suspended IS NULL, idle_seconds DESC, servers.name",
    )
    .fetch_all(state.database.read())
    .await
    .map_err(anyhow::Error::from)?;

    answer(json!({ "settings": settings::current(&state).await?, "servers": servers }))
}

async fn update(
    state: GetState,
    permissions: GetPermissionManager,
    activity_logger: GetAdminActivityLogger,
    Json(data): Json<HypnosSettings>,
) -> ApiResponseResult {
    permissions.has_admin_permission(PERMISSION_UPDATE)?;
    if let Err(errors) = shared::utils::validate_data(&data) {
        return ApiResponse::new_serialized(shared::ApiError::new_strings_value(errors))
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
    }

    let mut settings = state.settings.get_mut().await?;
    settings
        .find_mut_extension_settings::<ZeusSettings>()?
        .hypnos = data.clone();
    settings.save().await?;
    activity_logger.log("zeus-hypnos:update", json!(data)).await;

    answer(json!({ "settings": data }))
}

async fn find(state: &State, uuid: uuid::Uuid) -> Result<Server, ApiResponse> {
    Server::by_uuid_optional(&state.database, uuid)
        .await?
        .ok_or_else(|| ApiResponse::error("server not found").with_status(StatusCode::NOT_FOUND))
}

#[derive(Deserialize)]
struct Exempt {
    exempt: bool,
}

/// The clock starts over in both directions.
async fn exempt(
    state: GetState,
    permissions: GetPermissionManager,
    activity_logger: GetAdminActivityLogger,
    Path(uuid): Path<uuid::Uuid>,
    Json(data): Json<Exempt>,
) -> ApiResponseResult {
    permissions.has_admin_permission(PERMISSION_UPDATE)?;
    let server = find(&state, uuid).await?;

    sqlx::query(
        "INSERT INTO zeus_hypnos_servers (server_uuid, exempt) VALUES ($1, $2)
        ON CONFLICT (server_uuid) DO UPDATE
        SET exempt = $2, idle_seconds = 0, stopped = NULL, seen = 'unclear', players = NULL, checked = now()",
    )
    .bind(server.uuid)
    .bind(data.exempt)
    .execute(state.database.write())
    .await
    .map_err(anyhow::Error::from)?;
    activity_logger
        .log(
            "zeus-hypnos:exempt",
            json!({ "server_uuid": server.uuid, "name": server.name, "exempt": data.exempt }),
        )
        .await;

    answer(json!({}))
}

async fn wake(
    state: GetState,
    permissions: GetPermissionManager,
    activity_logger: GetAdminActivityLogger,
    Path(uuid): Path<uuid::Uuid>,
) -> ApiResponseResult {
    permissions.has_admin_permission(PERMISSION_UPDATE)?;
    let server = find(&state, uuid).await?;
    let asleep: Option<bool> = sqlx::query_scalar(
        "SELECT suspended IS NOT NULL FROM zeus_hypnos_servers WHERE server_uuid = $1",
    )
    .bind(uuid)
    .fetch_optional(state.database.write())
    .await
    .map_err(anyhow::Error::from)?;
    // Whoever was suspended for another reason stays suspended.
    if asleep != Some(true) {
        return ApiResponse::error("this server was not suspended for having no players")
            .with_status(StatusCode::CONFLICT)
            .ok();
    }

    let entry = json!({ "server_uuid": server.uuid, "name": server.name });
    sleep::wake(&state, server).await?;
    activity_logger.log("zeus-hypnos:wake", entry).await;

    answer(json!({}))
}

pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/", get(show).put(update))
        .route("/servers/{server}/exempt", put(exempt))
        .route("/servers/{server}/wake", post(wake))
        .with_state(state.clone())
}
