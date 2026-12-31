use super::context::clean;
use compact_str::CompactString;
use garde::Validate;
use serde::{Deserialize, Serialize};
use shared::extensions::settings::{
    ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
    SettingsSerializer,
};
use std::collections::{BTreeMap, BTreeSet};
use utoipa::ToSchema;

#[derive(ToSchema, Serialize, Deserialize, Clone, Copy, Debug, Default, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    /// Full access to the host, nobody is asked.
    #[default]
    Yolo,
    /// Only the tools of the panel, and an admin allows bigger changes.
    Permission,
}

/// Kinds of actions an admin can have to allow. The names are used by `host/panel_mcp.py`.
pub const ACTIONS: [&str; 8] = [
    "power",
    "console",
    "files",
    "delete",
    "startup",
    "backups",
    "reinstall",
    "other",
];

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct AiSettings {
    #[garde(skip)]
    pub enabled: bool,
    #[garde(skip)]
    pub mode: Mode,
    /// Roles that differ from `mode`.
    #[garde(length(max = 500))]
    #[schema(value_type = BTreeMap<uuid::Uuid, Mode>)]
    pub role_modes: BTreeMap<uuid::Uuid, Mode>,
    #[garde(custom(validate_actions))]
    #[schema(value_type = Vec<String>)]
    pub approvals: BTreeSet<CompactString>,

    /// Empty models and efforts leave the choice to Codex.
    #[garde(custom(validate_model))]
    pub admin_model: CompactString,
    #[garde(custom(validate_effort))]
    pub admin_effort: CompactString,
    #[garde(custom(validate_model))]
    pub user_model: CompactString,
    #[garde(custom(validate_effort))]
    pub user_effort: CompactString,
    #[garde(skip)]
    pub web_search: bool,
    #[garde(skip)]
    pub images: bool,

    #[garde(range(min = 1, max = 20))]
    pub max_parallel: u32,
    #[garde(range(min = 1, max = 10))]
    pub max_per_user: u32,
    /// Messages per user and day, 0 is no limit.
    #[garde(range(max = 10_000))]
    pub daily_limit: u32,
    #[garde(range(min = 1, max = 240))]
    pub run_minutes: u32,
    /// Chats without a new message for this long are deleted, 0 keeps them.
    #[garde(range(max = 3650))]
    pub retention_days: u32,
    /// Servers the AI does not touch in the chats of users.
    #[garde(length(max = 5000))]
    #[schema(value_type = Vec<uuid::Uuid>)]
    pub blocked_servers: BTreeSet<uuid::Uuid>,
    /// Where the host reaches the panel. Empty uses what the installation was told.
    #[garde(custom(validate_url))]
    pub panel_url: CompactString,
}

impl Default for AiSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            mode: Mode::Yolo,
            role_modes: BTreeMap::new(),
            approvals: ["delete", "startup", "backups", "reinstall", "other"]
                .map(Into::into)
                .into(),
            admin_model: CompactString::default(),
            admin_effort: CompactString::default(),
            user_model: CompactString::default(),
            user_effort: CompactString::default(),
            web_search: true,
            images: true,
            max_parallel: 2,
            max_per_user: 1,
            daily_limit: 0,
            run_minutes: 45,
            retention_days: 0,
            blocked_servers: BTreeSet::new(),
            panel_url: CompactString::default(),
        }
    }
}

impl AiSettings {
    pub fn mode_for(&self, role: Option<uuid::Uuid>) -> Mode {
        role.and_then(|role| self.role_modes.get(&role).copied())
            .unwrap_or(self.mode)
    }
}

fn validate_model(value: &str, _context: &()) -> garde::Result {
    let allowed = |c: char| c.is_ascii_alphanumeric() || "._:/-".contains(c);
    // It becomes an argument of a program, where a leading dash would be an option.
    let starts_well = value
        .chars()
        .next()
        .is_none_or(|c| c.is_ascii_alphanumeric());

    if value.len() > 80 || !starts_well || !value.chars().all(allowed) {
        return Err(garde::Error::new("is not the name of a model"));
    }

    Ok(())
}

fn validate_effort(value: &str, _context: &()) -> garde::Result {
    if value.len() > 20 || !value.chars().all(|c| c.is_ascii_lowercase()) {
        return Err(garde::Error::new("is not a reasoning effort"));
    }

    Ok(())
}

fn validate_actions(value: &BTreeSet<CompactString>, _context: &()) -> garde::Result {
    match value
        .iter()
        .find(|action| !ACTIONS.contains(&action.as_str()))
    {
        Some(action) => Err(garde::Error::new(format!(
            "unknown action '{}'",
            clean(action)
        ))),
        None => Ok(()),
    }
}

fn validate_url(value: &str, _context: &()) -> garde::Result {
    let is_url = ["http://", "https://"].iter().any(|scheme| {
        value
            .strip_prefix(scheme)
            .is_some_and(|rest| !rest.is_empty())
    }) && value
        .chars()
        .all(|c| c.is_ascii_graphic() && !matches!(c, '"' | '\'' | '\\'));

    if !value.is_empty() && (value.len() > 255 || !is_url) {
        return Err(garde::Error::new("must start with http:// or https://"));
    }

    Ok(())
}

#[async_trait::async_trait]
impl SettingsSerializeExt for AiSettings {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        Ok(serializer.write_serde_setting("settings", self)?)
    }
}

pub struct AiSettingsDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for AiSettingsDeserializer {
    async fn deserialize_boxed(
        &self,
        deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        let settings = match deserializer.read_serde_setting::<Option<AiSettings>>("settings") {
            Ok(settings) => settings.unwrap_or_default(),
            Err(err) => {
                // Without readable settings nobody can know what was allowed, so the AI stays off.
                tracing::warn!("zeus: the ai is off, its settings cannot be read: {err:?}");
                AiSettings {
                    enabled: false,
                    mode: Mode::Permission,
                    ..Default::default()
                }
            }
        };

        Ok(Box::new(settings))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn with(change: impl FnOnce(&mut AiSettings)) -> bool {
        let mut settings = AiSettings::default();
        change(&mut settings);
        settings.validate().is_ok()
    }

    #[test]
    fn defaults_are_valid() {
        assert!(with(|_| {}));
    }

    #[test]
    fn rejects_values_that_could_become_options_of_a_program() {
        assert!(with(|s| s.user_model = "gpt-6.2-sol".into()));
        assert!(!with(|s| s.user_model = "--dangerous".into()));
        assert!(!with(|s| s.user_model = "a b".into()));
        assert!(!with(|s| s.admin_effort = "high\"".into()));
        assert!(!with(|s| s.approvals = BTreeSet::from(["root".into()])));
    }

    #[test]
    fn checks_the_address_of_the_panel() {
        assert!(with(|s| s.panel_url = "http://127.0.0.1:8000".into()));
        assert!(!with(|s| s.panel_url = "http://".into()));
        assert!(!with(|s| s.panel_url = "file:///etc/passwd".into()));
        assert!(!with(|s| s.panel_url = "http://a b".into()));
    }

    #[test]
    fn a_role_can_have_a_mode_of_its_own() {
        let role = uuid::Uuid::from_u128(1);
        let settings = AiSettings {
            role_modes: BTreeMap::from([(role, Mode::Permission)]),
            ..Default::default()
        };
        assert_eq!(settings.mode_for(Some(role)), Mode::Permission);
        assert_eq!(
            settings.mode_for(Some(uuid::Uuid::from_u128(2))),
            Mode::Yolo
        );
        assert_eq!(settings.mode_for(None), Mode::Yolo);
    }

    #[test]
    fn older_data_keeps_defaults_for_new_fields() {
        let settings: AiSettings = serde_json::from_str(r#"{"mode":"permission"}"#).unwrap();
        assert_eq!(settings.mode, Mode::Permission);
        assert_eq!(settings.run_minutes, 45);
    }
}
