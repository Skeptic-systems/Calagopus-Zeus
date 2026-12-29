//! Connects the settings of a game with what the egg of a server already does: many eggs write
//! some values into the files at every start, so changing the file would not last.

use super::format::Format;
use regex::Regex;
use shared::models::nest_egg::ProcessConfigurationFile;
use std::{collections::HashMap, sync::LazyLock};

#[derive(Clone, Debug, PartialEq)]
pub enum Source {
    /// The file itself.
    File,
    /// A startup variable, which has to be changed instead.
    Variable(String),
    /// The panel, for example the port.
    Fixed,
}

static VARIABLE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^\{\{\s*(?:server\.build\.env|server\.environment|env)\.([A-Za-z0-9_]+)\s*\}\}$")
        .expect("a valid expression")
});

fn same_file(a: &str, b: &str) -> bool {
    let clean = |path: &str| path.trim_start_matches("./").trim_matches('/').to_string();
    clean(a) == clean(b)
}

/// `listeners[0].motd` and `listeners.0.motd` are the same place.
fn segments(place: &str) -> Vec<String> {
    place
        .replace('[', ".")
        .replace(']', "")
        .split('.')
        .map(|part| part.trim().to_string())
        .collect()
}

fn same_place(at: &[String], place: &str, format: Format) -> bool {
    let place = place.trim().trim_end_matches(['=', ':', ' ']);
    if at.join(".") == place || at == segments(place) {
        return true;
    }

    // In files with sections eggs often only name the key.
    let sections = matches!(format, Format::Ini | Format::Toml | Format::Palworld);
    sections && at.last().is_some_and(|key| key == place)
}

/// `hostname "{{env.NAME}}"` without the key and the quotes, for eggs that replace whole lines.
fn inner(value: &str, place: &str) -> String {
    let place = place.trim();
    value
        .trim()
        .strip_prefix(place)
        .unwrap_or(value)
        .trim()
        .trim_start_matches(['=', ':'])
        .trim()
        .trim_end_matches([';', ','])
        .trim_matches('"')
        .to_string()
}

pub fn source(
    configs: &[ProcessConfigurationFile],
    path: &str,
    at: &[String],
    format: Format,
) -> Source {
    let replacement = configs
        .iter()
        .filter(|config| same_file(&config.file, path))
        .flat_map(|config| &config.replace)
        .find(|entry| {
            entry.update_existing
                && entry.if_value.is_none()
                && same_place(at, &entry.r#match, format)
        });
    let Some(replacement) = replacement else {
        return Source::File;
    };

    replacement
        .replace_with
        .as_str()
        .and_then(|value| {
            let value = inner(value, &replacement.r#match);
            Some(VARIABLE.captures(&value)?[1].to_string())
        })
        .map_or(Source::Fixed, Source::Variable)
}

/// Fills `{NAME}` in a path with the variables of the server.
pub fn fill(path: &str, variables: &HashMap<String, String>) -> Option<String> {
    let mut result = String::new();
    let mut rest = path;
    while let Some(start) = rest.find('{') {
        let end = start + rest[start..].find('}')?;
        let value = variables.get(&rest[start + 1..end])?.trim();
        if value.is_empty() || value.contains("..") || value.chars().any(char::is_control) {
            return None;
        }
        result.push_str(&rest[..start]);
        result.push_str(value);
        rest = &rest[end + 1..];
    }
    result.push_str(rest);

    Some(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn configs() -> Vec<ProcessConfigurationFile> {
        serde_json::from_str(
            r#"[{"file":"server.properties","parser":"properties","replace":[
                {"match":"server-port","replace_with":"{{server.build.default.port}}"},
                {"match":"max-players","replace_with":"{{server.build.env.MAX_PLAYERS}}"},
                {"match":"motd","replace_with":"Hi","if_value":"A Minecraft Server"},
                {"match":"pvp","replace_with":true}
            ]},{"file":"/cfg/server.cfg","parser":"file","replace":[
                {"match":"hostname ","replace_with":"hostname \"{{env.NAME}}\""}
            ]},{"file":"config.yml","parser":"yaml","replace":[
                {"match":"listeners[0].host","replace_with":"0.0.0.0"}
            ]},{"file":"Game.ini","parser":"ini","replace":[
                {"match":"ServerName","replace_with":"{{ env.NAME }}"}
            ]}]"#,
        )
        .unwrap()
    }

    fn at(path: &[&str]) -> Vec<String> {
        path.iter().map(|part| part.to_string()).collect()
    }

    #[test]
    fn knows_what_the_egg_overwrites() {
        let ask = |file: &str, path: &[&str], format| source(&configs(), file, &at(path), format);
        let name = Source::Variable("NAME".into());

        assert_eq!(
            ask("server.properties", &["max-players"], Format::Properties),
            Source::Variable("MAX_PLAYERS".into())
        );
        assert_eq!(
            ask("server.properties", &["server-port"], Format::Properties),
            Source::Fixed
        );
        assert_eq!(
            ask("server.properties", &["pvp"], Format::Properties),
            Source::Fixed
        );
        assert_eq!(
            ask("server.properties", &["motd"], Format::Properties),
            Source::File
        );
        assert_eq!(
            ask("other.properties", &["pvp"], Format::Properties),
            Source::File
        );
        assert_eq!(ask("cfg/server.cfg", &["hostname"], Format::Cvar), name);
        assert_eq!(
            ask("config.yml", &["listeners", "0", "host"], Format::Yaml),
            Source::Fixed
        );
        assert_eq!(
            ask("Game.ini", &["/Script/X", "ServerName"], Format::Ini),
            name
        );
    }

    #[test]
    fn fills_paths_only_with_harmless_values() {
        let variables = HashMap::from([
            ("ID".to_string(), "main".to_string()),
            ("BAD".to_string(), "../../x".to_string()),
        ]);
        assert_eq!(
            fill("a/{ID}/b.txt", &variables).as_deref(),
            Some("a/main/b.txt")
        );
        assert_eq!(fill("a/{BAD}/b.txt", &variables), None);
        assert_eq!(fill("a/{NOPE}/b.txt", &variables), None);
        assert_eq!(fill("a.txt", &variables).as_deref(), Some("a.txt"));
    }
}
