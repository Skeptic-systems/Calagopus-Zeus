//! Mods and plugins of one server: what it can use, what it has, and how something gets there.

use super::{
    files, format,
    games::{Game, Shelf},
    loader,
    routes::{answer, refuse, required, variables},
    settings,
    store::{self, Fit, Item, Package, Source, Trouble},
};
use axum::{
    Json,
    extract::{Path, Query},
    http::StatusCode,
};
use compact_str::CompactString;
use futures_util::{StreamExt, TryStreamExt, stream};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use shared::{
    GetState, State,
    models::{
        server::{GetServer, GetServerActivityLogger, Server},
        user::GetPermissionManager,
    },
    response::{ApiResponse, ApiResponseResult},
};
use std::{
    cmp::Ordering,
    collections::{HashMap, HashSet},
};

/// A mod and everything it needs. More than this is a mistake or a trap.
const MOST_PACKAGES: usize = 30;
const MOST_LISTED: usize = 400;
const MAX_SEARCH: usize = 100;

/// Where the mods of a shelf go on this server.
#[derive(Default)]
struct Place {
    folder: Option<String>,
    variable: Option<String>,
    fit: Fit,
    /// Why it does not work yet.
    missing: Option<&'static str>,
}

/// One mod on a server.
#[derive(Serialize, Default)]
struct Installed {
    /// The name of the file or folder, or the number in the variable.
    key: String,
    #[serde(flatten)]
    item: Item,
    newer: Option<String>,
}

fn problem(trouble: Trouble) -> ApiResponse {
    match trouble {
        Trouble::Unreachable => refuse(StatusCode::BAD_GATEWAY, "the mod store does not answer"),
        Trouble::Unknown => refuse(
            StatusCode::NOT_FOUND,
            "the mod store does not know this mod",
        ),
        Trouble::NoFit => refuse(
            StatusCode::CONFLICT,
            "this mod has no version for this server",
        ),
        Trouble::NoKey => refuse(StatusCode::CONFLICT, "the mod store wants a key"),
    }
}

async fn names(state: &State, server: &Server, folder: &str) -> Result<Vec<String>, ApiResponse> {
    let entries = files::list(state, server, folder)
        .await?
        .unwrap_or_default();

    Ok(entries
        .into_iter()
        .map(|entry| entry.name.to_string())
        .collect())
}

/// The version of Minecraft, from what the server has written down or been installed with.
async fn minecraft_version(
    state: &State,
    server: &Server,
    root: &[String],
    variables: &HashMap<String, String>,
) -> Result<Option<String>, ApiResponse> {
    let there = |name: &str| root.iter().any(|entry| entry == name);
    if there("version_history.json")
        && let Some(history) =
            files::read(state, server, &["version_history.json".to_string()]).await?
        && let Some(version) = loader::in_history(&history.text)
    {
        return Ok(Some(version));
    }
    let chosen = ["MINECRAFT_VERSION", "MC_VERSION", "VANILLA_VERSION"]
        .iter()
        .filter_map(|name| variables.get(*name))
        .find(|version| loader::is_version(version));
    if let Some(version) = chosen {
        return Ok(Some(version.clone()));
    }

    // `latest` was asked for, so what counts is what was unpacked last.
    for folder in ["versions", "libraries/net/minecraft/server"] {
        let entries = files::list(state, server, folder)
            .await?
            .unwrap_or_default();
        let newest = entries
            .iter()
            .map(|entry| {
                (
                    entry.modified,
                    entry.name.split('-').next().unwrap_or_default(),
                )
            })
            .filter(|(_, name)| loader::is_version(name))
            .max_by(|a, b| a.0.cmp(&b.0).then_with(|| loader::newer(a.1, b.1)));
        if let Some((_, version)) = newest {
            return Ok(Some(version.to_string()));
        }
    }

    Ok(None)
}

/// `None` if this server has no use for the shelf at all.
async fn place(
    state: &State,
    server: &Server,
    shelf: &Shelf,
) -> Result<Option<Place>, ApiResponse> {
    let variables = variables(state, server).await?;
    let mut place = Place {
        folder: shelf.folder.clone(),
        fit: Fit {
            app: shelf.app,
            loaders: shelf.loaders.clone(),
            ..Default::default()
        },
        ..Default::default()
    };

    match shelf.source {
        Source::Workshop | Source::Curseforge => {
            place.variable = shelf
                .variables
                .iter()
                .find(|name| variables.contains_key(*name))
                .cloned();
            if place.variable.is_none() {
                place.missing = Some("variable");
            }
            if shelf.source == Source::Curseforge {
                let key = settings::current(state).await?.curseforge_key;
                place.fit.key = Some(key.to_string()).filter(|key| !key.is_empty());
            }
        }
        Source::Modrinth if !shelf.loaders.is_empty() => {}
        Source::Modrinth => {
            let root = names(state, server, "/").await?;
            let libraries = if root.iter().any(|name| name == "libraries") {
                names(state, server, "libraries/net").await?
            } else {
                Vec::new()
            };
            let found = loader::detect(
                &server.egg.name,
                &root.iter().map(String::as_str).collect::<Vec<_>>(),
                &libraries.iter().map(String::as_str).collect::<Vec<_>>(),
            );
            let loaders = if shelf.id == "plugins" {
                found.plugins
            } else {
                found.mods
            };
            if loaders.is_empty() {
                return Ok(None);
            }
            place.fit.loaders = loaders.into_iter().map(String::from).collect();
            place.fit.version = minecraft_version(state, server, &root, &variables).await?;
        }
        Source::Umod => {
            let chosen = variables.get("FRAMEWORK").map(|name| name.to_lowercase());
            let framework = match chosen.as_deref() {
                Some(name) if name.contains("carbon") => Some("carbon"),
                Some(name) if name.contains("oxide") || name.contains("umod") => Some("oxide"),
                Some(name) if name.contains("vanilla") => None,
                _ => {
                    let root = names(state, server, "/").await?;
                    ["carbon", "oxide"]
                        .into_iter()
                        .find(|name| root.iter().any(|entry| entry == name))
                }
            };
            match framework {
                Some(framework) => place.folder = Some(format!("{framework}/plugins")),
                None => place.missing = Some("framework"),
            }
        }
        Source::Thunderstore => {
            if !files::has(state, server, "/", "BepInEx").await? {
                place.missing = Some("bepinex");
            }
        }
        Source::Ficsit => {
            let builds = names(state, server, "Engine/Binaries").await?;
            if builds.is_empty() {
                place.missing = Some("install");
            }
            let linux = builds.is_empty() || builds.iter().any(|name| name == "Linux");
            place.fit.target = Some(
                if linux {
                    "LinuxServer"
                } else {
                    "WindowsServer"
                }
                .into(),
            );
        }
    }

    Ok(Some(place))
}

#[derive(Deserialize)]
pub struct Search {
    #[serde(default)]
    q: String,
    #[serde(default)]
    page: usize,
    /// For servers whose version cannot be seen.
    version: Option<String>,
}

async fn find(
    state: &State,
    server: &Server,
    id: &str,
    version: Option<String>,
) -> Result<(&'static Shelf, Place), ApiResponse> {
    let nothing = || refuse(StatusCode::NOT_FOUND, "this server has no place for mods");
    let game: &'static Game = required(state, server).await?;
    let shelf = game
        .mods
        .iter()
        .find(|shelf| shelf.id == id)
        .ok_or_else(nothing)?;
    let mut place = place(state, server, shelf).await?.ok_or_else(nothing)?;
    if place.missing.is_some() {
        return Err(nothing());
    }
    if place.fit.version.is_none() {
        place.fit.version = version.filter(|version| loader::is_version(version));
    }

    Ok((shelf, place))
}

pub async fn shelves(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
) -> ApiResponseResult {
    permissions.has_server_permission("files.read-content")?;
    let game = required(&state, &server).await?;

    let switchable = variables(&state, &server).await?.contains_key("FRAMEWORK");
    let mut shelves = Vec::new();
    for shelf in &game.mods {
        let Some(place) = place(&state, &server, shelf).await? else {
            continue;
        };
        shelves.push(json!({
            "id": shelf.id,
            "source": shelf.source,
            "missing": place.missing,
            "switchable": switchable,
            "variable": place.variable,
            "shared": shelf.shared,
            "loader": place.fit.loaders.first(),
            "version": place.fit.version,
            "versioned": shelf.source == Source::Modrinth && shelf.loaders.is_empty(),
            "searchable": shelf.source != Source::Curseforge || place.fit.key.is_some(),
        }));
    }

    answer(json!({ "shelves": shelves }))
}

pub async fn search(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
    Path((_, id)): Path<(String, String)>,
    Query(query): Query<Search>,
) -> ApiResponseResult {
    permissions.has_server_permission("files.read-content")?;
    state
        .cache
        .ratelimit(
            "zeus/olympia/search",
            60,
            60,
            permissions_key(&server, "search"),
        )
        .await?;
    let (shelf, place) = find(&state, &server, &id, query.version).await?;

    let text: String = query.q.trim().chars().take(MAX_SEARCH).collect();
    let page = store::search(&state, shelf.source, &place.fit, &text, query.page.min(200))
        .await
        .map_err(problem)?;

    answer(json!(page))
}

fn permissions_key(server: &Server, what: &str) -> String {
    format!("{}/{what}", server.uuid)
}

/// The numbers in a variable like `731604991,895711211`, in their order.
fn numbers(value: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    for part in value.split([',', ' ', ';']) {
        let part = part.trim().trim_matches('"');
        let fine = (1..=20).contains(&part.len()) && part.bytes().all(|b| b.is_ascii_digit());
        if fine && !found.iter().any(|known| known == part) {
            found.push(part.into());
        }
    }
    found
}

/// Puts names and pictures of the store to what a server has.
async fn with_details(
    state: &State,
    source: Source,
    fit: &Fit,
    mut found: Vec<Installed>,
) -> Vec<Installed> {
    let mut ids: Vec<String> = found
        .iter()
        .filter(|installed| !installed.item.id.is_empty())
        .map(|installed| installed.item.id.clone())
        .collect();
    ids.sort();
    ids.dedup();
    // Without the store the list still shows what is there.
    let known = store::describe(state, source, fit, &ids)
        .await
        .unwrap_or_default();
    let known: HashMap<String, Item> = known
        .into_iter()
        .map(|item| (item.id.to_lowercase(), item))
        .collect();

    for installed in &mut found {
        let Some(item) = known.get(&installed.item.id.to_lowercase()) else {
            continue;
        };
        let version = installed.item.version.take();
        if installed.newer.is_none()
            && let (Some(own), Some(latest)) = (&version, &item.version)
            && loader::newer(latest, own) == Ordering::Greater
        {
            installed.newer = Some(latest.clone());
        }
        installed.item = Item {
            version,
            ..item.clone()
        };
    }

    found
}

/// The version a plugin for Rust names in its code: `[Info("Vanish", "Whispers88", "2.1.6")]`
fn plugin_version(code: &str) -> Option<String> {
    let info = code.split_once("[Info(")?.1.split_once(")]")?.0;
    let version = info.rsplit(',').next()?.trim().trim_matches('"');
    (!version.is_empty() && version.len() < 30).then(|| version.to_string())
}

async fn installed(
    state: &State,
    server: &Server,
    shelf: &Shelf,
    place: &Place,
) -> Result<Vec<Installed>, ApiResponse> {
    if let Some(variable) = &place.variable {
        let value = variables(state, server)
            .await?
            .remove(variable)
            .unwrap_or_default();
        let found = numbers(&value)
            .into_iter()
            .map(|id| Installed {
                key: id.clone(),
                item: Item {
                    name: id.clone(),
                    id,
                    ..Default::default()
                },
                newer: None,
            })
            .collect();
        return Ok(with_details(state, shelf.source, &place.fit, found).await);
    }

    let folder = place.folder.as_deref().unwrap_or_default();
    let mut entries = files::list(state, server, folder)
        .await?
        .unwrap_or_default();
    entries.retain(|entry| !entry.name.starts_with('.'));
    entries.truncate(MOST_LISTED);

    let mut found: Vec<Installed> = match shelf.source {
        Source::Modrinth => {
            let jars: Vec<String> = entries
                .iter()
                .filter(|entry| entry.file && entry.name.ends_with(".jar"))
                .map(|entry| entry.name.to_string())
                .collect();
            let hashes = files::hashes(state, server, folder, &jars).await?;
            let all: Vec<String> = hashes.values().cloned().collect();
            let known = store::by_hash(&place.fit, &all).await.unwrap_or_default();

            jars.into_iter()
                .map(|key| {
                    let known = hashes.get(&key).and_then(|hash| known.get(hash));
                    Installed {
                        item: Item {
                            id: known.map(|known| known.project.clone()).unwrap_or_default(),
                            name: key.trim_end_matches(".jar").into(),
                            version: known.map(|known| known.version.clone()),
                            ..Default::default()
                        },
                        newer: known.and_then(|known| known.newer.clone()),
                        key,
                    }
                })
                .collect()
        }
        // One file each, or a folder with a file that describes it.
        _ => {
            let source = shelf.source;
            stream::iter(entries)
                .map(|entry| async move {
                    let key = entry.name.to_string();
                    let (name, path) = match source {
                        Source::Umod if entry.file => match key.strip_suffix(".cs") {
                            Some(name) => (name, Some(format!("{folder}/{key}"))),
                            None => return Ok(None),
                        },
                        Source::Thunderstore if entry.file => match key.strip_suffix(".dll") {
                            Some(name) => (name, None),
                            None => return Ok(None),
                        },
                        Source::Thunderstore if entry.directory => {
                            (key.as_str(), Some(format!("{folder}/{key}/manifest.json")))
                        }
                        Source::Ficsit if entry.directory => {
                            (key.as_str(), Some(format!("{folder}/{key}/{key}.uplugin")))
                        }
                        _ => return Ok(None),
                    };
                    // A plugin that is too big to read is still a plugin.
                    let text = match path {
                        Some(path) => files::read(state, server, &[path]).await.ok().flatten(),
                        None => None,
                    };
                    let text = text.map(|content| content.text).unwrap_or_default();
                    let version = match source {
                        Source::Umod => plugin_version(&text),
                        _ => serde_json::from_str::<Value>(text.trim_start_matches('\u{feff}'))
                            .ok()
                            .and_then(|about| {
                                let version = about["version_number"]
                                    .as_str()
                                    .or(about["SemVersion"].as_str());
                                version.map(String::from)
                            }),
                    };
                    let id = match source {
                        // `Owner-Name`, sometimes with the version behind it
                        Source::Thunderstore if name.contains('-') => {
                            name.split('-').take(2).collect::<Vec<_>>().join("-")
                        }
                        Source::Thunderstore => String::new(),
                        _ => name.to_string(),
                    };
                    Ok::<_, ApiResponse>(Some(Installed {
                        item: Item {
                            id,
                            name: name.to_string(),
                            version,
                            ..Default::default()
                        },
                        key,
                        newer: None,
                    }))
                })
                .buffered(6)
                .try_filter_map(|found| async move { Ok(found) })
                .try_collect()
                .await?
        }
    };
    found = with_details(state, shelf.source, &place.fit, found).await;
    found.sort_by_key(|installed| installed.item.name.to_lowercase());

    Ok(found)
}

pub async fn show(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
    Path((_, id)): Path<(String, String)>,
    Query(query): Query<Search>,
) -> ApiResponseResult {
    permissions.has_server_permission("files.read-content")?;
    let (shelf, place) = find(&state, &server, &id, query.version).await?;
    if place.variable.is_some() {
        permissions.has_server_permission("startup.read")?;
    }

    answer(json!({ "items": installed(&state, &server, shelf, &place).await? }))
}

/// A mod with all it needs, what is needed first.
async fn resolve(
    source: Source,
    fit: &Fit,
    id: &str,
    there: &HashSet<String>,
) -> Result<(Vec<Package>, Vec<String>), ApiResponse> {
    let mut seen: HashSet<String> = HashSet::new();
    let mut waiting = vec![id.to_string()];
    let (mut packages, mut missing) = (Vec::new(), Vec::new());
    while let Some(next) = waiting.pop() {
        let first = packages.is_empty();
        let known = next.to_lowercase();
        if !seen.insert(known.clone()) || (!first && there.contains(&known)) {
            continue;
        }
        if packages.len() >= MOST_PACKAGES {
            return Err(refuse(
                StatusCode::CONFLICT,
                "this mod needs too many others",
            ));
        }
        match store::package(source, fit, &next).await {
            Ok(package) => {
                seen.insert(package.id.to_lowercase());
                waiting.extend(package.needs.iter().cloned());
                packages.push(package);
            }
            Err(trouble) if first => return Err(problem(trouble)),
            // Nothing is half installed because a store is down for a moment.
            Err(Trouble::Unreachable) => return Err(problem(Trouble::Unreachable)),
            Err(_) => missing.push(next),
        }
    }
    packages.reverse();

    Ok((packages, missing))
}

#[derive(Deserialize)]
pub struct Install {
    id: String,
    version: Option<String>,
}

pub async fn install(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
    activity_logger: GetServerActivityLogger,
    Path((_, id)): Path<(String, String)>,
    Json(data): Json<Install>,
) -> ApiResponseResult {
    permissions.has_server_permission("files.read-content")?;
    permissions.has_server_permission("files.create")?;
    let may_replace = permissions.has_server_permission("files.delete").is_ok();
    state
        .cache
        .ratelimit(
            "zeus/olympia/install",
            30,
            60,
            permissions_key(&server, "install"),
        )
        .await?;

    // Goes on if the browser is closed, so that nothing stays half done.
    tokio::spawn(async move {
        let (shelf, place) = find(&state, &server, &id, data.version).await?;
        let folder = place.folder.as_deref().ok_or_else(|| {
            refuse(
                StatusCode::BAD_REQUEST,
                "this game downloads its mods itself",
            )
        })?;
        let _lock = state
            .cache
            .lock(
                format!("zeus::olympia::mods::{}", server.uuid),
                Some(900),
                Some(1500),
            )
            .await
            .map_err(|_| refuse(StatusCode::CONFLICT, "another mod is still being installed"))?;

        let there = installed(&state, &server, shelf, &place).await?;
        let ids = there
            .iter()
            .map(|installed| installed.item.id.to_lowercase())
            .filter(|id| !id.is_empty())
            .collect();
        let (packages, missing) = resolve(shelf.source, &place.fit, &data.id, &ids).await?;

        let mut done = Vec::new();
        for package in &packages {
            let old: Vec<CompactString> = there
                .iter()
                .filter(|installed| installed.item.id.eq_ignore_ascii_case(&package.id))
                .map(|installed| installed.key.as_str().into())
                .collect();
            if !old.is_empty() && !may_replace {
                return Err(refuse(
                    StatusCode::FORBIDDEN,
                    "you may not replace files on this server",
                ));
            }
            files::install(&state, &server, &activity_logger, package, folder, old).await?;
            done.push(&package.name);
        }

        answer(json!({ "installed": done, "missing": missing }))
    })
    .await?
}

#[derive(Deserialize)]
pub struct Remove {
    key: CompactString,
}

pub async fn remove(
    state: GetState,
    permissions: GetPermissionManager,
    server: GetServer,
    activity_logger: GetServerActivityLogger,
    Path((_, id)): Path<(String, String)>,
    Json(data): Json<Remove>,
) -> ApiResponseResult {
    permissions.has_server_permission("files.delete")?;
    let (shelf, place) = find(&state, &server, &id, None).await?;
    let folder = place.folder.as_deref().ok_or_else(|| {
        refuse(
            StatusCode::BAD_REQUEST,
            "this game downloads its mods itself",
        )
    })?;

    // Only what is in the folder can be named, so nobody gets out of it.
    if !files::has(&state, &server, folder, &data.key).await? {
        return Err(refuse(StatusCode::NOT_FOUND, "file not found"));
    }
    files::remove(
        &state,
        &server,
        &activity_logger,
        folder,
        vec![data.key.clone()],
    )
    .await?;
    if shelf.source == Source::Thunderstore
        && files::has(&state, &server, files::PATCHERS, &data.key).await?
    {
        files::remove(
            &state,
            &server,
            &activity_logger,
            files::PATCHERS,
            vec![data.key],
        )
        .await?;
    }

    answer(json!({}))
}

/// The value of a setting right now, for names that depend on it.
pub async fn setting(
    state: &State,
    server: &Server,
    game: &Game,
    file: &str,
    at: &[String],
) -> Result<Option<String>, ApiResponse> {
    let Some(file) = game.files.get(file) else {
        return Ok(None);
    };
    let places = files::places(&file.path, &variables(state, server).await?);
    let content = files::read(state, server, &places).await?;

    Ok(content
        .and_then(|content| format::read(file.format, &content.text, at))
        .and_then(|value| match value {
            format::Value::Plain(text) | format::Value::Text(text) => Some(text),
            format::Value::List(_) => None,
        }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_what_is_installed() {
        assert_eq!(
            numbers("731604991, 895711211,731604991"),
            ["731604991", "895711211"]
        );
        assert_eq!(numbers("\"1,2\" x; $(rm)"), ["1", "2"]);
        assert_eq!(numbers(""), [""; 0]);
        let code =
            "namespace Oxide.Plugins {\n [Info(\"Vanish\", \"Whispers88\", \"2.1.6\")]\n class";
        assert_eq!(plugin_version(code).as_deref(), Some("2.1.6"));
        assert_eq!(plugin_version("class X {}"), None);
    }
}
