//! Starts a world over: throws away what a season has built up and leaves everything else.

use super::{
    files,
    games::{OneOrMany, Reset},
    mods,
    routes::{answer, refuse, required, variables},
};
use axum::{extract::Path, http::StatusCode};
use regex::Regex;
use serde_json::json;
use shared::{
    GetState,
    models::{
        server::{GetServer, GetServerActivityLogger},
        user::GetPermissionManager,
    },
    response::ApiResponseResult,
};
use std::collections::HashMap;

/// `{level}_nether` or `player.states.*.db`. Only stars of the description stand for anything, not
/// those in a value.
fn pattern(template: &str, values: &HashMap<String, String>) -> Option<Regex> {
    let mut result = String::from("^");
    let mut rest = template;
    while let Some(at) = rest.find(['{', '*']) {
        result.push_str(&regex::escape(&rest[..at]));
        if rest[at..].starts_with('*') {
            result.push_str(".*");
            rest = &rest[at + 1..];
            continue;
        }
        let end = at + rest[at..].find('}')?;
        let value = values.get(&rest[at + 1..end])?.trim();
        if value.is_empty() || matches!(value, "." | "..") || value.contains(['/', '\\']) {
            return None;
        }
        result.push_str(&regex::escape(value));
        rest = &rest[end + 1..];
    }
    result.push_str(&regex::escape(rest));
    result.push('$');

    Regex::new(&result).ok()
}

fn matches(reset: &Reset, values: &HashMap<String, String>, name: &str) -> bool {
    reset
        .files
        .iter()
        .filter_map(|template| pattern(template, values))
        .any(|pattern| pattern.is_match(name))
}

pub async fn run(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
    activity_logger: GetServerActivityLogger,
    Path((_, id)): Path<(String, String)>,
) -> ApiResponseResult {
    permissions.has_server_permission("files.delete")?;
    let game = required(&state, &server).await?;
    let reset = game
        .resets
        .iter()
        .find(|reset| reset.id == id)
        .ok_or_else(|| refuse(StatusCode::NOT_FOUND, "this game cannot be started over"))?;
    // A running game would write everything again when it stops.
    if !files::is_off(&state, &server).await? {
        return Err(refuse(
            StatusCode::CONFLICT,
            "the server has to be off for this",
        ));
    }

    let mut values = variables(&state, &server).await?;
    if let Some(setting) = &reset.setting {
        let at = setting.at.as_slice();
        let value = mods::setting(&state, &server, game, &setting.file, at).await?;
        let value = value.filter(|value| !value.trim().is_empty());
        values.insert(
            setting.name.clone(),
            value.unwrap_or_else(|| setting.default.clone()),
        );
    }

    let folders: &OneOrMany = &reset.folder;
    for folder in files::places(folders, &values) {
        let Some(entries) = files::list(&state, &server, &folder).await? else {
            continue;
        };
        let names: Vec<_> = entries
            .into_iter()
            .map(|entry| entry.name)
            .filter(|name| matches(reset, &values, name))
            .collect();
        let count = files::remove(&state, &server, &activity_logger, &folder, names).await?;
        return answer(json!({ "removed": count }));
    }

    answer(json!({ "removed": 0 }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_finds_what_belongs_to_the_world() {
        let values = |level: &str| HashMap::from([("level".to_string(), level.to_string())]);
        let hit = |template: &str, level: &str, name: &str| {
            pattern(template, &values(level)).is_some_and(|pattern| pattern.is_match(name))
        };
        assert!(hit("{level}_nether", "my world", "my world_nether"));
        assert!(hit("player.states.*.db*", "", "player.states.266.db-wal"));
        assert!(!hit("player.states.*.db", "", "player.blueprints.5.db"));
        assert!(!hit("*.map", "", "mapXmap"));
        // Values never become patterns, and strange ones match nothing.
        assert!(!hit("{level}", "*", "plugins"));
        assert!(!hit("{level}", ".*", "plugins"));
        for level in ["", "..", "a/b", "."] {
            assert!(pattern("{level}", &values(level)).is_none(), "{level:?}");
        }
        assert!(pattern("{nope}", &values("x")).is_none());
    }
}
