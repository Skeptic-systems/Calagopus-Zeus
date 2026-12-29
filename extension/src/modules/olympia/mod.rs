//! Olympia: knows the games behind the servers. It shows who is playing and turns the
//! configuration files of a game into settings.
//!
//! What it knows about a game is a file in `games/`, never code.

use shared::{extensions::ExtensionPermissionsBuilder, permissions::PermissionGroup};

mod egg;
mod files;
pub mod format;
pub mod games;
mod loader;
mod mods;
pub mod query;
mod resets;
pub mod routes;
pub mod settings;
mod status;
mod store;

pub const PERMISSION_READ: &str = "zeus-olympia.read";
pub const PERMISSION_UPDATE: &str = "zeus-olympia.update";

/// On a server everything follows the permissions of the panel for files, startup and console.
pub fn register_permissions(builder: ExtensionPermissionsBuilder) -> ExtensionPermissionsBuilder {
    let mut admin = PermissionGroup {
        description: "Permissions that control the game support (Zeus).",
        permissions: Default::default(),
    };
    admin.add_permission("read", "Allows viewing which game belongs to which egg.");
    admin.add_permission("update", "Allows changing which game belongs to which egg.");

    builder.add_admin_permission_group("zeus-olympia", admin)
}
