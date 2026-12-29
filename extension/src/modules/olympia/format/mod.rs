//! Changes single values in the configuration files of games.
//!
//! Nothing is parsed into a tree and written back: every format only finds the place of a value
//! in the text. So comments, order, unknown keys and line endings of a file always survive.

use serde::{Deserialize, Serialize};
use std::ops::Range;

pub mod encoding;
mod lines;
mod tree;
mod xml;
mod yaml;

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum Format {
    /// `server.properties` of Java programs, with their escapes.
    Properties,
    /// `key=value` or `key: value`, quoted or not.
    KeyValue,
    /// `[section]` and `key=value`. A path without a section finds the key in any section.
    Ini,
    Toml,
    /// `set key "value"` of the Quake and Source family, FiveM and SA-MP.
    Cvar,
    Json,
    /// Tables of Lua files, such as the sandbox of Project Zomboid.
    Lua,
    /// `key = value;` of DayZ and Arma.
    Code,
    /// The one line `OptionSettings=(...)` that holds everything.
    Palworld,
    Yaml,
    /// Elements, `@attribute` and `element[attribute=value]`.
    Xml,
}

/// What a value is, which decides how it has to be written.
#[derive(Clone, Debug, PartialEq)]
pub enum Value {
    /// Numbers and switches, never quoted unless the file already does it.
    Plain(String),
    Text(String),
    List(Vec<String>),
}

impl Value {
    fn as_text(&self) -> &str {
        match self {
            Self::Plain(text) | Self::Text(text) => text,
            Self::List(_) => "",
        }
    }
}

/// The place of a value in a file.
#[derive(Clone, Debug, PartialEq)]
struct Found {
    span: Range<usize>,
    text: String,
    quote: Option<char>,
    items: Option<Vec<String>>,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Style<'a> {
    /// Goes in front of a new entry, such as `sets`.
    pub prefix: &'a str,
    /// Whether new texts are quoted. Without an opinion the format decides.
    pub quote: Option<bool>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum WriteError {
    /// The file has no place for this value yet.
    NoPlace,
    /// The format cannot hold this text.
    NotAllowed,
}

type Path<'a> = &'a [String];

fn find(format: Format, text: &str, path: Path) -> Option<Found> {
    match format {
        Format::Properties | Format::KeyValue | Format::Ini | Format::Toml | Format::Cvar => {
            lines::find(format, text, path)
        }
        Format::Json | Format::Lua | Format::Code | Format::Palworld => {
            tree::find(format, text, path)
        }
        Format::Yaml => yaml::find(text, path),
        Format::Xml => xml::find(text, path),
    }
}

pub fn read(format: Format, text: &str, path: Path) -> Option<Value> {
    let found = find(format, text, path)?;

    Some(match found.items {
        Some(items) => Value::List(items),
        None => Value::Text(found.text),
    })
}

/// Returns the whole file with one value changed. It is read again afterwards, so that a file
/// the format does not understand is refused instead of damaged.
pub fn write(
    format: Format,
    text: &str,
    path: Path,
    value: &Value,
    style: Style,
) -> Result<String, WriteError> {
    if value
        .as_text()
        .chars()
        .any(|c| c.is_control() && !(c == '\n' && format == Format::Properties))
    {
        return Err(WriteError::NotAllowed);
    }

    let changed = match format {
        Format::Properties | Format::KeyValue | Format::Ini | Format::Toml | Format::Cvar => {
            lines::write(format, text, path, value, style)
        }
        Format::Json | Format::Lua | Format::Code | Format::Palworld => {
            tree::write(format, text, path, value)
        }
        Format::Yaml => yaml::write(text, path, value),
        Format::Xml => xml::write(text, path, value),
    }?;

    let intact = match (read(format, &changed, path), value) {
        (Some(Value::List(now)), Value::List(wanted)) => now == *wanted,
        (Some(Value::Text(now)), wanted) => now == wanted.as_text(),
        _ => false,
    };

    intact.then_some(changed).ok_or(WriteError::NotAllowed)
}

fn replace(text: &str, span: Range<usize>, with: &str) -> String {
    let mut result = String::with_capacity(text.len() + with.len());
    result.push_str(&text[..span.start]);
    result.push_str(with);
    result.push_str(&text[span.end..]);
    result
}

fn newline(text: &str) -> &'static str {
    if text.contains("\r\n") { "\r\n" } else { "\n" }
}

/// Adds lines at a place that is the start of a line or the end of the file.
fn insert_line(text: &str, at: usize, line: &str) -> String {
    let end = newline(text);
    let missing = at > 0 && !text[..at].ends_with('\n');
    let line = format!("{}{line}{end}", if missing { end } else { "" });
    replace(text, at..at, &line)
}

/// Every line with the position of its first character, without its line break.
fn each_line(text: &str) -> impl Iterator<Item = (usize, &str)> {
    let mut start = 0;
    text.split_inclusive('\n').map(move |line| {
        let at = start;
        start += line.len();
        (at, line.trim_end_matches(['\n', '\r']))
    })
}

fn is_plain(text: &str) -> bool {
    matches!(
        text.to_ascii_lowercase().as_str(),
        "true" | "false" | "null" | "nil"
    ) || text.parse::<f64>().is_ok_and(f64::is_finite)
}

/// Whether a value belongs in quotes, for formats that tell texts and numbers apart.
fn typed_quote(value: &Value, before: Option<&Found>) -> bool {
    match (value, before) {
        (Value::Text(text), Some(found)) => {
            found.quote.is_some() || !(is_plain(&found.text) && is_plain(text))
        }
        (Value::Text(_), None) => true,
        (_, found) => found.is_some_and(|found| found.quote.is_some()),
    }
}

#[cfg(test)]
mod tests;
