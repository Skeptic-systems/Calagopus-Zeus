//! The releases on GitHub.

use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::time::Duration;

const RELEASES: &str = "https://api.github.com/repos/Skeptic-systems/Calagopus-Zeus/releases";
const MAX_ARCHIVE: usize = 64 * 1024 * 1024;

#[derive(Deserialize, Clone)]
pub struct Release {
    tag_name: String,
    body: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    assets: Vec<Asset>,
}

#[derive(Deserialize, Clone)]
pub struct Asset {
    name: String,
    browser_download_url: String,
    /// `sha256:<hex>`
    digest: Option<String>,
}

pub struct Update {
    pub version: semver::Version,
    /// Of every release since the current version.
    pub changes: Vec<String>,
    pub assets: Vec<Asset>,
}

pub async fn fetch(client: &reqwest::Client) -> Result<Vec<Release>, anyhow::Error> {
    // For a mirror, or to try an update before it is released.
    let address = std::env::var("ZEUS_RELEASES_URL").unwrap_or_else(|_| RELEASES.into());
    let response = client
        .get(address)
        .timeout(Duration::from_secs(20))
        .send()
        .await?;
    // Nothing has been released yet.
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(Vec::new());
    }

    Ok(response.error_for_status()?.json().await?)
}

/// The newest release that has at least one of these archives.
pub fn newer(
    releases: &[Release],
    current: &semver::Version,
    archives: &[String],
) -> Option<Update> {
    let mut found: Vec<_> = releases
        .iter()
        .filter(|release| !release.draft && !release.prerelease)
        .filter_map(|release| {
            let version = semver::Version::parse(release.tag_name.trim_start_matches('v')).ok()?;
            let assets: Vec<_> = release
                .assets
                .iter()
                .filter(|asset| archives.contains(&asset.name))
                .cloned()
                .collect();
            (version > *current && !assets.is_empty()).then_some((version, release, assets))
        })
        .collect();
    found.sort_by(|a, b| b.0.cmp(&a.0));

    let changes = found
        .iter()
        .flat_map(|(_, release, _)| release.body.as_deref().unwrap_or_default().lines())
        .filter_map(|line| line.strip_prefix("- "))
        .map(|line| line.trim().to_string())
        .collect();
    let (version, _, assets) = found.into_iter().next()?;

    Some(Update {
        version,
        changes,
        assets,
    })
}

#[cfg_attr(not(unix), allow(dead_code))]
pub async fn download(client: &reqwest::Client, asset: &Asset) -> Result<Vec<u8>, anyhow::Error> {
    let mut response = client
        .get(&asset.browser_download_url)
        .timeout(Duration::from_secs(120))
        .send()
        .await?
        .error_for_status()?;

    let mut data = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        anyhow::ensure!(
            data.len() + chunk.len() <= MAX_ARCHIVE,
            "the file is too big"
        );
        data.extend_from_slice(&chunk);
    }

    let digest = asset.digest.as_deref();
    if let Some(expected) = digest.and_then(|digest| digest.strip_prefix("sha256:")) {
        let actual: String = Sha256::digest(&data)
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        anyhow::ensure!(actual == expected, "the file is damaged");
    }

    Ok(data)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn archives() -> [String; 2] {
        ["ai.zip".into(), "games.zip".into()]
    }

    fn releases() -> Vec<Release> {
        let file = |name| json!({ "name": name, "browser_download_url": "https://example.com/z" });
        let files = json!([file("ai.zip"), file("games.zip"), file("SHA256SUMS")]);
        let old = json!([file("zeus.zip")]);
        serde_json::from_value(json!([
            { "tag_name": "v0.2.0", "body": "## What\n- two\r\n- three", "assets": files },
            { "tag_name": "v0.10.0", "body": "- ten", "assets": files },
            { "tag_name": "v0.11.0", "body": "- no file", "assets": [] },
            { "tag_name": "v1.0.0", "prerelease": true, "body": null, "assets": files },
            { "tag_name": "v0.12.0", "body": "- another file", "assets": old },
            { "tag_name": "other", "assets": files },
        ]))
        .unwrap()
    }

    #[test]
    fn the_newest_release_brings_all_changes() {
        let update = newer(&releases(), &semver::Version::new(0, 1, 0), &archives()).unwrap();
        assert_eq!(update.version, semver::Version::new(0, 10, 0));
        assert_eq!(update.changes, ["ten", "two", "three"]);

        let update = newer(&releases(), &semver::Version::new(0, 2, 0), &archives()).unwrap();
        assert_eq!(update.changes, ["ten"]);
        assert_eq!(update.assets.len(), 2);

        let update = newer(
            &releases(),
            &semver::Version::new(0, 2, 0),
            &archives()[..1],
        );
        assert_eq!(update.unwrap().assets[0].name, "ai.zip");
    }

    #[test]
    fn nothing_newer() {
        assert!(newer(&releases(), &semver::Version::new(0, 10, 0), &archives()).is_none());
        assert!(newer(&[], &semver::Version::new(0, 1, 0), &archives()).is_none());
    }
}
