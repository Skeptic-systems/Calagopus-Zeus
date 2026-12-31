//! The settings of this extension. Each module owns one nested block, so that modules cannot get
//! into each other's way in the database.

#[cfg(feature = "ai")]
use crate::modules::ai::settings::{AiSettings, AiSettingsDeserializer};
#[cfg(feature = "theme")]
use crate::modules::appearance::settings::{AppearanceSettings, AppearanceSettingsDeserializer};
#[cfg(feature = "sleep")]
use crate::modules::hypnos::settings::{HypnosSettings, HypnosSettingsDeserializer};
#[cfg(feature = "games")]
use crate::modules::olympia::settings::{OlympiaSettings, OlympiaSettingsDeserializer};
#[cfg(feature = "roles")]
use crate::modules::roles::settings::{RolesSettings, RolesSettingsDeserializer};
use shared::extensions::settings::{
    ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
    SettingsSerializer,
};

#[derive(Default)]
pub struct ZeusSettings {
    #[cfg(feature = "ai")]
    pub ai: AiSettings,
    #[cfg(feature = "theme")]
    pub appearance: AppearanceSettings,
    #[cfg(feature = "sleep")]
    pub hypnos: HypnosSettings,
    #[cfg(feature = "games")]
    pub olympia: OlympiaSettings,
    #[cfg(feature = "roles")]
    pub roles: RolesSettings,
}

#[async_trait::async_trait]
impl SettingsSerializeExt for ZeusSettings {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        #[cfg(feature = "ai")]
        let serializer = serializer.nest("ai", &self.ai).await?;
        #[cfg(feature = "theme")]
        let serializer = serializer.nest("appearance", &self.appearance).await?;
        #[cfg(feature = "sleep")]
        let serializer = serializer.nest("hypnos", &self.hypnos).await?;
        #[cfg(feature = "games")]
        let serializer = serializer.nest("olympia", &self.olympia).await?;
        #[cfg(feature = "roles")]
        let serializer = serializer.nest("roles", &self.roles).await?;

        Ok(serializer)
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
            #[cfg(feature = "ai")]
            ai: deserializer.nest("ai", &AiSettingsDeserializer).await?,
            #[cfg(feature = "theme")]
            appearance: deserializer
                .nest("appearance", &AppearanceSettingsDeserializer)
                .await?,
            #[cfg(feature = "sleep")]
            hypnos: deserializer
                .nest("hypnos", &HypnosSettingsDeserializer)
                .await?,
            #[cfg(feature = "games")]
            olympia: deserializer
                .nest("olympia", &OlympiaSettingsDeserializer)
                .await?,
            #[cfg(feature = "roles")]
            roles: deserializer
                .nest("roles", &RolesSettingsDeserializer)
                .await?,
        }))
    }
}
