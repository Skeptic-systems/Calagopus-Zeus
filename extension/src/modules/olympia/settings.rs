use compact_str::CompactString;
use garde::Validate;
use serde::{Deserialize, Serialize};
#[cfg(feature = "games")]
use shared::response::ApiResponse;
use shared::{
    State,
    extensions::settings::{
        ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
        SettingsSerializer,
    },
};
use std::collections::BTreeMap;

use super::games;

/// The choice of an admin that an egg is no game at all.
pub const NO_GAME: &str = "none";

#[derive(Validate, Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct OlympiaSettings {
    #[garde(skip)]
    pub enabled: bool,
    /// Eggs whose game was picked by hand. All others are recognised by their name.
    #[garde(length(max = 5000), custom(validate_games))]
    pub eggs: BTreeMap<uuid::Uuid, CompactString>,
    /// Servers get as many slots for backups as their default schedules need.
    #[garde(skip)]
    pub raise_backup_limit: bool,
    /// The key for the mods of CurseForge. Stored on its own and encrypted, never part of an answer.
    #[garde(skip)]
    #[serde(skip)]
    pub curseforge_key: CompactString,
}

impl Default for OlympiaSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            eggs: BTreeMap::new(),
            raise_backup_limit: true,
            curseforge_key: CompactString::default(),
        }
    }
}

fn validate_games(eggs: &BTreeMap<uuid::Uuid, CompactString>, _context: &()) -> garde::Result {
    let known = |id: &CompactString| id == NO_GAME || games::by_id(id).is_some();
    if eggs.values().all(known) {
        return Ok(());
    }

    Err(garde::Error::new("this game does not exist"))
}

#[cfg(feature = "games")]
pub async fn current(state: &State) -> Result<OlympiaSettings, ApiResponse> {
    Ok(saved(state).await?)
}

#[cfg(feature = "games")]
pub async fn saved(state: &State) -> Result<OlympiaSettings, anyhow::Error> {
    Ok(state
        .settings
        .get()
        .await?
        .find_extension_settings::<crate::settings::ZeusSettings>()?
        .olympia
        .clone())
}

/// They belong to the extension for games. What was picked there by hand also counts here, and still
/// does after that extension was removed.
#[cfg(not(feature = "games"))]
pub async fn saved(state: &State) -> Result<OlympiaSettings, anyhow::Error> {
    let settings: Option<String> = sqlx::query_scalar(
        "SELECT value FROM settings WHERE key = 'zeus.skeptic.games::olympia::settings'",
    )
    .fetch_optional(state.database.read())
    .await?;

    Ok(match settings {
        Some(settings) => serde_json::from_str(&settings)?,
        None => OlympiaSettings::default(),
    })
}

#[async_trait::async_trait]
impl SettingsSerializeExt for OlympiaSettings {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        serializer
            .write_serde_setting("settings", self)?
            .write_raw_encrypted_setting("curseforge_key", self.curseforge_key.as_str())
            .await
    }
}

pub struct OlympiaSettingsDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for OlympiaSettingsDeserializer {
    async fn deserialize_boxed(
        &self,
        deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        let mut settings =
            match deserializer.read_serde_setting::<Option<OlympiaSettings>>("settings") {
                Ok(settings) => settings.unwrap_or_default(),
                Err(err) => {
                    tracing::warn!("zeus: the settings of the games cannot be read: {err:?}");
                    OlympiaSettings::default()
                }
            };

        if deserializer.read_raw_setting("curseforge_key").is_some() {
            match deserializer
                .read_raw_encrypted_setting("curseforge_key")
                .await
            {
                Ok(key) => settings.curseforge_key = key.unwrap_or_default(),
                Err(err) => tracing::warn!("zeus: the key for CurseForge cannot be read: {err:?}"),
            }
        }

        Ok(Box::new(settings))
    }
}
