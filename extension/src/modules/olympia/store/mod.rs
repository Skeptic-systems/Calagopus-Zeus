//! Where mods and plugins come from. Each store is one file that searches, describes and resolves
//! what somebody picked. Addresses for downloads always come from the store itself, never from the
//! browser.

use serde::{Deserialize, Serialize, de::DeserializeOwned};
use shared::State;
use std::{sync::LazyLock, time::Duration};

mod curseforge;
mod ficsit;
mod modrinth;
mod thunderstore;
mod umod;
mod workshop;

pub use modrinth::by_hash;

pub const PAGE: usize = 20;
/// Results of a search and what a mod is called stay the same for a while.
const SEARCH_FRESH: u64 = 300;
const ITEM_FRESH: u64 = 1800;
const MAX_ANSWER: usize = 8 * 1024 * 1024;

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Modrinth,
    Umod,
    Thunderstore,
    Ficsit,
    Workshop,
    Curseforge,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Item {
    /// How the store calls it.
    pub id: String,
    pub name: String,
    pub summary: String,
    pub icon: Option<String>,
    pub author: Option<String>,
    pub downloads: Option<u64>,
    /// The page people can read.
    pub page: Option<String>,
    /// The newest version, if the store tells it along the way.
    pub version: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct Page {
    pub items: Vec<Item>,
    pub more: bool,
}

/// What a server needs, so that only matching mods are offered.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct Fit {
    pub loaders: Vec<String>,
    /// The version of the game.
    pub version: Option<String>,
    /// The kind of server a build has to be made for.
    pub target: Option<String>,
    /// The number of the game in its store.
    pub app: u32,
    #[serde(skip)]
    pub key: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Shape {
    File(String),
    /// An archive that belongs into a folder of its own.
    Folder(String),
}

/// One download.
#[derive(Clone, Debug)]
pub struct Package {
    pub id: String,
    pub name: String,
    pub url: String,
    pub shape: Shape,
    /// Other mods it does not work without.
    pub needs: Vec<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Trouble {
    Unreachable,
    Unknown,
    /// There is no version for this server.
    NoFit,
    /// The store wants a key an admin has to enter.
    NoKey,
}

type Found<T> = Result<T, Trouble>;

static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .connect_timeout(Duration::from_secs(6))
        .user_agent("calagopus-panel-extension/1.0")
        .build()
        .unwrap_or_default()
});

async fn body(request: reqwest::RequestBuilder) -> Found<Vec<u8>> {
    let mut response = request.send().await.map_err(|err| {
        tracing::warn!("zeus: a mod store cannot be reached: {err}");
        Trouble::Unreachable
    })?;
    match response.status().as_u16() {
        200..=299 => {}
        400 | 404 => return Err(Trouble::Unknown),
        401 | 403 => return Err(Trouble::NoKey),
        status => {
            tracing::warn!("zeus: a mod store answered with {status}");
            return Err(Trouble::Unreachable);
        }
    }

    let mut body = Vec::new();
    while let Some(part) = response.chunk().await.map_err(|_| Trouble::Unreachable)? {
        body.extend_from_slice(&part);
        if body.len() > MAX_ANSWER {
            return Err(Trouble::Unreachable);
        }
    }
    Ok(body)
}

async fn json<T: DeserializeOwned>(request: reqwest::RequestBuilder) -> Found<T> {
    let body = body(request).await?;
    serde_json::from_slice(&body).map_err(|err| {
        tracing::warn!("zeus: the answer of a mod store cannot be read: {err}");
        Trouble::Unreachable
    })
}

/// Names of files and folders come from strangers and end up in a path.
fn safe_name(name: &str) -> Option<String> {
    let fine = |c: char| c.is_alphanumeric() || " ._-+()[]!'".contains(c);
    let valid = !name.is_empty()
        && name.len() <= 180
        && !name.starts_with(['.', ' '])
        && !name.ends_with([' ', '.'])
        && !name.contains("..")
        && name.chars().all(fine);
    valid.then(|| name.to_string())
}

/// Only pictures and pages a browser may open.
fn link(url: &str) -> Option<String> {
    url.starts_with("https://").then(|| url.to_string())
}

fn short(text: &str) -> String {
    let text = text.split_whitespace().collect::<Vec<_>>().join(" ");
    match text.char_indices().nth(280) {
        Some((end, _)) => format!("{}…", &text[..end]),
        None => text,
    }
}

/// Remembers answers as text, because the cache cannot hold structs that leave out fields.
/// Problems are not remembered.
async fn remembered<T: Serialize + DeserializeOwned>(
    state: &State,
    key: String,
    seconds: u64,
    ask: impl Future<Output = Found<T>>,
) -> Found<T> {
    let trouble = std::sync::Mutex::new(None);
    let text = state
        .cache
        .cached(&format!("zeus::olympia::store::{key}"), seconds, || async {
            match ask.await {
                Ok(value) => Ok::<String, anyhow::Error>(serde_json::to_string(&value)?),
                Err(err) => {
                    if let Ok(mut trouble) = trouble.lock() {
                        *trouble = Some(err);
                    }
                    Err(anyhow::anyhow!("the store did not answer"))
                }
            }
        })
        .await;

    match text {
        Ok(text) => serde_json::from_str(&text).map_err(|_| Trouble::Unreachable),
        Err(_) => Err(trouble
            .into_inner()
            .ok()
            .flatten()
            .unwrap_or(Trouble::Unreachable)),
    }
}

pub async fn search(
    state: &State,
    source: Source,
    fit: &Fit,
    text: &str,
    page: usize,
) -> Found<Page> {
    let key = serde_json::to_string(&(source, fit, text, page)).unwrap_or_default();
    remembered(state, format!("search::{key}"), SEARCH_FRESH, async {
        match source {
            Source::Modrinth => modrinth::search(fit, text, page).await,
            Source::Umod => umod::search(text, page).await,
            Source::Thunderstore => thunderstore::search(text, page).await,
            Source::Ficsit => ficsit::search(text, page).await,
            Source::Workshop => workshop::search(fit.app, text, page).await,
            Source::Curseforge => curseforge::search(fit, text, page).await,
        }
    })
    .await
}

/// What to download for a mod.
pub async fn package(source: Source, fit: &Fit, id: &str) -> Found<Package> {
    match source {
        Source::Modrinth => modrinth::package(fit, id).await,
        Source::Umod => umod::package(id).await,
        Source::Thunderstore => thunderstore::package(id).await,
        Source::Ficsit => ficsit::package(fit, id).await,
        // The game downloads these itself.
        Source::Workshop | Source::Curseforge => Err(Trouble::Unknown),
    }
}

/// Names and pictures for mods that are already installed. The ones nobody knows are left out.
pub async fn describe(
    state: &State,
    source: Source,
    fit: &Fit,
    ids: &[String],
) -> Found<Vec<Item>> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let key = serde_json::to_string(&(source, ids)).unwrap_or_default();
    remembered(state, format!("items::{key}"), ITEM_FRESH, async {
        match source {
            Source::Modrinth => modrinth::items(ids).await,
            Source::Umod => umod::items(ids).await,
            Source::Thunderstore => thunderstore::items(ids).await,
            Source::Ficsit => ficsit::items(ids).await,
            Source::Workshop => workshop::items(fit.app, ids).await,
            Source::Curseforge => curseforge::items(fit, ids).await,
        }
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_cannot_leave_their_folder() {
        for good in [
            "LuckPerms-Bukkit-5.5.95.jar",
            "Better Chat [v2].jar",
            "Über.jar",
        ] {
            assert_eq!(safe_name(good).as_deref(), Some(good));
        }
        for bad in [
            "", "../x.jar", "a/b.jar", "a\\b", ".hidden", "a..b", "x\n", "a:b", "x ",
        ] {
            assert_eq!(safe_name(bad), None, "{bad:?}");
        }
    }
}
