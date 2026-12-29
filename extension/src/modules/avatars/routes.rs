use shared::State;
use utoipa_axum::{router::OpenApiRouter, routes};

mod get {
    use crate::{modules::avatars, settings::ZeusSettings};
    use axum::{body::Body, extract::Path, http::StatusCode};
    use shared::{
        ApiError, GetState,
        models::user::User,
        response::{ApiResponse, ApiResponseResult},
    };

    const HOUR: u64 = 60 * 60;

    fn nothing() -> ApiResponse {
        ApiResponse::error("no picture").with_status(StatusCode::NOT_FOUND)
    }

    /// The panel knows users by their name wherever it shows a picture.
    #[utoipa::path(get, path = "/{username}", responses(
        (status = OK, body = Vec<u8>, content_type = "image/*"),
        (status = NOT_FOUND, body = ApiError),
    ), params(("username" = String, description = "The username")))]
    pub async fn route(state: GetState, Path(username): Path<String>) -> ApiResponseResult {
        let enabled = state
            .settings
            .get()
            .await?
            .find_extension_settings::<ZeusSettings>()?
            .appearance
            .gravatar;
        if !enabled {
            return nothing().ok();
        }
        let Some(user) = User::by_username(&state.database, &username).await? else {
            return nothing().ok();
        };

        let hash = avatars::hash(&user.email);
        let picture: Option<Vec<u8>> = match state
            .cache
            .cached(&format!("zeus::gravatar::{hash}"), 12 * HOUR, || {
                avatars::fetch(&state.client, &hash)
            })
            .await
        {
            Ok(picture) => picture,
            Err(err) => {
                tracing::debug!("zeus: gravatar cannot be reached: {err:?}");
                return nothing()
                    .with_header("Cache-Control", "private, max-age=300")
                    .ok();
            }
        };

        let kept = format!("private, max-age={HOUR}");
        match picture.and_then(|data| avatars::content_type(&data).map(|kind| (kind, data))) {
            Some((kind, data)) => ApiResponse::new(Body::from(data))
                .with_header("Content-Type", kind)
                .with_header("X-Content-Type-Options", "nosniff")
                .with_header("Cache-Control", kept)
                .ok(),
            None => nothing().with_header("Cache-Control", kept).ok(),
        }
    }
}

pub fn client(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}
