use compact_str::CompactString;
use garde::Validate;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use shared::extensions::settings::{
    ExtensionSettings, SettingsDeserializeExt, SettingsDeserializer, SettingsSerializeExt,
    SettingsSerializer,
};
use std::collections::{BTreeMap, BTreeSet};
use utoipa::ToSchema;

/// Everything a person can choose. The ids (theme, hero, ...) are defined by the frontend, where
/// themes can be added without touching the backend. The backend only checks their form, and the
/// frontend falls back to its own default for an id it does not know.
#[derive(ToSchema, Validate, Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Look {
    #[garde(custom(validate_id))]
    pub theme: CompactString,
    #[garde(custom(validate_color))]
    pub accent: CompactString,
    #[garde(custom(validate_id))]
    pub background: CompactString,
    #[garde(custom(validate_id))]
    pub hero: CompactString,
    #[garde(custom(validate_id))]
    pub cards: CompactString,
    #[garde(custom(validate_id))]
    pub corners: CompactString,
    #[garde(custom(validate_id))]
    pub spacing: CompactString,
    #[garde(custom(validate_id))]
    pub navigation: CompactString,
    #[garde(skip)]
    pub motion: bool,
    #[garde(skip)]
    pub tint: bool,
}

impl Default for Look {
    fn default() -> Self {
        Self {
            theme: "ember".into(),
            accent: "#FF4D61".into(),
            background: "oled".into(),
            hero: "temple".into(),
            cards: "scene".into(),
            corners: "round".into(),
            spacing: "airy".into(),
            navigation: "top".into(),
            motion: true,
            tint: true,
        }
    }
}

/// Names of the fields of [`Look`], which are also the names a lock can have.
pub const LOOK_FIELDS: [&str; 10] = [
    "theme",
    "accent",
    "background",
    "hero",
    "cards",
    "corners",
    "spacing",
    "navigation",
    "motion",
    "tint",
];

/// What an admin picked for one egg. Everything that is missing is decided by the egg's name.
#[derive(ToSchema, Validate, Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct EggCard {
    #[garde(inner(custom(validate_id)))]
    pub scene: Option<CompactString>,
    #[garde(inner(custom(validate_color)))]
    pub tone: Option<CompactString>,
}

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct SignIn {
    #[garde(custom(validate_id))]
    pub hero: CompactString,
    #[garde(length(chars, max = 80))]
    pub title: CompactString,
    #[garde(length(chars, max = 240))]
    pub text: CompactString,
}

impl Default for SignIn {
    fn default() -> Self {
        Self {
            hero: "temple".into(),
            title: CompactString::default(),
            text: CompactString::default(),
        }
    }
}

#[derive(ToSchema, Validate, Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct AppearanceSettings {
    #[garde(dive)]
    pub defaults: Look,
    /// Fields of the look that users cannot change.
    #[garde(custom(validate_locked))]
    #[schema(value_type = Vec<String>)]
    pub locked: BTreeSet<CompactString>,
    /// `{name}` is replaced with the name of the user. Empty means no greeting text of its own.
    #[garde(length(chars, max = 120))]
    pub greeting: CompactString,
    /// Users without a picture get the one of their email address from Gravatar.
    #[garde(skip)]
    pub gravatar: bool,
    #[garde(custom(validate_eggs))]
    #[schema(value_type = BTreeMap<uuid::Uuid, EggCard>)]
    pub eggs: BTreeMap<uuid::Uuid, EggCard>,
    #[garde(dive)]
    pub sign_in: SignIn,
    #[garde(length(bytes, max = 65536))]
    pub custom_css: String,
    /// Uploaded pictures as dither maps. The key is the uuid of an egg, `hero` or `sign-in`.
    #[garde(custom(validate_pictures))]
    #[schema(value_type = BTreeMap<String, String>)]
    pub pictures: BTreeMap<CompactString, CompactString>,
    /// Personal looks saved under an older epoch are ignored. Only the reset route raises it.
    #[garde(skip)]
    pub epoch: u32,
}

impl Default for AppearanceSettings {
    fn default() -> Self {
        Self {
            defaults: Look::default(),
            locked: BTreeSet::new(),
            greeting: CompactString::default(),
            gravatar: true,
            eggs: BTreeMap::new(),
            sign_in: SignIn::default(),
            custom_css: String::new(),
            pictures: BTreeMap::new(),
            epoch: 0,
        }
    }
}

/// The part that is delivered with index.html. Pictures are loaded on demand.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicAppearance<'a> {
    defaults: &'a Look,
    locked: &'a BTreeSet<CompactString>,
    greeting: &'a str,
    gravatar: bool,
    eggs: &'a BTreeMap<uuid::Uuid, EggCard>,
    sign_in: &'a SignIn,
    custom_css: &'a str,
    epoch: u32,
    picture_ids: Vec<&'a CompactString>,
    /// Changes with the pictures, so that browsers can cache them for good.
    pictures_version: String,
}

impl AppearanceSettings {
    pub fn pictures_version(&self) -> String {
        let mut hasher = Sha256::new();
        for (id, picture) in &self.pictures {
            hasher.update(id.as_bytes());
            hasher.update([0]);
            hasher.update(picture.as_bytes());
            hasher.update([0]);
        }

        hasher
            .finalize()
            .iter()
            .take(8)
            .map(|byte| format!("{byte:02x}"))
            .collect()
    }

    pub fn public(&self) -> PublicAppearance<'_> {
        PublicAppearance {
            defaults: &self.defaults,
            locked: &self.locked,
            greeting: &self.greeting,
            gravatar: self.gravatar,
            eggs: &self.eggs,
            sign_in: &self.sign_in,
            custom_css: &self.custom_css,
            epoch: self.epoch,
            picture_ids: self.pictures.keys().collect(),
            pictures_version: self.pictures_version(),
        }
    }
}

fn validate_id(value: &str, _context: &()) -> garde::Result {
    let allowed = |c: char| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-';

    if value.is_empty() || value.len() > 64 || !value.chars().all(allowed) {
        return Err(garde::Error::new(
            "must be 1 to 64 lowercase letters, digits or dashes",
        ));
    }

    Ok(())
}

fn validate_color(value: &str, _context: &()) -> garde::Result {
    let is_color = value.len() == 7
        && value
            .strip_prefix('#')
            .is_some_and(|digits| digits.chars().all(|c| c.is_ascii_hexdigit()));

    if !is_color {
        return Err(garde::Error::new("must be a color like #FF4D61"));
    }

    Ok(())
}

fn validate_locked(value: &BTreeSet<CompactString>, _context: &()) -> garde::Result {
    match value
        .iter()
        .find(|field| !LOOK_FIELDS.contains(&field.as_str()))
    {
        Some(field) => Err(garde::Error::new(format!("unknown field '{field}'"))),
        None => Ok(()),
    }
}

/// Written by hand, because garde cannot look into maps with uuids as keys.
fn validate_eggs(value: &BTreeMap<uuid::Uuid, EggCard>, _context: &()) -> garde::Result {
    if value.len() > 2000 {
        return Err(garde::Error::new("at most 2000 eggs can have a card"));
    }

    for (egg, card) in value {
        card.validate()
            .map_err(|err| garde::Error::new(format!("egg {egg}: {err}")))?;
    }

    Ok(())
}

/// A picture is `<width>x<height>:<base64>` with four bits of brightness per dot.
fn validate_pictures(
    value: &BTreeMap<CompactString, CompactString>,
    _context: &(),
) -> garde::Result {
    if value.len() > 500 {
        return Err(garde::Error::new("at most 500 pictures can be stored"));
    }

    for (id, picture) in value {
        if id != "hero" && id != "sign-in" && uuid::Uuid::parse_str(id).is_err() {
            return Err(garde::Error::new(format!("unknown picture '{id}'")));
        }

        let is_picture = picture.len() <= 16384
            && picture.split_once(':').is_some_and(|(size, dots)| {
                size.split_once('x').is_some_and(|(w, h)| {
                    w.parse::<u16>().is_ok_and(|w| (1..=600).contains(&w))
                        && h.parse::<u16>().is_ok_and(|h| (1..=600).contains(&h))
                }) && dots
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '/' | '='))
            });
        if !is_picture {
            return Err(garde::Error::new(format!("picture '{id}' is not valid")));
        }
    }

    Ok(())
}

#[async_trait::async_trait]
impl SettingsSerializeExt for AppearanceSettings {
    async fn serialize(
        &self,
        serializer: SettingsSerializer,
    ) -> Result<SettingsSerializer, anyhow::Error> {
        Ok(serializer
            .write_serde_setting("defaults", &self.defaults)?
            .write_serde_setting("locked", &self.locked)?
            .write_serde_setting("greeting", &self.greeting)?
            .write_serde_setting("gravatar", &self.gravatar)?
            .write_serde_setting("eggs", &self.eggs)?
            .write_serde_setting("sign_in", &self.sign_in)?
            .write_serde_setting("custom_css", &self.custom_css)?
            .write_serde_setting("pictures", &self.pictures)?
            .write_serde_setting("epoch", &self.epoch)?)
    }
}

pub struct AppearanceSettingsDeserializer;

#[async_trait::async_trait]
impl SettingsDeserializeExt for AppearanceSettingsDeserializer {
    async fn deserialize_boxed(
        &self,
        deserializer: SettingsDeserializer<'_>,
    ) -> Result<ExtensionSettings, anyhow::Error> {
        // A block that is missing or unreadable falls back to its default instead of keeping the
        // whole panel from starting.
        Ok(Box::new(AppearanceSettings {
            defaults: read(&deserializer, "defaults"),
            locked: read(&deserializer, "locked"),
            greeting: read(&deserializer, "greeting"),
            gravatar: read::<Option<bool>>(&deserializer, "gravatar").unwrap_or(true),
            eggs: read(&deserializer, "eggs"),
            sign_in: read(&deserializer, "sign_in"),
            custom_css: read(&deserializer, "custom_css"),
            pictures: read(&deserializer, "pictures"),
            epoch: read(&deserializer, "epoch"),
        }))
    }
}

fn read<T: serde::de::DeserializeOwned + Default>(
    deserializer: &SettingsDeserializer<'_>,
    key: &str,
) -> T {
    match deserializer.read_serde_setting::<Option<T>>(key) {
        Ok(value) => value.unwrap_or_default(),
        Err(err) => {
            tracing::warn!(
                key,
                "zeus: ignoring an unreadable appearance setting: {err:?}"
            );
            T::default()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn with(change: impl FnOnce(&mut AppearanceSettings)) -> Result<(), String> {
        let mut settings = AppearanceSettings::default();
        change(&mut settings);
        settings.validate().map_err(|err| err.to_string())
    }

    #[test]
    fn defaults_are_valid() {
        assert_eq!(with(|_| {}), Ok(()));
    }

    #[test]
    fn lock_names_match_the_look() {
        let look = serde_json::to_value(Look::default()).unwrap();
        let mut fields: Vec<_> = look.as_object().unwrap().keys().cloned().collect();
        let mut expected = LOOK_FIELDS.map(String::from).to_vec();
        fields.sort();
        expected.sort();
        assert_eq!(fields, expected);
    }

    #[test]
    fn rejects_values_that_could_break_out_of_css() {
        assert!(with(|s| s.defaults.accent = "red;}".into()).is_err());
        assert!(with(|s| s.defaults.accent = "#12345é".into()).is_err());
        assert!(with(|s| s.defaults.theme = "a\"]".into()).is_err());
        assert!(with(|s| s.locked = BTreeSet::from(["password".into()])).is_err());
    }

    #[test]
    fn checks_every_egg() {
        let card = |tone: &str| EggCard {
            scene: None,
            tone: Some(tone.into()),
        };
        let egg = uuid::Uuid::nil();
        assert_eq!(
            with(|s| s.eggs = BTreeMap::from([(egg, card("#4CC9FF"))])),
            Ok(())
        );
        assert!(with(|s| s.eggs = BTreeMap::from([(egg, card("blue"))])).is_err());
    }

    #[test]
    fn checks_pictures() {
        let picture = |id: &str, value: &str| {
            let (id, value) = (id.into(), value.into());
            with(|s| s.pictures = BTreeMap::from([(id, value)]))
        };
        assert_eq!(picture("hero", "240x62:AAAA"), Ok(()));
        assert!(picture("other", "240x62:AAAA").is_err());
        assert!(picture("hero", "https://example.com/a.png").is_err());
        assert!(picture("hero", "0x62:AAAA").is_err());
    }

    #[test]
    fn older_data_keeps_defaults_for_new_fields() {
        let look: Look = serde_json::from_str(r##"{"accent":"#4CC9FF"}"##).unwrap();
        assert_eq!(look.accent, "#4CC9FF");
        assert_eq!(look.hero, Look::default().hero);
    }
}
