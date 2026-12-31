//! Plugins and mods for Minecraft. <https://docs.modrinth.com>

use super::{
    CLIENT, Fit, Found, Item, PAGE, Package, Page, Shape, Trouble, json, link, safe_name, short,
};
use serde::Deserialize;
use serde_json::Value;
use std::collections::HashMap;

const API: &str = "https://api.modrinth.com/v2";

fn item(project: &Value, id: &str) -> Option<Item> {
    let slug = project["slug"].as_str()?;
    let kind = project["project_type"].as_str().unwrap_or("mod");
    Some(Item {
        id: project[id].as_str()?.into(),
        name: project["title"].as_str()?.into(),
        summary: short(project["description"].as_str().unwrap_or_default()),
        icon: project["icon_url"].as_str().and_then(link),
        author: project["author"].as_str().map(String::from),
        downloads: project["downloads"].as_u64(),
        page: Some(format!("https://modrinth.com/{kind}/{slug}")),
        version: None,
    })
}

pub async fn search(fit: &Fit, text: &str, page: usize) -> Found<Page> {
    let mut facets = vec![
        fit.loaders
            .iter()
            .map(|loader| format!("categories:{loader}"))
            .collect::<Vec<_>>(),
        // What only changes the game of a player is of no use on a server.
        vec![
            "server_side:required".into(),
            "server_side:optional".into(),
            "server_side:unknown".into(),
        ],
    ];
    if let Some(version) = &fit.version {
        facets.push(vec![format!("versions:{version}")]);
    }
    let answer: Value = json(CLIENT.get(format!("{API}/search")).query(&[
        ("query", text),
        (
            "facets",
            &serde_json::to_string(&facets).unwrap_or_default(),
        ),
        (
            "index",
            if text.is_empty() {
                "downloads"
            } else {
                "relevance"
            },
        ),
        ("limit", &PAGE.to_string()),
        ("offset", &(page * PAGE).to_string()),
    ]))
    .await?;

    let hits = answer["hits"].as_array().ok_or(Trouble::Unreachable)?;
    Ok(Page {
        items: hits
            .iter()
            .filter_map(|hit| item(hit, "project_id"))
            .collect(),
        more: answer["total_hits"].as_u64().unwrap_or(0) as usize > (page + 1) * PAGE,
    })
}

#[derive(Deserialize, Clone)]
struct File {
    url: String,
    filename: String,
    #[serde(default)]
    primary: bool,
}

#[derive(Deserialize, Clone)]
struct Dependency {
    project_id: Option<String>,
    dependency_type: String,
}

#[derive(Deserialize, Clone)]
struct Version {
    id: String,
    project_id: String,
    version_number: String,
    #[serde(default)]
    version_type: String,
    files: Vec<File>,
    #[serde(default)]
    dependencies: Vec<Dependency>,
}

fn valid(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_!@$().+".contains(&b))
}

pub async fn package(fit: &Fit, id: &str) -> Found<Package> {
    if !valid(id) {
        return Err(Trouble::Unknown);
    }
    let mut query = vec![(
        "loaders",
        serde_json::to_string(&fit.loaders).unwrap_or_default(),
    )];
    if let Some(version) = &fit.version {
        query.push((
            "game_versions",
            serde_json::to_string(&[version]).unwrap_or_default(),
        ));
    }
    let versions: Vec<Version> = json(
        CLIENT
            .get(format!("{API}/project/{id}/version"))
            .query(&query),
    )
    .await?;

    // The newest finished one, or the newest at all if there is none.
    let version = versions
        .iter()
        .find(|version| version.version_type == "release")
        .or(versions.first())
        .ok_or(Trouble::NoFit)?;
    let file = version
        .files
        .iter()
        .find(|file| file.primary)
        .or(version.files.first())
        .filter(|file| {
            file.url.starts_with("https://cdn.modrinth.com/") && file.filename.ends_with(".jar")
        })
        .ok_or(Trouble::NoFit)?;

    Ok(Package {
        id: version.project_id.clone(),
        name: file.filename.clone(),
        url: file.url.clone(),
        shape: Shape::File(safe_name(&file.filename).ok_or(Trouble::NoFit)?),
        needs: version
            .dependencies
            .iter()
            .filter(|dependency| dependency.dependency_type == "required")
            .filter_map(|dependency| dependency.project_id.clone())
            .collect(),
    })
}

pub async fn items(ids: &[String]) -> Found<Vec<Item>> {
    let ids = serde_json::to_string(ids).unwrap_or_default();
    let projects: Vec<Value> =
        json(CLIENT.get(format!("{API}/projects")).query(&[("ids", ids)])).await?;

    Ok(projects
        .iter()
        .filter_map(|project| item(project, "id"))
        .collect())
}

/// Which project a file is from.
pub struct Known {
    pub project: String,
    pub version: String,
    /// The version it could be replaced with.
    pub newer: Option<String>,
}

/// Modrinth knows its files by their SHA-1, so even renamed ones are recognised.
pub async fn by_hash(fit: &Fit, hashes: &[String]) -> Found<HashMap<String, Known>> {
    if hashes.is_empty() {
        return Ok(HashMap::new());
    }
    let mut question = serde_json::json!({ "hashes": hashes, "algorithm": "sha1" });
    let known = json::<HashMap<String, Version>>(
        CLIENT.post(format!("{API}/version_files")).json(&question),
    )
    .await?;
    question["loaders"] = serde_json::json!(fit.loaders);
    if let Some(version) = &fit.version {
        question["game_versions"] = serde_json::json!([version]);
    }
    let newest = json::<HashMap<String, Version>>(
        CLIENT
            .post(format!("{API}/version_files/update"))
            .json(&question),
    )
    .await
    .unwrap_or_default();

    Ok(known
        .into_iter()
        .map(|(hash, version)| {
            let newer = newest
                .get(&hash)
                .filter(|newest| {
                    let step_back =
                        newest.version_type != "release" && version.version_type == "release";
                    newest.id != version.id && !step_back
                })
                .map(|newest| newest.version_number.clone());
            let known = Known {
                project: version.project_id,
                version: version.version_number,
                newer,
            };
            (hash, known)
        })
        .collect())
}
