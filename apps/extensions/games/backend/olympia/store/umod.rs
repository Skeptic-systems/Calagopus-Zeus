//! Plugins for Rust, which run with Oxide and with Carbon. <https://umod.org>

use super::{CLIENT, Found, Item, Package, Page, Shape, Trouble, json, link, safe_name, short};
use futures_util::{StreamExt, stream};
use serde_json::Value;

const SITE: &str = "https://umod.org/plugins";

fn item(plugin: &Value) -> Option<Item> {
    // Some are only offers for something that costs money elsewhere.
    if plugin["distribution"]
        .as_str()
        .is_some_and(|kind| kind != "download")
    {
        return None;
    }
    Some(Item {
        // The name of the file, which is also how a server calls it.
        id: plugin["name"].as_str()?.into(),
        name: plugin["title"].as_str()?.into(),
        summary: short(plugin["description"].as_str().unwrap_or_default()),
        icon: plugin["icon_url"].as_str().and_then(link),
        author: plugin["author"].as_str().map(String::from),
        downloads: plugin["downloads"].as_u64(),
        page: plugin["url"].as_str().and_then(link),
        version: plugin["latest_release_version"].as_str().map(String::from),
    })
}

pub async fn search(text: &str, page: usize) -> Found<Page> {
    let (sort, direction) = if text.is_empty() {
        ("downloads", "desc")
    } else {
        ("title", "asc")
    };
    let answer: Value = json(CLIENT.get(format!("{SITE}/search.json")).query(&[
        ("query", text),
        ("page", &(page + 1).to_string()),
        ("sort", sort),
        ("sortdir", direction),
        ("categories[]", "rust"),
        ("categories[]", "universal"),
    ]))
    .await?;

    let mut items: Vec<Item> = answer["data"]
        .as_array()
        .ok_or(Trouble::Unreachable)?
        .iter()
        .filter_map(item)
        .collect();
    // The site only sorts by the alphabet.
    let wanted = text.to_lowercase();
    items.sort_by_key(|item| {
        let hit = !wanted.is_empty() && item.name.to_lowercase().contains(&wanted);
        (!hit, std::cmp::Reverse(item.downloads))
    });

    Ok(Page {
        items,
        more: answer["last_page"].as_u64().unwrap_or(1) as usize > page + 1,
    })
}

fn valid(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 80
        && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}

async fn plugin(name: &str) -> Found<Value> {
    if !valid(name) {
        return Err(Trouble::Unknown);
    }
    json(CLIENT.get(format!("{SITE}/{name}.json"))).await
}

pub async fn package(id: &str) -> Found<Package> {
    let plugin = plugin(id).await?;
    let known = item(&plugin).ok_or(Trouble::NoFit)?;
    let url = plugin["download_url"]
        .as_str()
        .filter(|url| url.starts_with("https://umod.org/plugins/") && url.ends_with(".cs"))
        .ok_or(Trouble::NoFit)?;

    Ok(Package {
        url: url.into(),
        shape: Shape::File(safe_name(&format!("{}.cs", known.id)).ok_or(Trouble::NoFit)?),
        id: known.id,
        name: known.name,
        // Plugins name what they need only in their code, and most of it is optional.
        needs: Vec::new(),
    })
}

pub async fn items(ids: &[String]) -> Found<Vec<Item>> {
    let found: Vec<Option<Item>> = stream::iter(ids.iter().take(60).cloned())
        .map(|id| async move { plugin(&id).await.ok().as_ref().and_then(item) })
        .buffered(4)
        .collect()
        .await;

    Ok(found.into_iter().flatten().collect())
}
