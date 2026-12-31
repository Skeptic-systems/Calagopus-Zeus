//! Olympia: knows the games behind the servers. It shows who is playing and turns the
//! configuration files of a game into settings.
//!
//! What it knows about a game is a file in `games/`, never code.

use self::{games::Game, settings::OlympiaSettings};
use shared::{State, models::server::Server};
#[cfg(feature = "games")]
use shared::{extensions::ExtensionPermissionsBuilder, permissions::PermissionGroup};

#[cfg(feature = "games")]
mod egg;
#[cfg(feature = "games")]
mod files;
pub mod format;
pub mod games;
#[cfg(feature = "games")]
mod loader;
#[cfg(feature = "games")]
mod mods;
pub mod query;
#[cfg(feature = "games")]
mod resets;
#[cfg(feature = "games")]
pub mod routes;
pub mod settings;
pub mod status;
#[cfg(feature = "games")]
mod store;

#[cfg(feature = "games")]
pub const PERMISSION_READ: &str = "zeus-olympia.read";
#[cfg(feature = "games")]
pub const PERMISSION_UPDATE: &str = "zeus-olympia.update";

/// On a server everything follows the permissions of the panel for files, startup and console.
#[cfg(feature = "games")]
pub fn register_permissions(builder: ExtensionPermissionsBuilder) -> ExtensionPermissionsBuilder {
    let mut admin = PermissionGroup {
        description: "Permissions that control the game support (Zeus).",
        permissions: Default::default(),
    };
    admin.add_permission("read", "Allows viewing which game belongs to which egg.");
    admin.add_permission("update", "Allows changing which game belongs to which egg.");

    builder.add_admin_permission_group("zeus-olympia", admin)
}

/// The game of a server, no matter whether the game support is switched on.
pub fn recognised(settings: &OlympiaSettings, server: &Server) -> Option<&'static Game> {
    match settings.eggs.get(&server.egg.uuid) {
        Some(id) if id == settings::NO_GAME => None,
        Some(id) if games::by_id(id).is_some() => games::by_id(id),
        _ => games::detect(
            &server.egg.name,
            &server.egg.features,
            server
                .egg
                .config_files
                .iter()
                .map(|file| file.file.as_str()),
        ),
    }
}

/// Whether people play on this server, also for games nobody has described yet.
pub async fn is_game(state: &State, server: &Server) -> Result<bool, anyhow::Error> {
    let settings = settings::saved(state).await?;
    if settings
        .eggs
        .get(&server.egg.uuid)
        .is_some_and(|id| id == settings::NO_GAME)
    {
        return Ok(false);
    }

    Ok(recognised(&settings, server).is_some() || status::is_steam(state, server).await?)
}

/// `None` if the game does not tell.
pub async fn count_players(state: &State, server: &Server) -> Result<Option<u32>, anyhow::Error> {
    let settings = settings::saved(state).await?;

    status::count(state, server, recognised(&settings, server)).await
}
