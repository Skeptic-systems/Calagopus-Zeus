//! Hypnos: puts servers to sleep that nobody plays on. First they are stopped, later they are
//! suspended and give back what they do not use.
//!
//! - `rules.rs` decides, without touching anything.
//! - `watch.rs` looks at every server once a minute and does what was decided.
//! - `sleep.rs` suspends a server and wakes it up again.

use shared::{
    extensions::{ExtensionPermissionsBuilder, background_tasks::BackgroundTaskBuilder},
    permissions::PermissionGroup,
};

pub mod routes;
mod rules;
pub mod settings;
mod sleep;
mod watch;

pub const PERMISSION_READ: &str = "zeus-hypnos.read";
pub const PERMISSION_UPDATE: &str = "zeus-hypnos.update";

pub fn register_permissions(builder: ExtensionPermissionsBuilder) -> ExtensionPermissionsBuilder {
    let mut admin = PermissionGroup {
        description: "Permissions that control what happens to servers without players (Zeus).",
        permissions: Default::default(),
    };
    admin.add_permission("read", "Allows viewing how long servers had no players.");
    admin.add_permission(
        "update",
        "Allows changing when servers are stopped and suspended, and waking them up.",
    );

    builder.add_admin_permission_group("zeus-hypnos", admin)
}

pub async fn register_tasks(builder: &BackgroundTaskBuilder) {
    builder.add_task("zeus_hypnos", watch::round).await;
}
