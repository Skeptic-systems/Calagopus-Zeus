//! The routes of one server (`server`), of the server list (`client`) and of the administration.
//!
//! Startup variables have no route here: the browser reads and saves them with the route of the
//! panel, which checks their rules.

use super::{
    PERMISSION_READ, PERMISSION_UPDATE,
    egg::{self, Source},
    files::{self, Content},
    format::{self, Style, Value as FileValue, WriteError, encoding::Encoding},
    games::{self, Action, File, Game, List, ListFormat, field_key},
    mods, query, resets,
    settings::{self, NO_GAME, OlympiaSettings},
    status,
};
use crate::settings::ZeusSettings;
use axum::{
    Json,
    extract::{Path, Query},
    http::StatusCode,
    routing::{get, post},
};
use futures_util::future::try_join_all;
use serde::Deserialize;
use serde_json::{Value, json};
use shared::{
    GetState, State,
    models::{
        admin_activity::GetAdminActivityLogger,
        server::{GetServer, GetServerActivityLogger, Server},
        server_variable::ServerVariable,
        user::{GetPermissionManager, GetUser},
    },
    response::{ApiResponse, ApiResponseResult},
};
use std::collections::HashMap;
use utoipa_axum::router::OpenApiRouter;

pub fn answer(value: Value) -> ApiResponseResult {
    ApiResponse::new_serialized(value).ok()
}

pub fn refuse(status: StatusCode, text: &str) -> ApiResponse {
    ApiResponse::error(text).with_status(status)
}

/// The game of a server, or `None` for everything that is not one.
fn game_of(settings: &OlympiaSettings, server: &Server) -> Option<&'static Game> {
    settings
        .enabled
        .then(|| recognised(settings, server))
        .flatten()
}

/// The same, no matter whether the game support is switched on.
pub fn recognised(settings: &OlympiaSettings, server: &Server) -> Option<&'static Game> {
    match settings.eggs.get(&server.egg.uuid) {
        Some(id) if id == NO_GAME => None,
        Some(id) if games::by_id(id).is_some() => games::by_id(id),
        _ => games::detect(
            &server.egg.name,
            &server.egg.features,
            server
                .egg
                .config_files
                .iter()
                .map(|file| file.file.as_str()),
        ),
    }
}

/// Whether the servers of this egg may be asked for their players at all.
fn asks(settings: &OlympiaSettings, server: &Server) -> bool {
    settings.enabled
        && settings
            .eggs
            .get(&server.egg.uuid)
            .is_none_or(|id| id != NO_GAME)
}

pub async fn required(state: &State, server: &Server) -> Result<&'static Game, ApiResponse> {
    game_of(&settings::current(state).await?, server).ok_or_else(|| {
        refuse(
            StatusCode::NOT_FOUND,
            "there is no game support for this server",
        )
    })
}

pub async fn variables(
    state: &State,
    server: &Server,
) -> Result<HashMap<String, String>, ApiResponse> {
    let found =
        ServerVariable::all_by_server_uuid_egg_uuid(&state.database, server.uuid, server.egg.uuid)
            .await?;

    Ok(found
        .into_iter()
        .map(|variable| (variable.variable.env_variable.to_string(), variable.value))
        .collect())
}

mod game {
    use super::*;

    /// For servers of a game nobody has described yet.
    const ANY_STEAM_GAME: &str = "steam";
    const STANDARD_ACTIONS: [&str; 6] = ["kick", "ban", "op", "deop", "say", "save"];

    fn action(id: &str, action: &Action) -> Value {
        let command = action.command();
        let (label, danger) = match action {
            Action::Known(_) => (None, false),
            Action::Named { label, danger, .. } => (Some(label), *danger),
        };

        json!({
            "id": id,
            // The frontend has its own words for these.
            "label": label.filter(|_| !STANDARD_ACTIONS.contains(&id)),
            "danger": danger,
            "player": command.contains("{player}") || command.contains("{id}"),
            "text": command.contains("{text}"),
            // A name is not enough for these.
            "numbered": command.contains("{id}"),
        })
    }

    pub async fn show(state: GetState, server: GetServer) -> ApiResponseResult {
        let settings = settings::current(&state).await?;
        let known = game_of(&settings, &server);
        let game = match known {
            Some(game) => game,
            None => match games::by_id(ANY_STEAM_GAME) {
                Some(game)
                    if asks(&settings, &server) && status::is_steam(&state, &server).await? =>
                {
                    game
                }
                _ => return answer(json!({ "enabled": false, "game": null })),
            },
        };
        let address = status::address(&server);
        let code = match &game.code {
            Some(code) => {
                let places = files::places(&code.path, &variables(&state, &server).await?);
                // Not worth failing for if the node is away.
                let content = files::read(&state, &server, &places).await.ok().flatten();
                content
                    .map(|content| query::clean(&content.text))
                    .filter(|text| !text.is_empty())
                    .map(|text| json!({ "label": code.label, "value": text }))
            }
            None => None,
        };

        answer(json!({
            "enabled": true,
            "game": {
                "id": game.id,
                "name": if known.is_some() { &game.name } else { server.egg.name.as_str() },
                "query": game.query.is_some() || game.rcon.is_some(),
                "settings": !game.groups.is_empty(),
                "connect": game.connect.as_ref().zip(address.as_ref())
                    .map(|(link, address)| link.replace("{address}", address)),
                "address": address,
                "code": code,
                "hint": game.hint,
                "mods": !game.mods.is_empty(),
                "variables": game.variables,
                "resets": game.resets.iter().map(|reset| json!({
                    "id": reset.id,
                    "label": reset.label,
                    "text": reset.text,
                    "seed": reset.seed,
                })).collect::<Vec<_>>(),
                "actions": game.actions.iter().map(|(id, a)| action(id, a)).collect::<Vec<_>>(),
                "lists": game.lists.iter().map(|list| json!({
                    "id": list.id,
                    "hint": list.hint,
                })).collect::<Vec<_>>(),
            },
        }))
    }

    pub async fn players(state: GetState, server: GetServer) -> ApiResponseResult {
        let settings = settings::current(&state).await?;
        if !asks(&settings, &server) {
            return answer(json!({ "status": null }));
        }

        let status = status::current(&state, &server, game_of(&settings, &server)).await?;
        answer(json!({ "status": status }))
    }

    #[derive(Deserialize)]
    pub struct Run {
        #[serde(default)]
        player: String,
        #[serde(default)]
        id: String,
        #[serde(default)]
        text: String,
    }

    pub async fn run(
        state: GetState,
        permissions: GetPermissionManager,
        server: GetServer,
        activity_logger: GetServerActivityLogger,
        Path((_, name)): Path<(String, String)>,
        Json(data): Json<Run>,
    ) -> ApiResponseResult {
        permissions.has_server_permission("control.console")?;
        let game = required(&state, &server).await?;
        let action = game
            .actions
            .get(&name)
            .ok_or_else(|| refuse(StatusCode::NOT_FOUND, "this game has no such action"))?;

        let command = build(
            action.command(),
            &[
                ("player", &data.player),
                ("id", &data.id),
                ("text", &data.text),
            ],
        )?;
        send(&state, &server, &activity_logger, command).await?;

        answer(json!({}))
    }
}

/// Fills a command. The parts come from people, some from the game itself, and must not be able to
/// end the command or its quotes.
fn build(template: &str, parts: &[(&str, &str)]) -> Result<String, ApiResponse> {
    let mut command = String::new();
    let mut rest = template;
    while let Some(start) = rest.find('{') {
        let Some(end) = rest[start..].find('}').map(|end| start + end) else {
            break;
        };
        let name = &rest[start + 1..end];
        let Some((_, value)) = parts.iter().find(|(known, _)| *known == name) else {
            break;
        };

        let value = value.trim();
        let length = value.chars().count();
        let harmful =
            |c: char| c.is_control() || matches!(c, '"' | ';' | '\\' | '\u{2028}' | '\u{2029}');
        if length == 0 || length > 400 || value.contains(harmful) {
            return Err(refuse(
                StatusCode::BAD_REQUEST,
                "this text cannot be used in a command",
            ));
        }
        command.push_str(&rest[..start]);
        command.push_str(value);
        rest = &rest[end + 1..];
    }
    command.push_str(rest);

    Ok(command)
}

async fn send(
    state: &State,
    server: &Server,
    logger: &shared::models::server::ServerActivityLogger,
    command: String,
) -> Result<(), ApiResponse> {
    if files::command(state, server, logger, command).await? {
        return Ok(());
    }

    Err(refuse(
        StatusCode::CONFLICT,
        "the server has to run for this",
    ))
}

mod config {
    use super::*;

    struct Opened {
        places: Vec<String>,
        content: Option<Content>,
    }

    impl Opened {
        /// The path the settings belong to, also for a file that is not there yet.
        fn path(&self) -> &str {
            match &self.content {
                Some(content) => &content.path,
                None => self.places.first().map_or("", String::as_str),
            }
        }
    }

    async fn open(
        state: &State,
        server: &Server,
        game: &'static Game,
        wanted: impl Fn(&str) -> bool,
    ) -> Result<HashMap<&'static str, Opened>, ApiResponse> {
        let variables = variables(state, server).await?;
        let opened = game
            .files
            .iter()
            .filter(|(id, _)| wanted(id))
            .map(|(id, file)| {
                let places = files::places(&file.path, &variables);
                async move {
                    let content = files::read(state, server, &places).await?;
                    Ok::<_, ApiResponse>((id.as_str(), Opened { places, content }))
                }
            });

        Ok(try_join_all(opened).await?.into_iter().collect())
    }

    pub async fn show(
        state: GetState,
        permissions: GetPermissionManager,
        server: GetServer,
    ) -> ApiResponseResult {
        permissions.has_server_permission("files.read-content")?;
        let game = required(&state, &server).await?;
        let opened = open(&state, &server, game, |_| true).await?;
        let variables = variables(&state, &server).await?;

        let mut groups = Vec::new();
        for group in &game.groups {
            let mut fields = Vec::new();
            for field in &group.fields {
                let Some((id, file)) = game.file_of(field) else {
                    continue;
                };
                let Some(opened) = opened.get(id) else {
                    continue;
                };
                let at = field.at.as_slice();
                let value = opened
                    .content
                    .as_ref()
                    .and_then(|content| format::read(file.format, &content.text, at));
                let missing = opened.content.is_none();
                if (missing && file.optional)
                    || (value.is_none() && !missing && (file.strict || field.present))
                {
                    continue;
                }

                let key = field_key(id, field);
                let source = match game.replaced_by(&key, &variables) {
                    Some(name) => Source::Variable(name.into()),
                    None => egg::source(&server.egg.config_files, opened.path(), at, file.format),
                };
                let mut entry = json!(field);
                entry["key"] = json!(key);
                entry["file"] = json!(id);
                entry["value"] = match value {
                    Some(FileValue::List(items)) => json!(items),
                    Some(FileValue::Plain(text) | FileValue::Text(text)) => json!(text),
                    None => Value::Null,
                };
                match source {
                    Source::File => entry["source"] = json!("file"),
                    Source::Fixed => entry["source"] = json!("fixed"),
                    Source::Variable(name) => {
                        entry["source"] = json!("variable");
                        entry["variable"] = json!(name);
                    }
                }
                fields.push(entry);
            }
            if !fields.is_empty() {
                groups.push(json!({ "label": group.label, "fields": fields }));
            }
        }

        let used = game.files.iter().filter_map(|(id, file)| {
            let opened = opened.get(id.as_str())?;
            let missing = opened.content.is_none();
            (!missing || !file.optional).then(|| {
                json!({
                    "id": id,
                    "path": opened.path(),
                    "missing": missing,
                    "create": file.create,
                    "exclusive": file.exclusive,
                })
            })
        });

        answer(json!({ "groups": groups, "files": used.collect::<Vec<_>>() }))
    }

    #[derive(Deserialize)]
    pub struct Changes {
        values: HashMap<String, Value>,
        /// Only says whether it would work, so that no server is stopped for a wrong value.
        #[serde(default)]
        check: bool,
    }

    fn change(
        game: &Game,
        file: &File,
        content: &mut Content,
        key: &str,
        value: &Value,
        server: &Server,
        variables: &HashMap<String, String>,
    ) -> Result<(), &'static str> {
        let field = game
            .fields()
            .find(|field| {
                game.file_of(field)
                    .is_some_and(|(id, _)| field_key(id, field) == key)
            })
            .ok_or("this setting does not exist")?;
        let at = field.at.as_slice();
        if game.replaced_by(key, variables).is_some()
            || egg::source(&server.egg.config_files, &content.path, at, file.format) != Source::File
        {
            return Err("this setting is set by the panel");
        }
        let before = format::read(file.format, &content.text, at);
        if before.is_none() && (file.strict || field.present) {
            return Err("this setting is not in the file");
        }
        let value = field
            .accept(value, file.format)
            .ok_or("this value is not allowed")?;

        // Some games need quotes that others would show to the players.
        let style = Style {
            prefix: &file.prefix,
            quote: file.quote,
        };
        content.text = format::write(file.format, &content.text, at, &value, style).map_err(
            |err| match err {
                WriteError::NoPlace => "the file has no place for this setting yet",
                WriteError::NotAllowed => "the file cannot hold this value",
            },
        )?;

        Ok(())
    }

    /// Reads the files again and only touches what was changed, so other edits survive. Nothing is
    /// written if one of the values is wrong.
    pub async fn save(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        server: GetServer,
        activity_logger: GetServerActivityLogger,
        Json(data): Json<Changes>,
    ) -> ApiResponseResult {
        permissions.has_server_permission("files.read-content")?;
        permissions.has_server_permission("files.create")?;
        let game = required(&state, &server).await?;

        let file_of = |key: &str| key.split_once(':').map(|(id, _)| id.to_string());
        let wanted: Vec<_> = data.values.keys().filter_map(|key| file_of(key)).collect();
        let _lock = state
            .cache
            .lock(
                format!("zeus::olympia::files::{}", server.uuid),
                Some(30),
                Some(10_000),
            )
            .await?;
        let mut opened = open(&state, &server, game, |id| {
            wanted.iter().any(|wanted| wanted == id)
        })
        .await?;

        let variables = variables(&state, &server).await?;

        let mut errors = HashMap::new();
        // In the order of the game, so that new entries always end up in the same order.
        for field in game.fields() {
            let Some((id, file)) = game.file_of(field) else {
                continue;
            };
            let key = field_key(id, field);
            let Some(value) = data.values.get(&key) else {
                continue;
            };
            let Some(opened) = opened.get_mut(id) else {
                continue;
            };
            if opened.content.is_none() && file.create && !opened.places.is_empty() {
                opened.content = Some(Content {
                    path: opened.places[0].clone(),
                    text: String::new(),
                    encoding: Encoding::Utf8,
                });
            }
            let result = match &mut opened.content {
                Some(content) => change(game, file, content, &key, value, &server, &variables),
                None => Err("the file does not exist yet"),
            };
            if let Err(err) = result {
                errors.insert(key, err);
            }
        }
        for key in data.values.keys() {
            let known = game.fields().any(|field| {
                game.file_of(field)
                    .is_some_and(|(id, _)| field_key(id, field) == *key)
            });
            if !known {
                errors.insert(key.clone(), "this setting does not exist");
            }
        }
        if !errors.is_empty() {
            return ApiResponse::new_serialized(json!({
                "errors": ["some settings could not be saved"],
                "fields": errors,
            }))
            .with_status(StatusCode::BAD_REQUEST)
            .ok();
        }

        if data.check {
            return answer(json!({}));
        }

        for opened in opened.into_values() {
            if let Some(content) = opened.content {
                files::write(&state, &server, user.uuid, &activity_logger, &content).await?;
            }
        }

        answer(json!({}))
    }
}

mod lists {
    use super::*;

    fn find<'a>(game: &'a Game, id: &str) -> Result<&'a List, ApiResponse> {
        game.lists
            .iter()
            .find(|list| list.id == id)
            .ok_or_else(|| refuse(StatusCode::NOT_FOUND, "this game has no such list"))
    }

    fn is_entry(line: &str) -> bool {
        !line.is_empty()
            && !line.starts_with("//")
            && !line.starts_with('#')
            && !line.starts_with(';')
    }

    fn entries(list: &List, text: &str) -> Vec<String> {
        match list.format {
            ListFormat::Lines => text
                .lines()
                .map(str::trim)
                .filter(|line| is_entry(line))
                .map(str::to_string)
                .collect(),
            ListFormat::Json => {
                let key = list.key.as_deref().unwrap_or("name");
                let items: Vec<Value> = serde_json::from_str(text).unwrap_or_default();
                items
                    .iter()
                    .filter_map(|item| item.as_str().or_else(|| item[key].as_str()))
                    .map(str::to_string)
                    .collect()
            }
        }
    }

    pub async fn show(
        state: GetState,
        permissions: GetPermissionManager,
        server: GetServer,
        Path((_, id)): Path<(String, String)>,
    ) -> ApiResponseResult {
        permissions.has_server_permission("files.read-content")?;
        let list = find(required(&state, &server).await?, &id)?;
        let places = files::places(&list.path, &variables(&state, &server).await?);
        let content = files::read(&state, &server, &places).await?;

        answer(json!({
            "entries": content.as_ref().map(|c| entries(list, &c.text)).unwrap_or_default(),
            "path": content.as_ref().map(|content| &content.path).or(places.first()),
            // Everything else only works while the server runs.
            "editable": list.format == ListFormat::Lines,
        }))
    }

    #[derive(Deserialize)]
    #[serde(rename_all = "lowercase")]
    pub enum Change {
        Add(String),
        Remove(String),
    }

    pub async fn change(
        state: GetState,
        permissions: GetPermissionManager,
        user: GetUser,
        server: GetServer,
        activity_logger: GetServerActivityLogger,
        Path((_, id)): Path<(String, String)>,
        Json(change): Json<Change>,
    ) -> ApiResponseResult {
        let list = find(required(&state, &server).await?, &id)?;
        let (value, template) = match &change {
            Change::Add(value) => (value.trim(), &list.add),
            Change::Remove(value) => (value.trim(), &list.remove),
        };

        // The game keeps its lists in memory, so while it runs it has to do the change itself.
        if let Some(template) = template {
            let console = permissions.has_server_permission("control.console");
            if list.format == ListFormat::Json || console.is_ok() {
                console?;
                let command = build(template, &[("player", value)])?;
                let sent = files::command(&state, &server, &activity_logger, command).await?;
                if sent {
                    return answer(json!({ "sent": true }));
                }
            }
        }
        if list.format == ListFormat::Json {
            return Err(refuse(
                StatusCode::CONFLICT,
                "the server has to run for this",
            ));
        }

        permissions.has_server_permission("files.read-content")?;
        permissions.has_server_permission("files.create")?;
        if value.is_empty()
            || value.len() > 400
            || value.chars().any(char::is_control)
            || !is_entry(value)
        {
            return Err(refuse(StatusCode::BAD_REQUEST, "this entry is not allowed"));
        }
        let places = files::places(&list.path, &variables(&state, &server).await?);
        let _lock = state
            .cache
            .lock(
                format!("zeus::olympia::files::{}", server.uuid),
                Some(30),
                Some(10_000),
            )
            .await?;
        let mut content = match files::read(&state, &server, &places).await? {
            Some(content) => content,
            None => Content {
                path: places
                    .first()
                    .cloned()
                    .ok_or_else(|| refuse(StatusCode::NOT_FOUND, "file not found"))?,
                text: String::new(),
                encoding: Encoding::Utf8,
            },
        };
        content.text = with_change(&content.text, &change);
        files::write(&state, &server, user.uuid, &activity_logger, &content).await?;

        answer(json!({ "sent": false }))
    }

    fn with_change(text: &str, change: &Change) -> String {
        let end = if text.contains("\r\n") { "\r\n" } else { "\n" };
        let mut lines: Vec<&str> = text.lines().collect();
        match change {
            Change::Add(value) => {
                if !lines.iter().any(|line| line.trim() == value.trim()) {
                    lines.push(value.trim());
                }
            }
            Change::Remove(value) => lines.retain(|line| line.trim() != value.trim()),
        }

        lines.iter().map(|line| format!("{line}{end}")).collect()
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn changes_one_line_and_keeps_the_rest() {
            let text = "// admins\r\n123\r\n456";
            assert_eq!(
                with_change(text, &Change::Add(" 789 ".into())),
                "// admins\r\n123\r\n456\r\n789\r\n"
            );
            assert_eq!(
                with_change(text, &Change::Add("123".into())),
                "// admins\r\n123\r\n456\r\n"
            );
            assert_eq!(
                with_change(text, &Change::Remove("123".into())),
                "// admins\r\n456\r\n"
            );
            assert_eq!(with_change("", &Change::Add("1".into())), "1\n");
        }
    }
}

mod overview {
    use super::*;

    #[derive(Deserialize)]
    pub struct Servers {
        servers: String,
    }

    const MOST_SERVERS: usize = 100;

    /// Player numbers for the server list. Names are left out, nobody shows them there.
    pub async fn status(
        state: GetState,
        permissions: GetPermissionManager,
        Query(query): Query<Servers>,
    ) -> ApiResponseResult {
        let settings = settings::current(&state).await?;
        let uuids: Vec<uuid::Uuid> = query
            .servers
            .split(',')
            .filter_map(|uuid| uuid.parse().ok())
            .take(MOST_SERVERS)
            .collect();
        let servers = Server::by_user_uuids(&state.database, &permissions, &uuids).await?;

        let asked = servers
            .iter()
            .filter(|server| asks(&settings, server))
            .map(|server| {
                let (state, settings) = (&state, &settings);
                async move {
                    let found = status::current(state, server, game_of(settings, server)).await;
                    found.ok().flatten().map(|status| {
                        (
                            server.uuid,
                            json!({ "players": status.players, "max": status.max }),
                        )
                    })
                }
            });
        let found: HashMap<_, _> = futures_util::future::join_all(asked)
            .await
            .into_iter()
            .flatten()
            .collect();

        answer(json!({ "servers": found }))
    }
}

mod manage {
    use super::*;

    pub async fn show(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
        permissions.has_admin_permission(PERMISSION_READ)?;

        let eggs: Vec<(uuid::Uuid, String, String, Vec<String>, Value)> = sqlx::query_as(
            "SELECT nest_eggs.uuid, nest_eggs.name, nests.name, nest_eggs.features, nest_eggs.config_files::jsonb
            FROM nest_eggs JOIN nests ON nests.uuid = nest_eggs.nest_uuid
            ORDER BY nests.name, nest_eggs.name",
        )
        .fetch_all(state.database.read())
        .await
        .map_err(anyhow::Error::from)?;
        let eggs = eggs
            .into_iter()
            .map(|(uuid, name, nest, features, configs)| {
                let configs = configs.as_array().cloned().unwrap_or_default();
                let files = configs.iter().filter_map(|config| config["file"].as_str());
                let detected = games::detect(&name, &features, files).map(|game| &game.id);

                json!({ "uuid": uuid, "name": name, "nest": nest, "detected": detected })
            });

        let mut known: Vec<_> = games::all()
            .iter()
            .map(|game| {
                json!({
                    "id": game.id,
                    "name": game.name,
                    "settings": game.fields().count(),
                    "query": game.query.is_some() || game.rcon.is_some(),
                    "actions": game.actions.len(),
                    "lists": game.lists.len(),
                })
            })
            .collect();
        known.sort_by_key(|game| game["name"].as_str().unwrap_or_default().to_lowercase());

        let settings = settings::current(&state).await?;

        answer(json!({
            "curseforge": !settings.curseforge_key.is_empty(),
            "settings": settings,
            "eggs": eggs.collect::<Vec<_>>(),
            "games": known,
        }))
    }

    #[derive(Deserialize)]
    pub struct Update {
        #[serde(flatten)]
        settings: OlympiaSettings,
        /// Left out if it stays, empty to forget it.
        curseforge_key: Option<String>,
    }

    pub async fn update(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        Json(update): Json<Update>,
    ) -> ApiResponseResult {
        permissions.has_admin_permission(PERMISSION_UPDATE)?;
        let Update {
            settings: mut data,
            curseforge_key,
        } = update;
        let key = curseforge_key.map(|key| key.trim().to_string());
        if key
            .as_ref()
            .is_some_and(|key| key.len() > 200 || !key.bytes().all(|b| b.is_ascii_graphic()))
        {
            return Err(refuse(StatusCode::BAD_REQUEST, "this is not a key"));
        }
        if let Err(errors) = shared::utils::validate_data(&data) {
            return ApiResponse::new_serialized(shared::ApiError::new_strings_value(errors))
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }

        let mut settings = state.settings.get_mut().await?;
        let own = &mut settings
            .find_mut_extension_settings::<ZeusSettings>()?
            .olympia;
        data.curseforge_key = match &key {
            Some(key) => key.as_str().into(),
            None => own.curseforge_key.clone(),
        };
        *own = data.clone();
        settings.save().await?;
        let mut entry = json!(data);
        entry["curseforge_key_changed"] = json!(key.is_some());
        activity_logger.log("zeus-olympia:update", entry).await;

        answer(json!({ "settings": data, "curseforge": !data.curseforge_key.is_empty() }))
    }
}

pub fn server(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/", get(game::show))
        .route("/players", get(game::players))
        .route("/actions/{action}", post(game::run))
        .route("/settings", get(config::show).put(config::save))
        .route("/lists/{list}", get(lists::show).post(lists::change))
        .route("/mods", get(mods::shelves))
        .route("/mods/{shelf}", get(mods::show).post(mods::install))
        .route("/mods/{shelf}/search", get(mods::search))
        .route("/mods/{shelf}/remove", post(mods::remove))
        .route("/resets/{reset}", post(resets::run))
        .with_state(state.clone())
}

pub fn client(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/status", get(overview::status))
        .with_state(state.clone())
}

pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .route("/", get(manage::show).put(manage::update))
        .with_state(state.clone())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn commands_cannot_be_broken_out_of() {
        let ok = |player: &str| build("kick \"{player}\" now", &[("player", player)]).ok();
        assert_eq!(ok("Mira K").as_deref(), Some("kick \"Mira K\" now"));
        assert_eq!(ok("{text}").as_deref(), Some("kick \"{text}\" now"));
        for bad in ["", " ", "a\nstop", "a\"; quit", "a;b", "a\\"] {
            assert!(ok(bad).is_none(), "{bad:?}");
        }
    }

    #[test]
    fn a_command_keeps_other_braces() {
        assert_eq!(build("say {} {x}", &[]).ok().as_deref(), Some("say {} {x}"));
    }
}
