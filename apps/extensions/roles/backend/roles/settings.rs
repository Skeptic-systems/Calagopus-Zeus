use serde::{Deserialize, Serialize};
use shared::extensions::settings::{
    ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
    SettingsSerializer,
};

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct RolesSettings {
    /// For new accounts that do not get another role.
    pub default_role: Option<uuid::Uuid>,
}

#[async_trait::async_trait]
impl SettingsSerializeExt for RolesSettings {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        Ok(serializer.write_serde_setting("settings", self)?)
    }
}

pub struct RolesSettingsDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for RolesSettingsDeserializer {
    async fn deserialize_boxed(
        &self,
        deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        Ok(Box::new(
            deserializer
                .read_serde_setting::<Option<RolesSettings>>("settings")
                .ok()
                .flatten()
                .unwrap_or_default(),
        ))
    }
}
