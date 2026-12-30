use garde::Validate;
use serde::{Deserialize, Serialize};
use shared::{
    State,
    extensions::settings::{
        ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
        SettingsSerializer,
    },
};

#[derive(Validate, Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct HypnosSettings {
    #[garde(skip)]
    pub enabled: bool,
    /// Days without a player until a server is stopped, 0 never does.
    #[garde(range(max = 3650))]
    pub stop_days: u32,
    /// Days without a player until a server is suspended, 0 never does.
    #[garde(range(max = 3650), custom(validate_order(&self.stop_days)))]
    pub suspend_days: u32,
    /// Lowers the limits of a server to what it uses before it is suspended.
    #[garde(skip)]
    pub shrink: bool,
    /// Judges games that do not tell their players by their network traffic.
    #[garde(skip)]
    pub traffic: bool,
}

impl Default for HypnosSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            stop_days: 14,
            suspend_days: 21,
            shrink: true,
            traffic: true,
        }
    }
}

fn validate_order(stop: &u32) -> impl FnOnce(&u32, &()) -> garde::Result + '_ {
    move |suspend, _context| {
        if *suspend == 0 || suspend >= stop {
            return Ok(());
        }

        Err(garde::Error::new(
            "a server cannot be suspended before it is stopped",
        ))
    }
}

pub async fn current(state: &State) -> Result<HypnosSettings, anyhow::Error> {
    Ok(state
        .settings
        .get()
        .await?
        .find_extension_settings::<crate::settings::ZeusSettings>()?
        .hypnos
        .clone())
}

#[async_trait::async_trait]
impl SettingsSerializeExt for HypnosSettings {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        Ok(serializer.write_serde_setting("settings", self)?)
    }
}

pub struct HypnosSettingsDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for HypnosSettingsDeserializer {
    async fn deserialize_boxed(
        &self,
        deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        let settings = match deserializer.read_serde_setting::<Option<HypnosSettings>>("settings") {
            Ok(settings) => settings.unwrap_or_default(),
            Err(err) => {
                // The defaults could suspend servers an admin wanted to keep.
                tracing::warn!("zeus: the settings of Hypnos cannot be read: {err:?}");
                HypnosSettings {
                    enabled: false,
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

    #[test]
    fn suspending_comes_after_stopping() {
        let valid = |stop_days, suspend_days| {
            let settings = HypnosSettings {
                stop_days,
                suspend_days,
                ..Default::default()
            };
            settings.validate().is_ok()
        };
        assert!(HypnosSettings::default().validate().is_ok());
        assert!(valid(14, 14));
        assert!(valid(14, 0));
        assert!(valid(0, 7));
        assert!(!valid(14, 13));
        assert!(!valid(14, 4000));
    }
}
