//! Mods for Valheim. <https://thunderstore.io/c/valheim>

use super::{
    CLIENT, Found, Item, PAGE, Package, Page, Shape, Trouble, json, link, safe_name, short,
};
use futures_util::{StreamExt, stream};
use serde_json::Value;

const SITE: &str = "https://thunderstore.io";
const COMMUNITY: &str = "valheim";

/// The loader itself, which belongs to the egg, and programs for players.
fn is_foreign(name: &str) -> bool {
    name.starts_with("BepInExPack")
        || matches!(name, "r2modman" | "GaleModManager" | "ThunderstoreCLI")
}

pub async fn search(text: &str, page: usize) -> Found<Page> {
    let ordering = if text.is_empty() {
        "most-downloaded"
    } else {
        "top-rated"
    };
    let answer: Value = json(
        CLIENT
            .get(format!("{SITE}/api/cyberstorm/listing/{COMMUNITY}/"))
            .query(&[
                ("q", text),
                ("ordering", ordering),
                ("page", &(page + 1).to_string()),
            ]),
    )
    .await?;

    let items = answer["results"]
        .as_array()
        .ok_or(Trouble::Unreachable)?
        .iter()
        .filter_map(|mods| {
            let (owner, name) = (mods["namespace"].as_str()?, mods["name"].as_str()?);
            // A pack is a list of other mods for the program of a player.
            let pack = mods["categories"]
                .as_array()
                .is_some_and(|all| all.iter().any(|category| category["slug"] == "modpacks"));
            (!pack && !is_foreign(name)).then(|| Item {
                id: format!("{owner}-{name}"),
                name: name.replace('_', " "),
                summary: short(mods["description"].as_str().unwrap_or_default()),
                icon: mods["icon_url"].as_str().and_then(link),
                author: Some(owner.into()),
                downloads: mods["download_count"].as_u64(),
                page: Some(format!("{SITE}/c/{COMMUNITY}/p/{owner}/{name}/")),
                version: None,
            })
        });

    Ok(Page {
        items: items.collect(),
        more: answer["count"].as_u64().unwrap_or(0) as usize > (page + 1) * PAGE,
    })
}

/// `ValheimModding-Jotunn`, also with a version behind it. Owners have no hyphen.
fn parts(id: &str) -> Option<(&str, &str)> {
    let mut parts = id.split('-');
    let (owner, name) = (parts.next()?, parts.next()?);
    let valid = |part: &str| {
        !part.is_empty()
            && part.len() <= 128
            && part.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
    };
    (valid(owner) && valid(name)).then_some((owner, name))
}

async fn details(id: &str) -> Found<Value> {
    let (owner, name) = parts(id).ok_or(Trouble::Unknown)?;
    json(CLIENT.get(format!("{SITE}/api/experimental/package/{owner}/{name}/"))).await
}

pub async fn package(id: &str) -> Found<Package> {
    let (owner, name) = parts(id).ok_or(Trouble::Unknown)?;
    if is_foreign(name) {
        return Err(Trouble::NoFit);
    }
    let details = details(id).await?;
    let latest = &details["latest"];
    let url = latest["download_url"]
        .as_str()
        .filter(|url| url.starts_with("https://thunderstore.io/package/download/"))
        .ok_or(Trouble::NoFit)?;

    Ok(Package {
        id: format!("{owner}-{name}"),
        name: name.replace('_', " "),
        url: url.into(),
        shape: Shape::Folder(safe_name(&format!("{owner}-{name}")).ok_or(Trouble::NoFit)?),
        needs: latest["dependencies"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|need| parts(need.as_str()?))
            .filter(|(_, name)| !is_foreign(name))
            .map(|(owner, name)| format!("{owner}-{name}"))
            .collect(),
    })
}

pub async fn items(ids: &[String]) -> Found<Vec<Item>> {
    let found: Vec<Option<Item>> = stream::iter(ids.iter().take(80).cloned())
        .map(|id| async move {
            let details = details(&id).await.ok()?;
            let latest = &details["latest"];
            let (owner, name) = parts(&id)?;
            Some(Item {
                id: format!("{owner}-{name}"),
                name: name.replace('_', " "),
                summary: short(latest["description"].as_str().unwrap_or_default()),
                icon: latest["icon"].as_str().and_then(link),
                author: Some(owner.into()),
                downloads: None,
                page: Some(format!("{SITE}/c/{COMMUNITY}/p/{owner}/{name}/")),
                version: latest["version_number"].as_str().map(String::from),
            })
        })
        .buffered(6)
        .collect()
        .await;

    Ok(found.into_iter().flatten().collect())
}

#[cfg(test)]
mod tests {
    use super::parts;

    #[test]
    fn reads_the_names_of_packages() {
        assert_eq!(
            parts("ValheimModding-Jotunn-2.30.3"),
            Some(("ValheimModding", "Jotunn"))
        );
        assert_eq!(parts("A-B_c"), Some(("A", "B_c")));
        for bad in ["", "A", "A-", "A-../x", "a/b-c"] {
            assert_eq!(parts(bad), None, "{bad}");
        }
    }
}
