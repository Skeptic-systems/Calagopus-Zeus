//! Looks and works the same for both ways an update can be installed.

use super::{host, release};
use axum::{extract::State as GetState, http::StatusCode, routing::get};
use compact_str::CompactString;
use serde::{Deserialize, Serialize};
use serde_json::json;
use shared::{
    State,
    models::{
        admin_activity::GetAdminActivityLogger,
        user::{GetPermissionManager, PermissionManager},
    },
    response::{ApiResponse, ApiResponseResult},
};
use utoipa_axum::router::OpenApiRouter;

#[derive(Serialize, Deserialize, Debug, PartialEq)]
pub struct Progress {
    pub state: ProgressState,
    #[serde(default)]
    pub step: CompactString,
    pub message: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ProgressState {
    Running,
    Done,
    Failed,
}

impl Progress {
    pub fn running(step: &str) -> Self {
        Self {
            state: ProgressState::Running,
            step: step.into(),
            message: None,
        }
    }
}

/// Who builds the panel with a new version of Zeus.
#[derive(Serialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Builder {
    Container,
    Host,
    Nobody,
}

fn builder(state: &State) -> Builder {
    if state.ensure_extension_management().is_ok() {
        Builder::Container
    } else if state.container_type.is_heavy() || !host::is_there() {
        Builder::Nobody
    } else {
        Builder::Host
    }
}

fn current() -> semver::Version {
    env!("CARGO_PKG_VERSION")
        .parse()
        .expect("cargo only accepts valid versions")
}

fn allowed(permissions: &PermissionManager) -> Result<(), ApiResponse> {
    permissions.has_admin_permission("extensions.manage")?;
    if permissions.is_unrestricted_admin() {
        return Ok(());
    }

    Err(ApiResponse::error("only administrators can update Zeus")
        .with_status(StatusCode::FORBIDDEN))
}

#[cfg(unix)]
mod container {
    use super::*;
    use shared::heavy::{BuildPhase, Request, Response, SupervisorState, ask, stage_extension};

    pub async fn progress() -> Option<Progress> {
        let Ok(Response::Status(status)) = ask(&Request::GetStatus).await else {
            return None;
        };

        match status.state {
            SupervisorState::Idle | SupervisorState::Succeeded => None,
            SupervisorState::Queued => Some(Progress::running("queued")),
            SupervisorState::Building {
                phase: BuildPhase::Installing | BuildPhase::Restarting,
            } => Some(Progress::running("restarting")),
            SupervisorState::Building { .. } => Some(Progress::running("building")),
            SupervisorState::Failed => Some(Progress {
                state: ProgressState::Failed,
                step: "building".into(),
                message: status.failure_reason,
            }),
        }
    }

    /// The same as uploading the file on the page for extensions and pressing "build" there.
    pub async fn start(archive: Vec<u8>) -> Result<(), anyhow::Error> {
        let staged = stage_extension(&mut archive.as_slice()).await?;
        anyhow::ensure!(
            staged.distr.metadata_toml.package_name == "dev.skeptic.zeus",
            "the file is not Zeus"
        );
        staged
            .distr
            .metadata_toml
            .check_panel_version(Some(&shared::heavy::build_target_version().await))?;
        staged.install().await?;

        match ask(&Request::RequestRebuild { force: false }).await? {
            Response::RebuildAccepted { .. } | Response::RebuildAlreadyRunning { .. } => Ok(()),
            answer => Err(anyhow::anyhow!("the panel cannot be built now: {answer:?}")),
        }
    }
}

#[cfg(not(unix))]
mod container {
    use super::Progress;

    pub async fn progress() -> Option<Progress> {
        None
    }

    pub async fn start(_archive: Vec<u8>) -> Result<(), anyhow::Error> {
        Err(anyhow::anyhow!("there are no containers on this system"))
    }
}

async fn progress(builder: Builder) -> Option<Progress> {
    match builder {
        Builder::Container => container::progress().await,
        Builder::Host => host::progress(),
        Builder::Nobody => None,
    }
}

async fn status(
    GetState(state): GetState<State>,
    permissions: GetPermissionManager,
) -> ApiResponseResult {
    allowed(&permissions)?;
    let builder = builder(&state);

    ApiResponse::new_serialized(json!({
        "version": current(),
        "builder": builder,
        "progress": progress(builder).await,
    }))
    .ok()
}

async fn install(
    GetState(state): GetState<State>,
    permissions: GetPermissionManager,
    activity_logger: GetAdminActivityLogger,
) -> ApiResponseResult {
    allowed(&permissions)?;
    let builder = builder(&state);
    let running = progress(builder).await;
    if running.is_some_and(|progress| progress.state == ProgressState::Running) {
        return ApiResponse::error("an installation is already running")
            .with_status(StatusCode::CONFLICT)
            .ok();
    }

    let failed = |err: anyhow::Error| {
        tracing::error!("zeus: the update could not be installed: {err:?}");
        ApiResponse::error(format!("the update could not be installed: {err}"))
            .with_status(StatusCode::BAD_GATEWAY)
    };
    let releases = release::fetch(&state.client).await.map_err(failed)?;
    let Some(update) = release::newer(&releases, &current()) else {
        return ApiResponse::error("this is already the newest version")
            .with_status(StatusCode::CONFLICT)
            .ok();
    };

    match builder {
        Builder::Container => {
            let archive = release::download(&state.client, &update)
                .await
                .map_err(failed)?;
            container::start(archive).await.map_err(failed)?;
        }
        Builder::Host => host::start().map_err(|err| failed(err.into()))?,
        Builder::Nobody => {
            return ApiResponse::error("run the installer on the host to update Zeus")
                .with_status(StatusCode::NOT_IMPLEMENTED)
                .ok();
        }
    }

    activity_logger
        .log(
            "zeus:update",
            json!({ "from": current(), "to": update.version }),
        )
        .await;

    ApiResponse::new_serialized(json!({})).ok()
}

pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/", get(status).post(install))
        .with_state(state.clone())
}
