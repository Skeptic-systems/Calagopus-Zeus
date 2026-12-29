//! Mods for Satisfactory. <https://ficsit.app>

use super::{
    CLIENT, Fit, Found, Item, PAGE, Package, Page, Shape, Trouble, json, link, safe_name, short,
};
use serde_json::{Value, json as object};

const API: &str = "https://api.ficsit.app";
const LIST: &str = "count mods { name mod_reference short_description downloads logo authors { user { username } role } latestVersions { release { version } } }";
const ONE: &str = "query($id: ModReference!) { getModByReference(modReference: $id) { name mod_reference
    latestVersions { release { version dependencies { mod_id optional } targets { targetName link } }
    beta { version dependencies { mod_id optional } targets { targetName link } } } } }";

async fn ask(query: &str, variables: Value) -> Found<Value> {
    let mut answer: Value = json(
        CLIENT
            .post(format!("{API}/v2/query"))
            .json(&object!({ "query": query, "variables": variables })),
    )
    .await?;
    if answer["data"].is_null() {
        tracing::warn!("zeus: ficsit.app refused a question: {}", answer["errors"]);
        return Err(Trouble::Unreachable);
    }
    Ok(answer["data"].take())
}

fn item(found: &Value) -> Option<Item> {
    let id = found["mod_reference"].as_str()?;
    Some(Item {
        id: id.into(),
        name: found["name"].as_str()?.into(),
        summary: short(found["short_description"].as_str().unwrap_or_default()),
        icon: found["logo"].as_str().and_then(link),
        author: found["authors"]
            .as_array()
            .and_then(|all| {
                all.iter()
                    .find(|author| author["role"] == "creator")
                    .or(all.first())
            })
            .and_then(|author| author["user"]["username"].as_str())
            .map(String::from),
        downloads: found["downloads"].as_u64(),
        page: Some(format!("https://ficsit.app/mod/{id}")),
        version: found["latestVersions"]["release"]["version"]
            .as_str()
            .map(String::from),
    })
}

fn items_of(answer: &Value) -> Vec<Item> {
    answer["getMods"]["mods"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(item)
        .collect()
}

pub async fn search(text: &str, page: usize) -> Found<Page> {
    let mut filter = object!({ "limit": PAGE, "offset": page * PAGE, "order": "desc", "order_by": "popularity" });
    if !text.is_empty() {
        filter["search"] = text.into();
        filter["order_by"] = "search".into();
    }
    let answer = ask(
        &format!("query($filter: ModFilter) {{ getMods(filter: $filter) {{ {LIST} }} }}"),
        object!({ "filter": filter }),
    )
    .await?;

    Ok(Page {
        items: items_of(&answer),
        more: answer["getMods"]["count"].as_u64().unwrap_or(0) as usize > (page + 1) * PAGE,
    })
}

pub async fn package(fit: &Fit, id: &str) -> Found<Package> {
    let found = ask(ONE, object!({ "id": id })).await?["getModByReference"].take();
    let id = found["mod_reference"].as_str().ok_or(Trouble::Unknown)?;
    let target = fit.target.as_deref().unwrap_or("LinuxServer");

    let versions = &found["latestVersions"];
    let (version, link) = [&versions["release"], &versions["beta"]]
        .into_iter()
        .find_map(|version| {
            let build = version["targets"]
                .as_array()?
                .iter()
                .find(|build| build["targetName"] == target)?;
            Some((version, build["link"].as_str()?))
        })
        .filter(|(_, link)| link.starts_with("/v1/version/"))
        .ok_or(Trouble::NoFit)?;

    Ok(Package {
        id: id.into(),
        name: found["name"].as_str().unwrap_or(id).into(),
        url: format!("{API}{link}"),
        shape: Shape::Folder(safe_name(id).ok_or(Trouble::NoFit)?),
        needs: version["dependencies"]
            .as_array()
            .into_iter()
            .flatten()
            .filter(|need| need["optional"] != true)
            .filter_map(|need| need["mod_id"].as_str().map(String::from))
            .collect(),
    })
}

pub async fn items(ids: &[String]) -> Found<Vec<Item>> {
    let filter = object!({ "references": ids.iter().take(100).collect::<Vec<_>>(), "limit": 100 });
    let answer = ask(
        &format!("query($filter: ModFilter) {{ getMods(filter: $filter) {{ {LIST} }} }}"),
        object!({ "filter": filter }),
    )
    .await?;

    Ok(items_of(&answer))
}
