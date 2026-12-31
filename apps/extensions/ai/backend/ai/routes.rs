//! The routes of the chat (`client`) and of its administration (`admin`).
//!
//! They are left out of the API documentation: only people in a browser can use them, never an
//! api key, because the AI works with one itself.

use super::{
    PERMISSION_READ, PERMISSION_UPDATE,
    access::{self, Caller},
    bridge::{BUILD, Identity, Request},
    context,
    settings::{AiSettings, Mode},
};
use crate::settings::ZeusSettings;
use axum::{
    Json,
    extract::{DefaultBodyLimit, Path, Query, State as GetState},
    http::{Method, StatusCode},
    routing::{get, post},
};
use compact_str::CompactString;
use serde::Deserialize;
use serde_json::{Value, json};
use shared::{
    State,
    models::{
        CreatableModel, DeletableModel,
        admin_activity::{AdminActivityLogger, GetAdminActivityLogger},
        server::Server,
        user::{GetPermissionManager, GetUser, PermissionManager},
        user_api_key::{CreateUserApiKeyOptions, UserApiKey},
    },
    response::{ApiResponse, ApiResponseResult},
};
use utoipa_axum::router::OpenApiRouter;

/// Six pictures of 5 MB, a third bigger as text.
const MAX_MESSAGE_BYTES: usize = 44 * 1024 * 1024;

fn answer(value: Value) -> ApiResponseResult {
    ApiResponse::new_serialized(value).ok()
}

/// Ids become part of the address of a request, so nothing else may get through.
fn checked(id: &str) -> Result<&str, ApiResponse> {
    if id.len() == 32 && id.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Ok(id);
    }

    Err(ApiResponse::error("not found").with_status(StatusCode::NOT_FOUND))
}

impl Caller {
    fn identity(&self) -> Identity {
        Identity {
            uuid: self.user.uuid,
            username: self.user.username.to_string(),
            admin: self.admin,
        }
    }

    fn mode(&self) -> Mode {
        if self.admin {
            return Mode::Yolo;
        }

        self.settings
            .mode_for(self.user.role.as_ref().map(|role| role.uuid))
    }
}

/// The part of the settings the bridge needs.
fn bridge_config(settings: &AiSettings) -> Value {
    json!({
        "adminModel": settings.admin_model,
        "adminEffort": settings.admin_effort,
        "userModel": settings.user_model,
        "userEffort": settings.user_effort,
        "webSearch": settings.web_search,
        "maxParallel": settings.max_parallel,
        "maxPerUser": settings.max_per_user,
        "dailyLimit": settings.daily_limit,
        "runMinutes": settings.run_minutes,
        "retentionDays": settings.retention_days,
        "approvals": settings.approvals,
        "panelUrl": settings.panel_url,
    })
}

mod chat {
    use super::*;

    /// Also answers people without access, because the menu asks for everybody.
    pub async fn status(caller: Option<Caller>) -> ApiResponseResult {
        let Some(caller) = caller else {
            return answer(json!({ "access": false }));
        };
        if !caller.admin && !caller.settings.enabled {
            return answer(json!({ "access": false }));
        }

        let health = Request::get("/health").send(&caller.identity()).await.ok();
        let codex = health.as_ref().map(|health| &health["codex"]);
        let installed = codex.is_some_and(|codex| codex["version"].is_string());
        let connected = health
            .as_ref()
            .is_some_and(|health| health["login"]["connected"] == true);

        answer(json!({
            "access": true,
            "admin": caller.admin,
            "enabled": caller.settings.enabled,
            "mode": caller.mode(),
            "images": caller.settings.images,
            "running": health.is_some(),
            "installed": installed,
            "connected": connected,
            "approvals": health
                .filter(|_| caller.admin)
                .map_or(json!(0), |health| health["approvals"].clone()),
            "model": if caller.admin { &caller.settings.admin_model } else { &caller.settings.user_model },
        }))
    }

    #[derive(Deserialize)]
    pub struct Search {
        #[serde(default)]
        search: CompactString,
    }

    pub async fn servers(
        GetState(state): GetState<State>,
        caller: Caller,
        Query(query): Query<Search>,
    ) -> ApiResponseResult {
        let search = query.search.trim();
        let search = (!search.is_empty()).then(|| search.chars().take(128).collect::<String>());
        let found = context::servers(&state, &caller, 50, search.as_deref()).await?;

        answer(json!({
            "servers": found.data.iter().map(context::summary).collect::<Vec<_>>(),
            "total": found.total,
        }))
    }

    pub async fn list(caller: Caller) -> ApiResponseResult {
        answer(Request::get("/chats").send(&caller.identity()).await?)
    }

    pub async fn create(caller: Caller) -> ApiResponseResult {
        caller.require_enabled()?;
        answer(Request::post("/chats").send(&caller.identity()).await?)
    }

    pub async fn show(caller: Caller, Path(chat): Path<String>) -> ApiResponseResult {
        let path = format!("/chats/{}", checked(&chat)?);
        answer(Request::get(&path).send(&caller.identity()).await?)
    }

    pub async fn delete(caller: Caller, Path(chat): Path<String>) -> ApiResponseResult {
        let path = format!("/chats/{}", checked(&chat)?);
        answer(
            Request::new(Method::DELETE, &path)
                .send(&caller.identity())
                .await?,
        )
    }

    #[derive(Deserialize)]
    pub struct Rename {
        title: String,
    }

    pub async fn rename(
        caller: Caller,
        Path(chat): Path<String>,
        Json(data): Json<Rename>,
    ) -> ApiResponseResult {
        let path = format!("/chats/{}", checked(&chat)?);
        answer(
            Request::new(Method::PATCH, &path)
                .body(json!({ "title": data.title }))
                .send(&caller.identity())
                .await?,
        )
    }

    #[derive(Deserialize)]
    pub struct Message {
        text: String,
        #[serde(default)]
        images: Vec<String>,
        server: Option<uuid::Uuid>,
    }

    pub async fn send(
        GetState(state): GetState<State>,
        caller: Caller,
        Path(chat): Path<String>,
        Json(data): Json<Message>,
    ) -> ApiResponseResult {
        caller.require_enabled()?;
        if !caller.settings.images && !data.images.is_empty() {
            return ApiResponse::error("images are switched off")
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let server = match data.server {
            Some(uuid) => Some(selected_server(&state, &caller, uuid).await?),
            None => None,
        };
        let path = format!("/chats/{}/messages", checked(&chat)?);
        let intro = context::intro(&state, &caller).await?;
        let (token, api_key) = issue_token(&state, &caller).await?;

        let result = Request::post(&path)
            .body(json!({
                "text": data.text,
                "images": data.images,
                "server": server.as_ref().map(context::summary),
                "context": server.as_ref().map(context::server),
                "intro": intro,
                "mode": caller.mode(),
                "token": token,
                "tokenId": api_key.uuid,
                "blocked": caller.settings.blocked_servers,
                "config": bridge_config(&caller.settings),
            }))
            .send(&caller.identity())
            .await;

        match result {
            Ok(value) => answer(value),
            Err(err) => {
                // Nothing was started, so nobody will use the token.
                api_key.delete(&state, ()).await?;
                Err(err)
            }
        }
    }

    async fn selected_server(
        state: &State,
        caller: &Caller,
        uuid: uuid::Uuid,
    ) -> Result<Server, ApiResponse> {
        let not_found =
            || ApiResponse::error("server not found").with_status(StatusCode::NOT_FOUND);
        if !caller.admin && caller.settings.blocked_servers.contains(&uuid) {
            return Err(not_found());
        }

        Server::by_user_identifier(&state.database, &caller.permissions, &uuid.to_string())
            .await?
            .ok_or_else(not_found)
    }

    /// The tools of the AI use the API of the panel like the person who wrote the message. The
    /// key can never do more than that person, and the bridge deletes it after the run.
    async fn issue_token(
        state: &State,
        caller: &Caller,
    ) -> Result<(String, UserApiKey), ApiResponse> {
        let every = |permissions: &shared::permissions::PermissionMap| {
            let mut list: Vec<CompactString> = permissions
                .list()
                .iter()
                .map(|permission| permission.as_str().into())
                .collect();
            list.sort_unstable();
            list
        };

        // Nothing about the account itself. `api-keys.delete` is for the cleanup.
        let mut user_permissions = every(&shared::permissions::get_user_permissions());
        user_permissions
            .retain(|name| name.starts_with("servers.") || name.as_str() == "api-keys.delete");
        let mut admin_permissions = every(&shared::permissions::get_admin_permissions());
        if !caller.admin {
            admin_permissions.retain(|name| name.as_str() == "servers.read");
        }

        let server_permissions = every(&shared::permissions::get_server_permissions());

        let suffix = uuid::Uuid::new_v4().simple().to_string();
        let minutes = i64::from(caller.settings.run_minutes) + 10;

        Ok(UserApiKey::create(
            state,
            CreateUserApiKeyOptions {
                user_uuid: caller.user.uuid,
                name: format!("Zeus AI {}", &suffix[..8]).into(),
                allowed_ips: Vec::new(),
                enabled: true,
                user_permissions,
                admin_permissions,
                server_permissions,
                unrestricted_admin: caller.admin && caller.user.admin,
                expires: Some(chrono::Utc::now() + chrono::Duration::minutes(minutes)),
            },
        )
        .await?)
    }

    pub async fn image(
        caller: Caller,
        Path((chat, image)): Path<(String, String)>,
    ) -> ApiResponseResult {
        let (name, kind) = image.split_once('.').unwrap_or_default();
        let content_type = match kind {
            "png" => "image/png",
            "jpg" => "image/jpeg",
            "gif" => "image/gif",
            "webp" => "image/webp",
            _ => {
                return ApiResponse::error("not found")
                    .with_status(StatusCode::NOT_FOUND)
                    .ok();
            }
        };
        let path = format!(
            "/chats/{}/images/{}.{kind}",
            checked(&chat)?,
            checked(name)?
        );
        let response = Request::get(&path).send_raw(&caller.identity()).await?;
        let bytes = response.bytes().await.map_err(anyhow::Error::from)?;

        ApiResponse::new(bytes.into())
            .with_header("Content-Type", content_type)
            .with_header("X-Content-Type-Options", "nosniff")
            .with_header("Cache-Control", "private, max-age=86400")
            .ok()
    }

    #[derive(Deserialize)]
    pub struct After {
        #[serde(default)]
        after: u32,
    }

    pub async fn run(
        caller: Caller,
        Path(run): Path<String>,
        Query(query): Query<After>,
    ) -> ApiResponseResult {
        let path = format!("/runs/{}", checked(&run)?);
        answer(
            Request::get(&path)
                .query(&[("after", &query.after.to_string())])
                .send(&caller.identity())
                .await?,
        )
    }

    pub async fn cancel(caller: Caller, Path(run): Path<String>) -> ApiResponseResult {
        let path = format!("/runs/{}/cancel", checked(&run)?);
        answer(Request::post(&path).send(&caller.identity()).await?)
    }

    // The bridge refuses the next two for everybody who is not an admin.

    pub async fn approvals(caller: Caller) -> ApiResponseResult {
        answer(Request::get("/approvals").send(&caller.identity()).await?)
    }

    #[derive(Deserialize)]
    pub struct Decision {
        allow: bool,
    }

    pub async fn decide(
        caller: Caller,
        Path(approval): Path<String>,
        Json(data): Json<Decision>,
    ) -> ApiResponseResult {
        let path = format!("/approvals/{}", checked(&approval)?);
        answer(
            Request::post(&path)
                .body(json!({ "allow": data.allow }))
                .send(&caller.identity())
                .await?,
        )
    }
}

mod manage {
    use super::*;

    /// Checks a permission and says who is asking.
    fn admin(
        permissions: &PermissionManager,
        user: &shared::models::user::User,
        permission: &str,
    ) -> Result<Identity, ApiResponse> {
        permissions.has_admin_permission(permission)?;
        if !permissions.scope().is_session() {
            return Err(ApiResponse::error("api keys cannot manage the ai")
                .with_status(StatusCode::FORBIDDEN));
        }

        Ok(Identity {
            uuid: user.uuid,
            username: user.username.to_string(),
            admin: true,
        })
    }

    async fn log(logger: &AdminActivityLogger, event: &str, data: Value) {
        logger.log(format!("zeus-ai:{event}"), data).await;
    }

    pub async fn overview(
        GetState(state): GetState<State>,
        permissions: GetPermissionManager,
        user: GetUser,
    ) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_READ)?;
        let health = Request::get("/health").send(&identity).await;

        answer(json!({
            "settings": access::settings(&state).await?,
            "build": *BUILD,
            "bridge": health.ok(),
        }))
    }

    pub async fn update(
        GetState(state): GetState<State>,
        permissions: GetPermissionManager,
        user: GetUser,
        activity_logger: GetAdminActivityLogger,
        Json(data): Json<AiSettings>,
    ) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_UPDATE)?;
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(shared::ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let mut settings = state.settings.get_mut().await?;
        settings.find_mut_extension_settings::<ZeusSettings>()?.ai = data.clone();
        settings.save().await?;
        log(&activity_logger, "update", json!(data)).await;

        // Every message brings the settings along, so a bridge that is off right now is no problem.
        let _ = Request::post("/config")
            .body(bridge_config(&data))
            .send(&identity)
            .await;
        if !data.enabled {
            let _ = Request::post("/stop").send(&identity).await;
        }

        answer(json!({ "settings": data }))
    }

    pub async fn models(permissions: GetPermissionManager, user: GetUser) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_READ)?;
        answer(Request::get("/models").send(&identity).await?)
    }

    pub async fn account(permissions: GetPermissionManager, user: GetUser) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_READ)?;
        answer(Request::get("/account").send(&identity).await?)
    }

    pub async fn audit(permissions: GetPermissionManager, user: GetUser) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_READ)?;
        answer(Request::get("/audit").send(&identity).await?)
    }

    /// Buttons that need nothing but a click.
    pub async fn action(
        permissions: GetPermissionManager,
        user: GetUser,
        activity_logger: GetAdminActivityLogger,
        Path(action): Path<String>,
    ) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_UPDATE)?;
        let (method, path) = match action.as_str() {
            "login" => (Method::POST, "/login"),
            "login-cancel" => (Method::DELETE, "/login"),
            "logout" => (Method::POST, "/logout"),
            "codex-check" => (Method::POST, "/codex/check"),
            "codex-install" => (Method::POST, "/codex/install"),
            "codex-rollback" => (Method::POST, "/codex/rollback"),
            "bridge-update" => (Method::POST, "/update"),
            "stop" => (Method::POST, "/stop"),
            _ => {
                return ApiResponse::error("not found")
                    .with_status(StatusCode::NOT_FOUND)
                    .ok();
            }
        };
        let value = Request::new(method, path).send(&identity).await?;
        if action != "codex-check" {
            log(&activity_logger, &action, json!({})).await;
        }

        answer(value)
    }

    #[derive(Deserialize)]
    pub struct Version {
        version: Option<String>,
    }

    /// The bridge knows the three names and answers everything else with 404.
    fn document_path(name: &str) -> Result<String, ApiResponse> {
        if name.bytes().all(|b| b.is_ascii_lowercase()) {
            return Ok(format!("/documents/{name}"));
        }

        Err(ApiResponse::error("not found").with_status(StatusCode::NOT_FOUND))
    }

    pub async fn document(
        permissions: GetPermissionManager,
        user: GetUser,
        Path(name): Path<String>,
        Query(query): Query<Version>,
    ) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_READ)?;
        let path = document_path(&name)?;
        let version = query.version.unwrap_or_default();
        answer(
            Request::get(&path)
                .query(&[("version", &version)])
                .send(&identity)
                .await?,
        )
    }

    #[derive(Deserialize)]
    pub struct Text {
        text: String,
    }

    pub async fn save_document(
        permissions: GetPermissionManager,
        user: GetUser,
        activity_logger: GetAdminActivityLogger,
        Path(name): Path<String>,
        Json(data): Json<Text>,
    ) -> ApiResponseResult {
        let identity = admin(&permissions, &user, PERMISSION_UPDATE)?;
        let path = document_path(&name)?;
        let value = Request::new(Method::PUT, &path)
            .body(json!({ "text": data.text }))
            .send(&identity)
            .await?;
        log(
            &activity_logger,
            "document",
            json!({ "name": name, "bytes": data.text.len() }),
        )
        .await;

        answer(value)
    }
}

pub fn client(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/status", get(chat::status))
        .route("/servers", get(chat::servers))
        .route("/chats", get(chat::list).post(chat::create))
        .route(
            "/chats/{chat}",
            get(chat::show).patch(chat::rename).delete(chat::delete),
        )
        .route(
            "/chats/{chat}/messages",
            post(chat::send).layer(DefaultBodyLimit::max(MAX_MESSAGE_BYTES)),
        )
        .route("/chats/{chat}/images/{image}", get(chat::image))
        .route("/runs/{run}", get(chat::run))
        .route("/runs/{run}/cancel", post(chat::cancel))
        .route("/approvals", get(chat::approvals))
        .route("/approvals/{approval}", post(chat::decide))
        .with_state(state.clone())
}

pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/", get(manage::overview).put(manage::update))
        .route("/models", get(manage::models))
        .route("/account", get(manage::account))
        .route("/audit", get(manage::audit))
        .route("/actions/{action}", post(manage::action))
        .route(
            "/documents/{name}",
            get(manage::document).put(manage::save_document),
        )
        .with_state(state.clone())
}
