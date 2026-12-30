use super::settings::RolesSettings;
use crate::settings::ZeusSettings;
use axum::{Json, http::StatusCode, routing::get};
use serde_json::json;
use shared::{
    GetState, State,
    models::{
        ByUuid, admin_activity::GetAdminActivityLogger, role::Role, user::GetPermissionManager,
    },
    response::{ApiResponse, ApiResponseResult},
};
use utoipa_axum::router::OpenApiRouter;

async fn show(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
    permissions.has_admin_permission("roles.read")?;

    ApiResponse::new_serialized(RolesSettings {
        default_role: super::default_role(&state).await?,
    })
    .ok()
}

async fn update(
    state: GetState,
    permissions: GetPermissionManager,
    activity_logger: GetAdminActivityLogger,
    Json(data): Json<RolesSettings>,
) -> ApiResponseResult {
    permissions.has_admin_permission("roles.update")?;
    permissions.has_admin_permission("users.update")?;

    if let Some(uuid) = data.default_role {
        let Some(role) = Role::by_uuid_optional(&state.database, uuid).await? else {
            return ApiResponse::error("role not found")
                .with_status(StatusCode::NOT_FOUND)
                .ok();
        };
        // With an open registration everybody could make themselves an admin.
        if !role.admin_permissions.is_empty() {
            return ApiResponse::error("a role with admin permissions cannot be the default")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }
        if !permissions.can_grant(&role.admin_permissions, &role.server_permissions) {
            return ApiResponse::error("you cannot give out more permissions than you have")
                .with_status(StatusCode::FORBIDDEN)
                .ok();
        }
    }

    let mut settings = state.settings.get_mut().await?;
    settings
        .find_mut_extension_settings::<ZeusSettings>()?
        .roles = data.clone();
    settings.save().await?;
    activity_logger
        .log(
            "zeus-roles:update",
            json!({ "default_role": data.default_role }),
        )
        .await;

    ApiResponse::new_serialized(data).ok()
}

pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/", get(show).put(update))
        .with_state(state.clone())
}
