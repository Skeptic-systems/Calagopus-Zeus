//! Updates of Zeus itself. A release on GitHub is an update, the panel lists it on its own page
//! and the button there installs it:
//!
//! - In the "heavy" container the panel builds its extensions itself, so it only gets the new file.
//! - Without a container the installer left a service on the host that does the same.

use shared::{State, extensions::ExtensionUpdateInfo};

mod host;
mod release;
pub mod routes;

pub async fn check(
    state: &State,
    current: &semver::Version,
) -> Result<Option<ExtensionUpdateInfo>, anyhow::Error> {
    Ok(
        release::newer(&release::fetch(&state.client).await?, current).map(|update| {
            ExtensionUpdateInfo {
                version: update.version,
                changes: update.changes.into_iter().map(Into::into).collect(),
            }
        }),
    )
}
