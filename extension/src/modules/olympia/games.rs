//! What Zeus knows about games. Every game is one file in `games/`, so a new one needs no code.

use super::{
    format::{Format, Value},
    query::{Protocol, Talk},
};
use include_dir::{Dir, include_dir};
use indexmap::IndexMap;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, sync::LazyLock};

/// The stores mods come from, see `store/`.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Modrinth,
    Umod,
    Thunderstore,
    Ficsit,
    Workshop,
    Curseforge,
}

static FILES: Dir = include_dir!("$CARGO_MANIFEST_DIR/src/modules/olympia/games");

/// One text for everybody, or English and German.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(untagged)]
pub enum Label {
    One(String),
    Two([String; 2]),
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(untagged)]
pub enum OneOrMany {
    One(String),
    Many(Vec<String>),
}

impl OneOrMany {
    pub fn as_slice(&self) -> &[String] {
        match self {
            Self::One(one) => std::slice::from_ref(one),
            Self::Many(many) => many,
        }
    }
}

#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Query {
    pub protocol: Protocol,
    /// The query port is this far away from the port of the game.
    #[serde(default)]
    pub offset: i32,
    /// The variable that holds the password the game wants to hear.
    pub password: Option<String>,
}

/// Games that tell more over their remote console, or only there. Its port has to be an
/// allocation of the server.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Rcon {
    pub talk: Talk,
    /// The variables that hold the port, the password and the number of slots.
    pub port: String,
    pub password: String,
    pub max: String,
}

/// How a message gets into the chat, if the action `say` is not the way for that.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Chat {
    pub command: String,
    /// What has to stand between the words, for games that drop everything after the first one.
    pub spaces: Option<String>,
    /// For games whose console listens to nobody.
    pub remote: Option<Remote>,
}

#[derive(Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum RemoteProtocol {
    Source,
    Battleye,
}

/// The remote console of a game. Its port has to be an allocation of the server.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Remote {
    pub protocol: RemoteProtocol,
    /// The first one that exists is used.
    #[serde(default)]
    pub files: Vec<String>,
    /// The keys are looked for behind this text.
    pub after: Option<String>,
    pub port: Lookup,
    pub password: Lookup,
}

/// A value in a startup variable, or else in one of the files.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Lookup {
    pub variable: Option<String>,
    pub key: Option<String>,
}

#[derive(Deserialize, Debug)]
#[serde(untagged)]
pub enum Action {
    Known(String),
    #[serde(rename_all = "camelCase")]
    Named {
        command: String,
        label: Label,
        #[serde(default)]
        danger: bool,
    },
}

impl Action {
    pub fn command(&self) -> &str {
        match self {
            Self::Known(command) | Self::Named { command, .. } => command,
        }
    }
}

#[derive(Deserialize, Clone, Copy, Debug, Default, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ListFormat {
    #[default]
    Lines,
    /// Objects that hold the name under a key. Only the game itself changes them.
    Json,
}

#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct List {
    pub id: String,
    pub path: OneOrMany,
    #[serde(default)]
    pub format: ListFormat,
    pub key: Option<String>,
    pub add: Option<String>,
    pub remove: Option<String>,
    pub hint: Option<Label>,
}

/// Where a game takes mods from. A server that cannot use them does not show it.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Shelf {
    /// `mods` or `plugins`
    pub id: String,
    pub source: Source,
    /// The number of the game in its store.
    #[serde(default)]
    pub app: u32,
    /// The folder they are installed to.
    pub folder: Option<String>,
    /// Or the startup variable with their numbers, for games that download them on their own. The
    /// first one the egg has.
    #[serde(default)]
    pub variables: Vec<String>,
    /// Loaders for eggs that have no other, like the proxies of Minecraft.
    #[serde(default)]
    pub loaders: Vec<String>,
    /// Everybody who joins needs the same mods.
    #[serde(default)]
    pub shared: bool,
}

/// Throws away the progress of a server, for a new season.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Reset {
    pub id: String,
    pub label: Label,
    /// What is lost.
    pub text: Label,
    /// The first folder that exists. `*` stands for any part of a name, and variables are filled in.
    pub folder: OneOrMany,
    pub files: Vec<String>,
    /// A setting that is part of the names.
    pub setting: Option<ResetSetting>,
    /// The variable that makes a new map.
    pub seed: Option<String>,
}

#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct ResetSetting {
    pub name: String,
    pub file: String,
    pub at: OneOrMany,
    pub default: String,
}

/// What a startup variable means in this game. Its rules still come from the egg.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(deny_unknown_fields)]
pub struct Meaning {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<Label>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub help: Option<Label>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unit: Option<Label>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub options: Option<Vec<Vec<String>>>,
    /// Other values than the options are fine as well.
    #[serde(default)]
    pub free: bool,
    /// The field this variable wins over, because the egg passes it to the game at every start.
    #[serde(default, skip_serializing)]
    pub replaces: Option<String>,
}

/// Something players need to join that the game writes into a file.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Code {
    pub path: OneOrMany,
    pub label: Label,
}

#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct File {
    /// The first one that exists is used.
    pub path: OneOrMany,
    pub format: Format,
    /// The game writes the file when it stops, so changes only survive while it is off.
    #[serde(default)]
    pub exclusive: bool,
    /// Without this file its settings are not shown.
    #[serde(default)]
    pub optional: bool,
    /// Zeus may create the file.
    #[serde(default)]
    pub create: bool,
    /// Only settings that are already in the file can be changed.
    #[serde(default)]
    pub strict: bool,
    pub quote: Option<bool>,
    #[serde(default)]
    pub prefix: String,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Switch,
    Number,
    Text,
    Select,
    Password,
    List,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(deny_unknown_fields)]
pub struct Field {
    #[serde(skip_serializing)]
    pub at: OneOrMany,
    #[serde(rename = "type")]
    pub kind: Kind,
    #[serde(default, skip_serializing)]
    pub file: Option<String>,
    /// Only shown if the file has it, for settings that not every version knows.
    #[serde(default, skip_serializing)]
    pub present: bool,
    pub label: Label,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub help: Option<Label>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unit: Option<Label>,
    /// How this file writes off and on.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bools: Option<[String; 2]>,
    /// Value, English and maybe German.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub options: Option<Vec<Vec<String>>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub min: Option<serde_json::Number>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max: Option<serde_json::Number>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lines: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub default: Option<String>,
}

#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Group {
    pub label: Label,
    pub fields: Vec<Field>,
}

#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Game {
    pub id: String,
    pub name: String,
    pub eggs: Vec<String>,
    pub query: Option<Query>,
    pub rcon: Option<Rcon>,
    pub chat: Option<Chat>,
    /// What has to be done so that the game tells who is playing.
    pub hint: Option<Label>,
    pub connect: Option<String>,
    pub code: Option<Code>,
    #[serde(default)]
    pub actions: IndexMap<String, Action>,
    #[serde(default)]
    pub lists: Vec<List>,
    #[serde(default)]
    pub mods: Vec<Shelf>,
    #[serde(default)]
    pub resets: Vec<Reset>,
    #[serde(default)]
    pub variables: IndexMap<String, Meaning>,
    #[serde(default)]
    pub files: IndexMap<String, File>,
    #[serde(default)]
    pub groups: Vec<Group>,
}

impl Game {
    /// The command that writes this to all players, `None` if the game knows none.
    pub fn say(&self, text: &str) -> Option<String> {
        let command = match &self.chat {
            Some(chat) => &chat.command,
            None => self.actions.get("say")?.command(),
        };
        let text = match self.chat.as_ref().and_then(|chat| chat.spaces.as_deref()) {
            Some(spaces) => text.replace(' ', spaces),
            None => text.to_string(),
        };

        Some(command.replace("{text}", &text))
    }

    pub fn remote(&self) -> Option<&Remote> {
        self.chat.as_ref()?.remote.as_ref()
    }

    /// The file a field lives in, which only has to be named if there are several.
    pub fn file_of(&self, field: &Field) -> Option<(&str, &File)> {
        let (id, file) = match &field.file {
            Some(id) => self.files.get_key_value(id)?,
            None => self.files.first()?,
        };

        Some((id, file))
    }

    pub fn fields(&self) -> impl Iterator<Item = &Field> {
        self.groups.iter().flat_map(|group| &group.fields)
    }

    /// The startup variable that wins over a field on a server that has it.
    pub fn replaced_by(&self, key: &str, variables: &HashMap<String, String>) -> Option<&str> {
        self.variables
            .iter()
            .find(|(name, meaning)| {
                meaning.replaces.as_deref() == Some(key) && variables.contains_key(*name)
            })
            .map(|(name, _)| name.as_str())
    }
}

/// How the browser names a field.
pub fn field_key(file: &str, field: &Field) -> String {
    format!("{file}:{}", field.at.as_slice().join("/"))
}

/// Decimal numbers as games understand them. `inf`, `NaN` and `1e9` are none of those.
fn is_number(text: &str) -> bool {
    let digits = text.strip_prefix('-').unwrap_or(text);
    digits.bytes().all(|b| b.is_ascii_digit() || b == b'.')
        && digits.bytes().any(|b| b.is_ascii_digit())
        && digits.bytes().filter(|b| *b == b'.').count() <= 1
}

/// Formats in which a word without quotes would be broken.
fn needs_quotes(format: Format) -> bool {
    matches!(
        format,
        Format::Json | Format::Lua | Format::Toml | Format::Yaml | Format::Code
    )
}

fn literal(text: &str, format: Format) -> Value {
    if is_number(text) || matches!(text, "true" | "false") || !needs_quotes(format) {
        Value::Plain(text.into())
    } else {
        Value::Text(text.into())
    }
}

impl Field {
    /// Turns what somebody entered into a value for the file, or refuses it.
    pub fn accept(&self, value: &serde_json::Value, format: Format) -> Option<Value> {
        if self.kind == Kind::List {
            let items: Option<Vec<_>> = value
                .as_array()?
                .iter()
                .map(|item| item.as_str().map(|text| text.trim().to_string()))
                .collect();
            return Some(Value::List(
                items?.into_iter().filter(|item| !item.is_empty()).collect(),
            ));
        }

        let text = value.as_str()?;
        match self.kind {
            Kind::Switch => {
                let known = match &self.bools {
                    Some(bools) => bools.iter().any(|known| known == text),
                    None => matches!(text, "true" | "false"),
                };
                known.then(|| literal(text, format))
            }
            Kind::Number => {
                let number: f64 = is_number(text).then(|| text.parse().ok())??;
                let above = |limit: &serde_json::Number| limit.as_f64().is_none_or(|l| number >= l);
                let below = |limit: &serde_json::Number| limit.as_f64().is_none_or(|l| number <= l);
                (self.min.as_ref().is_none_or(above) && self.max.as_ref().is_none_or(below))
                    .then(|| Value::Plain(text.into()))
            }
            Kind::Select => self
                .options
                .iter()
                .flatten()
                .any(|option| option.first().is_some_and(|known| known == text))
                .then(|| literal(text, format)),
            Kind::Text | Kind::Password => Some(Value::Text(text.into())),
            Kind::List => None,
        }
    }
}

/// Words that say how something is run, not what it is. The frontend has the same list for the
/// pictures of the eggs.
static NOISE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\b(arm64|arm|amd64|x64|x86|wine|proton|docker|dedicated|server|servers|egg|generic|linux|windows|legacy|beta|experimental|latest|by|the)\b").expect("a valid expression")
});

/// "Valheim  BepINex" and "valheim-bepinex" are the same egg.
fn normalize(name: &str) -> String {
    let mut result = String::new();
    for c in name.to_lowercase().chars() {
        match c {
            'ä' | 'á' | 'à' | 'â' => result.push('a'),
            'ö' | 'ó' | 'ò' | 'ô' => result.push('o'),
            'ü' | 'ú' | 'ù' | 'û' => result.push('u'),
            'é' | 'è' | 'ê' => result.push('e'),
            c if c.is_ascii_alphanumeric() || c == '#' || c == '+' => result.push(c),
            _ if !result.is_empty() && !result.ends_with(' ') => result.push(' '),
            _ => {}
        }
    }
    result.truncate(result.trim_end().len());

    result
}

fn reduce(name: &str) -> String {
    let normal = normalize(name);
    NOISE
        .replace_all(&normal, " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Eggs whose names contain the name of a game they have nothing to do with.
const UNRELATED: [&str; 3] = ["foundry vtt", "soldat 2", "steamcmd"];

struct Library {
    games: Vec<Game>,
    ids: HashMap<String, usize>,
    exact: HashMap<String, usize>,
    reduced: HashMap<String, usize>,
    /// Longest name first.
    by_length: Vec<(String, usize)>,
}

fn load() -> Vec<Game> {
    let mut games = Vec::new();
    // Files written by hand go first, so they win if a name exists twice.
    for dir in [Some(&FILES), FILES.get_dir("imported")]
        .into_iter()
        .flatten()
    {
        for file in dir.files() {
            if file.path().extension().is_none_or(|kind| kind != "json") {
                continue;
            }
            match serde_json::from_slice::<Game>(file.contents()) {
                Ok(game) => games.push(game),
                Err(err) => {
                    tracing::error!("zeus: {} cannot be read: {err}", file.path().display())
                }
            }
        }
    }

    games
}

static LIBRARY: LazyLock<Library> = LazyLock::new(|| {
    let games = load();
    let mut library = Library {
        ids: HashMap::new(),
        exact: HashMap::new(),
        reduced: HashMap::new(),
        by_length: Vec::new(),
        games,
    };
    for (index, game) in library.games.iter().enumerate() {
        library.ids.entry(game.id.clone()).or_insert(index);
        for name in game.eggs.iter().chain([&game.name]) {
            library.exact.entry(normalize(name)).or_insert(index);
            let short = reduce(name);
            if !short.is_empty() {
                library.reduced.entry(short).or_insert(index);
            }
        }
    }
    library.by_length = library
        .reduced
        .iter()
        .filter(|(name, _)| name.len() > 3)
        .map(|(name, index)| (name.clone(), *index))
        .collect();
    library
        .by_length
        .sort_by(|a, b| b.0.len().cmp(&a.0.len()).then_with(|| a.0.cmp(&b.0)));

    library
});

pub fn all() -> &'static [Game] {
    &LIBRARY.games
}

pub fn by_id(id: &str) -> Option<&'static Game> {
    LIBRARY.ids.get(id).map(|index| &LIBRARY.games[*index])
}

pub fn by_name(name: &str) -> Option<&'static Game> {
    let library = &*LIBRARY;
    let short = reduce(name);
    if UNRELATED.contains(&short.as_str()) {
        return None;
    }
    let padded = format!(" {short} ");

    library
        .exact
        .get(&normalize(name))
        .or_else(|| library.reduced.get(&short))
        .or_else(|| {
            library
                .by_length
                .iter()
                .find(|(known, _)| padded.contains(&format!(" {known} ")))
                .map(|(_, index)| index)
        })
        .map(|index| &library.games[*index])
}

/// The game of an egg nobody has chosen one for: by its name, then by what it is made of.
pub fn detect<'a>(
    name: &str,
    features: &[impl AsRef<str>],
    mut config_files: impl Iterator<Item = &'a str>,
) -> Option<&'static Game> {
    by_name(name).or_else(|| {
        let minecraft = features.iter().any(|feature| feature.as_ref() == "eula")
            || config_files.any(|file| file.trim_start_matches('/') == "server.properties");

        minecraft.then(|| by_id("minecraft-java")).flatten()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_file_is_a_game() {
        let count = |dir: &Dir| {
            dir.files()
                .filter(|file| file.path().extension().is_some_and(|kind| kind == "json"))
                .count()
        };
        for dir in [Some(&FILES), FILES.get_dir("imported")]
            .into_iter()
            .flatten()
        {
            for file in dir.files() {
                if file.path().extension().is_some_and(|kind| kind == "json") {
                    let read = serde_json::from_slice::<Game>(file.contents());
                    assert!(read.is_ok(), "{}: {:?}", file.path().display(), read.err());
                }
            }
        }
        assert_eq!(
            all().len(),
            count(&FILES) + count(FILES.get_dir("imported").unwrap())
        );
        assert_eq!(LIBRARY.ids.len(), all().len(), "an id exists twice");
    }

    #[test]
    fn fields_are_complete() {
        for game in all() {
            let mut keys = std::collections::HashSet::new();
            for field in game.fields() {
                let (file, _) = game
                    .file_of(field)
                    .unwrap_or_else(|| panic!("{}: {:?} has no file", game.id, field.at));
                assert!(
                    keys.insert(field_key(file, field)),
                    "{}: {:?} exists twice",
                    game.id,
                    field.at
                );
                assert!(
                    field.kind != Kind::Select || field.options.is_some(),
                    "{}: {:?} has no options",
                    game.id,
                    field.at
                );
            }
        }
    }

    #[test]
    fn everything_a_game_names_exists() {
        for game in all() {
            let keys: Vec<_> = game
                .fields()
                .filter_map(|field| game.file_of(field).map(|(id, _)| field_key(id, field)))
                .collect();
            for (name, meaning) in &game.variables {
                if let Some(key) = &meaning.replaces {
                    assert!(keys.contains(key), "{}: {name} replaces {key}", game.id);
                }
            }
            for shelf in &game.mods {
                assert!(
                    ["mods", "plugins"].contains(&shelf.id.as_str()),
                    "{}",
                    game.id
                );
                assert!(
                    shelf.folder.is_some() != !shelf.variables.is_empty(),
                    "{}: {} has to have one place",
                    game.id,
                    shelf.id
                );
            }
            for reset in &game.resets {
                assert!(!reset.files.is_empty(), "{}: {}", game.id, reset.id);
                if let Some(setting) = &reset.setting {
                    assert!(game.files.contains_key(&setting.file), "{}", game.id);
                }
            }
        }
    }

    #[test]
    fn writes_to_the_players() {
        let say = |id: &str| by_id(id).and_then(|game| game.say("Back in 5"));
        assert_eq!(say("minecraft-java").as_deref(), Some("say Back in 5"));
        assert_eq!(say("ark-sa").as_deref(), Some("ServerChat Back in 5"));
        assert_eq!(say("palworld").as_deref(), Some("Broadcast Back_in_5"));
        assert_eq!(say("enshrouded"), None);
        for game in all() {
            if let Some(command) = game.say("x") {
                assert!(command.contains('x'), "{}: {command}", game.id);
            }
            if let Some(remote) = game.remote() {
                for lookup in [&remote.port, &remote.password] {
                    assert!(
                        lookup.variable.is_some()
                            || lookup.key.is_some() && !remote.files.is_empty(),
                        "{}: {lookup:?} is nowhere",
                        game.id
                    );
                }
            }
        }
    }

    #[test]
    fn finds_games_by_the_names_of_eggs() {
        for (egg, id) in [
            ("Paper", "minecraft-java"),
            ("Vanilla Bedrock ARM64", "minecraft-bedrock"),
            ("Forge Minecraft", "minecraft-java"),
            ("Velocity", "minecraft-velocity"),
            ("My Paper Server", "minecraft-java"),
            ("PocketmineMP", "minecraft-pocketmine"),
            ("Palworld", "palworld"),
            ("Valheim BepInEx", "valheim"),
        ] {
            assert_eq!(by_name(egg).map(|game| game.id.as_str()), Some(id), "{egg}");
        }
        assert!(by_name("Postgres 16").is_none());
        assert!(by_name("").is_none());
        assert!(by_name("Foundry VTT").is_none());
    }

    #[test]
    fn refuses_values_a_field_does_not_know() {
        let field: Field = serde_json::from_str(
            r#"{"at":"x","type":"number","label":"X","min":1,"max":10,"bools":null}"#,
        )
        .unwrap();
        let accept = |text: &str| field.accept(&text.into(), Format::Json);
        assert_eq!(accept("4.5"), Some(Value::Plain("4.5".into())));
        for wrong in [
            "0",
            "11",
            "",
            "inf",
            "NaN",
            "1e1",
            "1,\"a\":2",
            "-",
            "1.2.3",
        ] {
            assert_eq!(accept(wrong), None, "{wrong}");
        }
    }
}
