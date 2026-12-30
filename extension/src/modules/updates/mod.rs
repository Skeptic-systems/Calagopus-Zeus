//! Updates of Zeus itself. A release on GitHub has all extensions of Zeus in the same version. The
//! panel lists it on its own page, and the button there updates the ones that are installed:
//!
//! - In the "heavy" container the panel builds its extensions itself, so it only gets the new file.
//! - Without a container the installer left a service on the host that does the same.

use shared::{
    State,
    extensions::{ExtensionUpdateInfo, distr::MetadataToml},
};

mod host;
mod release;
pub mod routes;

/// What the names of all extensions of Zeus start with.
const FAMILY: &str = "dev.skeptic.zeus";

/// The name of the package, `dev.skeptic.zeusai` for example.
pub fn own_name() -> String {
    env!("CARGO_PKG_NAME").replace('_', ".")
}

fn archive(package: &str) -> String {
    format!(
        "{}.c7s.zip",
        MetadataToml::convert_package_name_to_identifier(package)
    )
}

pub async fn check(
    state: &State,
    current: &semver::Version,
) -> Result<Option<ExtensionUpdateInfo>, anyhow::Error> {
    Ok(release::newer(
        &release::fetch(&state.client).await?,
        current,
        &[archive(&own_name())],
    )
    .map(|update| ExtensionUpdateInfo {
        version: update.version,
        changes: update.changes.into_iter().map(Into::into).collect(),
    }))
}
