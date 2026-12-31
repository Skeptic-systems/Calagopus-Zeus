//! Mods for ARK: Survival Ascended. CurseForge wants a free key, which an admin enters.
//! <https://docs.curseforge.com>

use super::{CLIENT, Fit, Found, Item, PAGE, Page, Trouble, json, link, short};
use serde_json::Value;

const API: &str = "https://api.curseforge.com/v1";
/// Nothing after the first ten thousand is ever returned.
const DEEPEST: usize = 10_000;

fn item(found: &Value) -> Option<Item> {
    Some(Item {
        id: found["id"].as_u64()?.to_string(),
        name: found["name"].as_str()?.into(),
        summary: short(found["summary"].as_str().unwrap_or_default()),
        icon: found["logo"]["thumbnailUrl"].as_str().and_then(link),
        author: found["authors"][0]["name"].as_str().map(String::from),
        downloads: found["downloadCount"].as_f64().map(|count| count as u64),
        page: found["links"]["websiteUrl"].as_str().and_then(link),
        version: None,
    })
}

fn key(fit: &Fit) -> Found<&str> {
    fit.key
        .as_deref()
        .filter(|key| !key.is_empty())
        .ok_or(Trouble::NoKey)
}

pub async fn search(fit: &Fit, text: &str, page: usize) -> Found<Page> {
    let key = key(fit)?;
    let index = page * PAGE;
    if index + PAGE > DEEPEST {
        return Ok(Page::default());
    }
    let answer: Value = json(
        CLIENT
            .get(format!("{API}/mods/search"))
            .header("x-api-key", key)
            .query(&[
                ("gameId", fit.app.to_string().as_str()),
                ("searchFilter", text),
                // Popularity
                ("sortField", "2"),
                ("sortOrder", "desc"),
                ("index", &index.to_string()),
                ("pageSize", &PAGE.to_string()),
            ]),
    )
    .await?;

    Ok(Page {
        items: answer["data"]
            .as_array()
            .ok_or(Trouble::Unreachable)?
            .iter()
            .filter_map(item)
            .collect(),
        more: answer["pagination"]["totalCount"].as_u64().unwrap_or(0) as usize > index + PAGE,
    })
}

pub async fn items(fit: &Fit, ids: &[String]) -> Found<Vec<Item>> {
    let key = key(fit)?;
    let ids: Vec<u64> = ids.iter().filter_map(|id| id.parse().ok()).collect();
    let answer: Value = json(
        CLIENT
            .post(format!("{API}/mods"))
            .header("x-api-key", key)
            .json(&serde_json::json!({ "modIds": ids })),
    )
    .await?;

    Ok(answer["data"]
        .as_array()
        .ok_or(Trouble::Unreachable)?
        .iter()
        .filter(|found| found["gameId"].as_u64() == Some(fit.app.into()))
        .filter_map(item)
        .collect())
}
