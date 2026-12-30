//! All settings of Zeus. Each module owns one nested block, so that modules cannot get into
//! each other's way in the database.

use crate::modules::{
    ai::settings::{AiSettings, AiSettingsDeserializer},
    appearance::settings::{AppearanceSettings, AppearanceSettingsDeserializer},
    hypnos::settings::{HypnosSettings, HypnosSettingsDeserializer},
    olympia::settings::{OlympiaSettings, OlympiaSettingsDeserializer},
};
use shared::extensions::settings::{
    ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
    SettingsSerializer,
};

#[derive(Default)]
pub struct ZeusSettings {
    pub ai: AiSettings,
    pub appearance: AppearanceSettings,
    pub hypnos: HypnosSettings,
    pub olympia: OlympiaSettings,
}

#[async_trait::async_trait]
impl SettingsSerializeExt for ZeusSettings {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        serializer
            .nest("ai", &self.ai)
            .await?
            .nest("appearance", &self.appearance)
            .await?
            .nest("hypnos", &self.hypnos)
            .await?
            .nest("olympia", &self.olympia)
            .await
    }
}

pub struct ZeusSettingsDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for ZeusSettingsDeserializer {
    async fn deserialize_boxed(
        &self,
        mut deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        Ok(Box::new(ZeusSettings {
            ai: deserializer.nest("ai", &AiSettingsDeserializer).await?,
            appearance: deserializer
                .nest("appearance", &AppearanceSettingsDeserializer)
                .await?,
            hypnos: deserializer
                .nest("hypnos", &HypnosSettingsDeserializer)
                .await?,
            olympia: deserializer
                .nest("olympia", &OlympiaSettingsDeserializer)
                .await?,
        }))
    }
}
