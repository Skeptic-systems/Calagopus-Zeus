use shared::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use crate::{
        modules::appearance::{PERMISSION_READ, settings::AppearanceSettings},
        settings::ZeusSettings,
    };
    use serde::Serialize;
    use shared::{
        GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    #[serde(rename_all = "camelCase")]
    struct Response {
        appearance: AppearanceSettings,
        /// How many people saved a look of their own since the last reset.
        personal_looks: i64,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Response)),
    ))]
    pub async fn route(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
        permissions.has_admin_permission(PERMISSION_READ)?;

        let appearance = state
            .settings
            .get()
            .await?
            .find_extension_settings::<ZeusSettings>()?
            .appearance
            .clone();

        let personal_looks = sqlx::query_scalar(
            "SELECT COUNT(*) FROM user_settings
            WHERE COALESCE((settings::jsonb -> 'zeus::look' ->> 'epoch')::bigint, -1) = $1",
        )
        .bind(i64::from(appearance.epoch))
        .fetch_one(state.database.read())
        .await?;

        ApiResponse::new_serialized(Response {
            appearance,
            personal_looks,
        })
        .ok()
    }
}

mod put {
    use crate::{
        modules::appearance::{PERMISSION_UPDATE, settings::AppearanceSettings},
        settings::ZeusSettings,
    };
    use axum::http::StatusCode;
    use serde::Serialize;
    use shared::{
        ApiError, GetState,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        appearance: AppearanceSettings,
    }

    #[utoipa::path(put, path = "/", responses(
        (status = OK, body = inline(Response)),
        (status = BAD_REQUEST, body = ApiError),
    ), request_body = inline(AppearanceSettings))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        shared::Payload(mut data): shared::Payload<AppearanceSettings>,
    ) -> ApiResponseResult {
        permissions.has_admin_permission(PERMISSION_UPDATE)?;

        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let mut settings = state.settings.get_mut().await?;
        let zeus = settings.find_mut_extension_settings::<ZeusSettings>()?;
        data.epoch = zeus.appearance.epoch;
        zeus.appearance = data.clone();
        settings.save().await?;

        activity_logger
            .log(
                "zeus-appearance:update",
                serde_json::json!({
                    "defaults": data.defaults,
                    "locked": data.locked,
                    "greeting": data.greeting,
                    "gravatar": data.gravatar,
                    "eggs": data.eggs.len(),
                    "pictures": data.pictures.len(),
                    "custom_css_bytes": data.custom_css.len(),
                }),
            )
            .await;

        ApiResponse::new_serialized(Response { appearance: data }).ok()
    }
}

mod reset {
    use crate::{modules::appearance::PERMISSION_UPDATE, settings::ZeusSettings};
    use serde::Serialize;
    use shared::{
        GetState,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        epoch: u32,
    }

    /// Puts everybody back on the panel's look. Nothing is deleted from the accounts, looks of an
    /// older epoch are simply not used anymore.
    #[utoipa::path(post, path = "/reset", responses(
        (status = OK, body = inline(Response)),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
    ) -> ApiResponseResult {
        permissions.has_admin_permission(PERMISSION_UPDATE)?;

        let mut settings = state.settings.get_mut().await?;
        let zeus = settings.find_mut_extension_settings::<ZeusSettings>()?;
        zeus.appearance.epoch = zeus.appearance.epoch.wrapping_add(1);
        let epoch = zeus.appearance.epoch;
        settings.save().await?;

        activity_logger
            .log(
                "zeus-appearance:reset",
                serde_json::json!({ "epoch": epoch }),
            )
            .await;

        ApiResponse::new_serialized(Response { epoch }).ok()
    }
}

mod pictures {
    use crate::settings::ZeusSettings;
    use serde::Serialize;
    use shared::{
        GetState,
        response::{ApiResponse, ApiResponseResult},
    };
    use std::collections::BTreeMap;
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    struct Response {
        #[schema(value_type = BTreeMap<String, String>)]
        pictures: BTreeMap<compact_str::CompactString, compact_str::CompactString>,
    }

    /// Public, because the sign-in page can show an uploaded picture. The address carries the
    /// version of the pictures, so the answer never changes for the same address.
    #[utoipa::path(get, path = "/pictures", responses(
        (status = OK, body = inline(Response)),
    ))]
    pub async fn route(state: GetState) -> ApiResponseResult {
        let pictures = state
            .settings
            .get()
            .await?
            .find_extension_settings::<ZeusSettings>()?
            .appearance
            .pictures
            .clone();

        ApiResponse::new_serialized(Response { pictures })
            .with_header("Cache-Control", "public, max-age=31536000, immutable")
            .ok()
    }
}

pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .routes(routes!(put::route))
        .routes(routes!(reset::route))
        .with_state(state.clone())
}

pub fn public(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(pictures::route))
        .with_state(state.clone())
}
