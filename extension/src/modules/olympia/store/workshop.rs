//! Steam Workshop. Its search wants a key, but the page people use does not. Only the numbers are
//! taken from there, everything else comes from Steam's open interface.

use super::{CLIENT, Found, Item, Page, Trouble, body, json, link, short};
use regex::Regex;
use serde_json::Value;
use std::sync::LazyLock;

/// As text inside a script, with one or more backslashes before the quotes, or as a link.
static NUMBER: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r#"publishedfileid\\*"\s*:\s*\\*"(\d{6,12})|filedetails/\?id=(\d{6,12})"#)
        .expect("a valid expression")
});

/// Every page of the Workshop has this many entries.
const PAGE: usize = 30;

fn numbers(page: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    for entry in NUMBER.captures_iter(page) {
        if let Some(id) = entry.get(1).or(entry.get(2))
            && !found.iter().any(|known| known == id.as_str())
        {
            found.push(id.as_str().into());
        }
    }
    found.truncate(PAGE);
    found
}

pub async fn search(app: u32, text: &str, page: usize) -> Found<Page> {
    let sort = if text.is_empty() {
        "totaluniquesubscribers"
    } else {
        "textsearch"
    };
    let page = body(
        CLIENT
            .get("https://steamcommunity.com/workshop/browse/")
            .query(&[
                ("appid", app.to_string().as_str()),
                ("searchtext", text),
                ("browsesort", sort),
                ("section", "readytouseitems"),
                ("p", &(page + 1).to_string()),
            ]),
    )
    .await?;
    let ids = numbers(&String::from_utf8_lossy(&page));
    let more = ids.len() >= PAGE;

    Ok(Page {
        items: items(app, &ids).await?,
        more,
    })
}

/// Descriptions are written with `[b]` and the like.
fn plain(text: &str) -> String {
    static TAG: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"\[/?[a-zA-Z0-9*]+(?:=[^\]]*)?\]|https?://\S+").expect("a valid expression")
    });
    // Many start with the number that nobody has to type here.
    static NUMBER: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"(?i)^[\s*-]*(?:mod\s*id\s*[:#=-]*\s*)?\d{6,}[\s*-]*")
            .expect("a valid expression")
    });
    let text = TAG.replace_all(text, " ");
    // Steam cuts long texts in the middle of a letter.
    short(NUMBER.replace(&text, "").trim_end_matches('\u{fffd}'))
}

pub async fn items(app: u32, ids: &[String]) -> Found<Vec<Item>> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let ids = &ids[..ids.len().min(100)];
    let mut form = vec![("itemcount".to_string(), ids.len().to_string())];
    form.extend(
        ids.iter()
            .enumerate()
            .map(|(at, id)| (format!("publishedfileids[{at}]"), id.clone())),
    );
    let answer: Value = json(
        CLIENT
            .post("https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/")
            .form(&form),
    )
    .await?;

    Ok(answer["response"]["publishedfiledetails"]
        .as_array()
        .ok_or(Trouble::Unreachable)?
        .iter()
        // Removed ones and those of other games have no name here.
        .filter(|entry| entry["consumer_app_id"].as_u64() == Some(app.into()))
        .filter_map(|entry| {
            let id = entry["publishedfileid"].as_str()?;
            Some(Item {
                id: id.into(),
                name: entry["title"].as_str()?.into(),
                summary: plain(entry["description"].as_str().unwrap_or_default()),
                icon: entry["preview_url"].as_str().and_then(link),
                downloads: entry["lifetime_subscriptions"].as_u64(),
                page: Some(format!(
                    "https://steamcommunity.com/sharedfiles/filedetails/?id={id}"
                )),
                ..Default::default()
            })
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_numbers_in_a_page() {
        let page = r#"<a href="https://steamcommunity.com/sharedfiles/filedetails/?id=731604991">
            {\"publishedfileid\":\"731604991\"},{\\\"publishedfileid\\\":\\\"1999447172\\\"},"publishedfileid":"895711211""#;
        assert_eq!(numbers(page), ["731604991", "1999447172", "895711211"]);
    }

    #[test]
    fn descriptions_lose_their_tags() {
        assert_eq!(
            plain("[b]Mod ID:[/b] 1609138312 This mod is clean\u{fffd}"),
            "This mod is clean"
        );
        assert_eq!(plain("12 new dinos"), "12 new dinos");
        assert_eq!(
            plain("[b]Hi[/b]\r\n[url=https://x.y]there[/url] https://a.b"),
            "Hi there"
        );
    }
}
