//! Appearance: the look every visitor gets by default, which parts of it users may change,
//! and which scene belongs to which egg.

use crate::settings::ZeusSettings;
use shared::{
    extensions::{ExtensionPermissionsBuilder, index_html::IndexHtmlBuilder},
    permissions::PermissionGroup,
};

pub mod routes;
pub mod settings;

pub const PERMISSION_READ: &str = "zeus-appearance.read";
pub const PERMISSION_UPDATE: &str = "zeus-appearance.update";

pub fn register_permissions(builder: ExtensionPermissionsBuilder) -> ExtensionPermissionsBuilder {
    let mut group = PermissionGroup {
        description: "Permissions that control the look of the panel (Zeus).",
        permissions: Default::default(),
    };
    group.add_permission("read", "Allows viewing the appearance settings.");
    group.add_permission(
        "update",
        "Allows changing the look of the panel for everyone, including custom CSS.",
    );

    builder.add_admin_permission_group("zeus-appearance", group)
}

/// The look is part of index.html, so the page has the right colours before the first request.
pub fn register_index_html(builder: &IndexHtmlBuilder) {
    builder.add_variable("appearance", |settings| {
        let zeus = settings.find_extension_settings::<ZeusSettings>()?;

        Ok(serde_json::to_value(zeus.appearance.public())?)
    });
}
