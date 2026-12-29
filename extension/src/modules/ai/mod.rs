//! AI: a chat that manages game servers with the Codex CLI on the host of the panel.
//!
//! The panel decides who may do what and hands every request over to a small service on the host
//! (`host/bridge.py`), which runs Codex and keeps the chats. The files of that service are part of
//! this module, so the panel can also provide them for the installation.

use shared::{extensions::ExtensionPermissionsBuilder, permissions::PermissionGroup};

mod access;
pub mod bridge;
mod context;
pub mod routes;
pub mod settings;

pub const PERMISSION_READ: &str = "zeus-ai.read";
pub const PERMISSION_UPDATE: &str = "zeus-ai.update";
pub const PERMISSION_CHATS: &str = "zeus-ai.chats";
/// Part of the server permissions of a role, because everybody with an admin permission would
/// also get to see the admin area.
pub const PERMISSION_USE: &str = "zeus-ai.use";

pub fn register_permissions(builder: ExtensionPermissionsBuilder) -> ExtensionPermissionsBuilder {
    let mut admin = PermissionGroup {
        description: "Permissions that control the AI assistant (Zeus).",
        permissions: Default::default(),
    };
    admin.add_permission(
        "read",
        "Allows viewing the settings, texts and log of the AI.",
    );
    admin.add_permission(
        "update",
        "Allows changing the AI: settings, account, instructions and Codex updates. The AI has root access to the host.",
    );
    admin.add_permission(
        "chats",
        "Allows reading and writing in the chats of everyone and answering requests. Messages run with root access to the host.",
    );

    let mut role = PermissionGroup {
        description: "Access to the AI assistant (Zeus). Only has an effect as part of a role.",
        permissions: Default::default(),
    };
    role.add_permission(
        "use",
        "Allows using the AI chat for all servers this person can access.",
    );

    builder
        .add_admin_permission_group("zeus-ai", admin)
        .add_server_permission_group("zeus-ai", role)
}
