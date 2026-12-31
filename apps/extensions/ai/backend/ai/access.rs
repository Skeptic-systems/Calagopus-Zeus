//! Who is asking, and what they may do with the AI.

use super::{PERMISSION_CHATS, PERMISSION_USE, settings::AiSettings};
use crate::settings::ZeusSettings;
use axum::{
    extract::{FromRequestParts, OptionalFromRequestParts},
    http::{StatusCode, request::Parts},
};
use shared::{
    State,
    models::user::{PermissionManager, User},
    response::ApiResponse,
};

pub async fn settings(state: &State) -> Result<AiSettings, ApiResponse> {
    Ok(state
        .settings
        .get()
        .await?
        .find_extension_settings::<ZeusSettings>()?
        .ai
        .clone())
}

/// Somebody who may use the chat.
pub struct Caller {
    pub user: User,
    pub permissions: PermissionManager,
    pub settings: AiSettings,
    /// Sees every chat, and messages run with full access.
    pub admin: bool,
}

impl Caller {
    pub fn require_enabled(&self) -> Result<(), ApiResponse> {
        if self.settings.enabled {
            return Ok(());
        }

        Err(ApiResponse::error("the ai is switched off").with_status(StatusCode::CONFLICT))
    }
}

impl OptionalFromRequestParts<State> for Caller {
    type Rejection = ApiResponse;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &State,
    ) -> Result<Option<Self>, Self::Rejection> {
        let (Some(user), Some(permissions)) = (
            parts.extensions.get::<User>().cloned(),
            parts.extensions.get::<PermissionManager>().cloned(),
        ) else {
            return Ok(None);
        };

        // The AI itself works with an api key and must not be able to talk to itself.
        let admin = permissions.has_admin_permission(PERMISSION_CHATS).is_ok();
        let allowed = admin || permissions.has_server_permission(PERMISSION_USE).is_ok();
        if !allowed || !permissions.scope().is_session() {
            return Ok(None);
        }

        Ok(Some(Self {
            user,
            permissions,
            settings: settings(state).await?,
            admin,
        }))
    }
}

impl FromRequestParts<State> for Caller {
    type Rejection = ApiResponse;

    async fn from_request_parts(parts: &mut Parts, state: &State) -> Result<Self, Self::Rejection> {
        <Self as OptionalFromRequestParts<State>>::from_request_parts(parts, state)
            .await?
            .ok_or_else(|| {
                ApiResponse::error("you do not have access to the ai")
                    .with_status(StatusCode::FORBIDDEN)
            })
    }
}
