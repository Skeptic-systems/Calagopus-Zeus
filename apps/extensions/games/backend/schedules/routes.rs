use super::{
    chat::{self, Channel, KEY_HEADER},
    defaults::{self, BACKUP, GROUP, KEEP, RESTART},
};
use crate::modules::olympia::{self, games::Game};
use axum::{
    extract::Path,
    http::{HeaderMap, StatusCode},
    routing::{get, post},
};
use serde_json::json;
use shared::{
    GetState, State,
    models::{
        ByUuid, CreatableModel,
        server::{GetServer, GetServerActivityLogger, Server},
        server_backup::retention::BackupRetention,
        server_backup_group::{CreateServerBackupGroupOptions, ServerBackupGroup},
        server_schedule::{CreateServerScheduleOptions, ExportedServerSchedule, ServerSchedule},
        server_schedule_step::{CreateServerScheduleStepOptions, ServerScheduleStep},
        user::GetPermissionManager,
    },
    response::{ApiResponse, ApiResponseResult},
};
use utoipa_axum::router::OpenApiRouter;

fn refuse(status: StatusCode, text: &str) -> ApiResponseResult {
    ApiResponse::error(text).with_status(status).ok()
}

/// How many backups there is room for.
#[derive(Debug, PartialEq)]
struct Room {
    keep: u32,
    /// The new limit of the server, if the old one is too small.
    limit: Option<i32>,
}

/// `others` are the backups that do not come from the default schedule and stay.
fn room(limit: i32, others: i64, raise: bool) -> Room {
    let others = i32::try_from(others).unwrap_or(i32::MAX);
    let needed = others.saturating_add(KEEP as i32);
    if limit >= needed {
        return Room {
            keep: KEEP,
            limit: None,
        };
    }
    if raise {
        return Room {
            keep: KEEP,
            limit: Some(needed),
        };
    }

    Room {
        keep: u32::try_from(limit.saturating_sub(others)).unwrap_or(0),
        limit: None,
    }
}

/// What a server has and what it would get.
struct Situation {
    game: Option<&'static Game>,
    is_game: bool,
    channel: Channel,
    /// The names of its schedules.
    present: Vec<String>,
    group: Option<uuid::Uuid>,
    room: Room,
}

impl Situation {
    async fn of(state: &State, server: &Server) -> Result<Self, anyhow::Error> {
        let settings = olympia::settings::saved(state).await?;
        let game = olympia::recognised(&settings, server);
        let present =
            sqlx::query_scalar("SELECT name FROM server_schedules WHERE server_uuid = $1")
                .bind(server.uuid)
                .fetch_all(state.database.write())
                .await?;
        let group = sqlx::query_scalar(
            "SELECT uuid FROM server_backup_groups WHERE server_uuid = $1 AND name = $2",
        )
        .bind(server.uuid)
        .bind(GROUP)
        .fetch_optional(state.database.write())
        .await?;
        let others = sqlx::query_scalar(
            "SELECT COUNT(*) FROM server_backups
            WHERE server_uuid = $1 AND deleted IS NULL AND system_backup_policy_uuid IS NULL
                AND backup_group_uuid IS DISTINCT FROM $2",
        )
        .bind(server.uuid)
        .bind(group)
        .fetch_one(state.database.write())
        .await?;

        Ok(Self {
            game,
            is_game: olympia::is_game(state, server).await?,
            channel: chat::channel(state, server, game).await?,
            present,
            group,
            room: room(server.backup_limit, others, settings.raise_backup_limit),
        })
    }

    fn has(&self, name: &str) -> bool {
        self.present.iter().any(|present| present == name)
    }

    /// The hours of the defaults this server gets, by the names of the schedules.
    fn wanted(&self) -> Vec<(&'static str, &'static [u32])> {
        defaults::restarts(self.game)
            .map(|hours| (RESTART, hours))
            .into_iter()
            .chain([(BACKUP, defaults::backups(self.game))])
            .collect()
    }

    /// The missing ones. The backups go into `group`.
    fn missing(&self, group: uuid::Uuid) -> Result<Vec<ExportedServerSchedule>, serde_json::Error> {
        self.wanted()
            .into_iter()
            .filter(|(name, _)| !self.has(name))
            .map(|(name, hours)| match name {
                RESTART => defaults::restart(&self.channel, hours),
                _ => defaults::backup(&self.channel, hours, self.is_game, group),
            })
            .collect()
    }
}

async fn show(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
) -> ApiResponseResult {
    permissions.has_server_permission("schedules.create")?;
    let situation = Situation::of(&state, &server).await?;
    let wanted: Vec<_> = situation
        .wanted()
        .into_iter()
        .map(|(name, hours)| {
            json!({
                "kind": if name == RESTART { "restart" } else { "backup" },
                "hours": hours,
                "exists": situation.has(name),
            })
        })
        .collect();

    ApiResponse::new_serialized(json!({
        "game": situation.game.map(|game| &game.name),
        "whileOffline": !situation.is_game,
        "chat": situation.channel.name(),
        "schedules": wanted,
        "others": situation.present.iter().filter(|name| *name != RESTART && *name != BACKUP).count(),
        "keep": situation.room.keep,
        "backupLimit": situation.room.limit,
    }))
    .ok()
}

async fn create(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
    activity_logger: GetServerActivityLogger,
) -> ApiResponseResult {
    permissions.has_server_permission("schedules.create")?;

    // The same lock the panel takes, so that nobody gets past the limit or gets everything twice.
    let lock = state
        .cache
        .lock(
            format!("servers::{}::schedules", server.uuid),
            Some(30),
            Some(5000),
        )
        .await?;
    let situation = Situation::of(&state, &server).await?;
    let group = situation.group.unwrap_or_else(uuid::Uuid::nil);
    let steps = situation.missing(group)?;
    if steps.is_empty() {
        return refuse(StatusCode::CONFLICT, "the default schedules already exist");
    }
    if let Some(permission) = permissions.missing_server_permission(
        steps
            .iter()
            .flat_map(|schedule| &schedule.steps)
            .flat_map(|step| step.action.permissions()),
    ) {
        return ApiResponse::error(format!(
            "the default schedules require the permission: {permission}"
        ))
        .with_status(StatusCode::FORBIDDEN)
        .ok();
    }
    let schedules = ServerSchedule::count_by_server_uuid(&state.database, server.uuid).await?;
    if schedules + steps.len() as i64 > i64::from(server.schedule_limit) {
        return refuse(
            StatusCode::EXPECTATION_FAILED,
            "the server has no room for this many schedules",
        );
    }
    let backs_up = !situation.has(BACKUP);
    if backs_up && situation.room.keep == 0 {
        return refuse(
            StatusCode::EXPECTATION_FAILED,
            "the server has no room for backups, an admin has to raise its limit",
        );
    }

    let mut transaction = state.database.write().begin().await?;
    let mut group = situation.group;
    let raised = situation.room.limit.filter(|_| backs_up);
    if backs_up {
        if group.is_none() {
            let created = ServerBackupGroup::create_with_transaction(
                &state,
                CreateServerBackupGroupOptions {
                    server_uuid: server.uuid,
                    name: GROUP.into(),
                    retention: BackupRetention {
                        count: situation.room.keep,
                        ..Default::default()
                    },
                },
                &mut transaction,
            )
            .await?;
            group = Some(created.uuid);
        }
        if let Some(limit) = raised {
            sqlx::query(
                "UPDATE servers SET backup_limit = GREATEST(backup_limit, $2) WHERE uuid = $1",
            )
            .bind(server.uuid)
            .bind(limit)
            .execute(&mut *transaction)
            .await?;
        }
    }

    let mut created = Vec::new();
    for schedule in situation.missing(group.unwrap_or_default())? {
        created.push(schedule.name.clone());
        let ExportedServerSchedule {
            name,
            enabled,
            triggers,
            condition,
            steps,
        } = schedule;
        let schedule = ServerSchedule::create_with_transaction(
            &state,
            CreateServerScheduleOptions {
                server_uuid: server.uuid,
                name,
                enabled,
                triggers,
                condition,
            },
            &mut transaction,
        )
        .await?;
        for step in steps {
            ServerScheduleStep::create_with_transaction(
                &state,
                CreateServerScheduleStepOptions {
                    schedule_uuid: schedule.uuid,
                    action: step.action,
                    order: step.order,
                },
                &mut transaction,
            )
            .await?;
        }
    }
    transaction.commit().await?;
    drop(lock);

    Server::invalidate_cached(&state.database, server.uuid).await;
    activity_logger
        .log(
            "server:zeus-schedules.create",
            json!({ "schedules": created, "backup_limit": raised }),
        )
        .await;
    let updated = Server::by_uuid(&state.database, server.uuid).await?;
    let limit = updated.backup_limit;
    updated.batch_sync(&state).await;

    ApiResponse::new_serialized(json!({ "created": created, "backupLimit": limit })).ok()
}

/// Called by the schedules of servers whose game only listens to its remote console.
async fn say(
    state: GetState,
    Path(server): Path<uuid::Uuid>,
    headers: HeaderMap,
    text: String,
) -> ApiResponseResult {
    let given = headers
        .get(KEY_HEADER)
        .and_then(|key| key.to_str().ok())
        .unwrap_or_default();
    if given != chat::key(&state, server) {
        return refuse(StatusCode::UNAUTHORIZED, "wrong key");
    }
    state
        .cache
        .ratelimit("zeus/schedules/say", 20, 60, server.to_string())
        .await?;
    let Some(server) = Server::by_uuid_optional(&state.database, server).await? else {
        return refuse(StatusCode::NOT_FOUND, "server not found");
    };
    if !chat::say(&state, &server, &text).await? {
        return refuse(
            StatusCode::EXPECTATION_FAILED,
            "the game did not take the message",
        );
    }

    ApiResponse::new_serialized(json!({})).ok()
}

pub fn public(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/say/{server}", post(say))
        .with_state(state.clone())
}

pub fn server(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/", get(show).post(create))
        .with_state(state.clone())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn makes_room_for_the_backups() {
        let of = |limit, others, raise| {
            let room = room(limit, others, raise);
            (room.keep, room.limit)
        };
        assert_eq!(of(5, 0, true), (5, None));
        assert_eq!(of(11, 6, false), (5, None));
        // Backups somebody made by hand stay.
        assert_eq!(of(0, 0, true), (5, Some(5)));
        assert_eq!(of(3, 2, true), (5, Some(7)));
        assert_eq!(of(3, 2, false), (1, None));
        assert_eq!(of(2, 2, false), (0, None));
        assert_eq!(of(0, 0, false), (0, None));
    }
}
