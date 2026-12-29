//! Everything with nested blocks: JSON, Lua tables, the files of DayZ and Arma, and the one
//! line of Palworld. They only differ in brackets, separators and quotes, so one tolerant
//! reader is enough for all of them.

use super::{Format, Found, Path, Value, WriteError, lines, newline, replace, typed_quote};
use std::ops::Range;

const PALWORLD: [&str; 2] = ["/Script/Pal.PalGameWorldSettings", "OptionSettings"];

struct Reader<'a> {
    text: &'a str,
    format: Format,
}

struct Node {
    key: Option<String>,
    span: Range<usize>,
    kind: Kind,
}

#[derive(PartialEq)]
enum Kind {
    Block,
    Quoted(char),
    Plain,
}

/// The entries of one block and the places around them.
struct Block {
    nodes: Vec<Node>,
    /// In front of the closing bracket, or the end of the file.
    close: usize,
    /// Behind the last entry, and whether a separator already follows it.
    last: Option<(usize, bool)>,
}

impl<'a> Reader<'a> {
    fn at(&self, at: usize) -> Option<char> {
        self.text[at..].chars().next()
    }

    /// Skips spaces and comments.
    fn skip(&self, mut at: usize) -> usize {
        loop {
            let rest = &self.text[at..];
            let trimmed = rest.trim_start();
            at += rest.len() - trimmed.len();

            let line = match self.format {
                Format::Lua => trimmed.starts_with("--") || trimmed.starts_with("//"),
                Format::Palworld => false,
                _ => trimmed.starts_with("//") || trimmed.starts_with('#'),
            };
            let long = match self.format {
                Format::Lua if trimmed.starts_with("--[[") => Some("]]"),
                Format::Json | Format::Code if trimmed.starts_with("/*") => Some("*/"),
                _ => None,
            };
            at += match long {
                Some(end) => trimmed.find(end).map_or(trimmed.len(), |to| to + end.len()),
                None if line => trimmed.find('\n').unwrap_or(trimmed.len()),
                None => return at,
            };
        }
    }

    fn closing(open: char) -> char {
        match open {
            '{' => '}',
            '[' => ']',
            _ => ')',
        }
    }

    fn opens(&self, c: Option<char>) -> bool {
        match self.format {
            Format::Palworld => c == Some('('),
            Format::Lua => c == Some('{'),
            _ => matches!(c, Some('{' | '[')),
        }
    }

    /// The end of a quoted text, behind its last quote.
    fn quoted(&self, from: usize, quote: char) -> usize {
        let rest = &self.text[from + 1..];
        let mut chars = rest.char_indices().peekable();
        while let Some((at, c)) = chars.next() {
            if c == '\\' && self.format != Format::Code {
                chars.next();
            } else if c == quote {
                // Arma doubles quotes to write one.
                if self.format == Format::Code && chars.peek().is_some_and(|(_, c)| *c == quote) {
                    chars.next();
                    continue;
                }
                return from + 1 + at + 1;
            }
        }
        self.text.len()
    }

    /// The end of a block, behind its bracket.
    fn block_end(&self, from: usize) -> usize {
        let block = self.block(from);
        (block.close + 1).min(self.text.len())
    }

    fn word(&self, from: usize) -> usize {
        self.text[from..]
            .find(|c: char| !(c.is_alphanumeric() || matches!(c, '_' | '.' | '$' | '-' | '+')))
            .map_or(self.text.len(), |length| from + length)
    }

    fn value(&self, from: usize) -> (Range<usize>, Kind) {
        let c = self.at(from);
        if self.opens(c) {
            return (from..self.block_end(from), Kind::Block);
        }
        if let Some(quote @ ('"' | '\'')) = c {
            return (from..self.quoted(from, quote), Kind::Quoted(quote));
        }

        let rest = &self.text[from..];
        let mut depth = 0;
        let mut end = rest.len();
        for (at, c) in rest.char_indices() {
            match c {
                '(' | '[' => depth += 1,
                ')' | ']' if depth > 0 => depth -= 1,
                ',' | ';' | '\n' | '}' | ')' | ']' => {
                    end = at;
                    break;
                }
                '/' | '-' | '#' if at > 0 && self.skip(from + at) != from + at => {
                    end = at;
                    break;
                }
                _ => {}
            }
        }
        (from..from + rest[..end].trim_end().len(), Kind::Plain)
    }

    /// Reads the block whose bracket is at `from`. Without a bracket it is the whole file.
    fn block(&self, from: usize) -> Block {
        let open = self.at(from).filter(|c| self.opens(Some(*c)));
        let mut at = from + open.map_or(0, char::len_utf8);
        let mut nodes = Vec::new();
        let mut last = None;

        loop {
            at = self.skip(at);
            let Some(c) = self.at(at) else { break };
            if open.is_some_and(|open| c == Self::closing(open)) {
                break;
            }
            if matches!(c, ',' | ';') {
                if let Some((_, followed)) = &mut last {
                    *followed = true;
                }
                at += 1;
                continue;
            }

            let (key, start) = self.key(at);
            let (span, kind) = self.value(start);
            // Always moves on, whatever is in the file.
            let end = span.end.max(at + c.len_utf8());
            nodes.push(Node { key, span, kind });
            last = Some((end, false));
            at = end;
        }

        Block {
            nodes,
            close: at,
            last,
        }
    }

    /// The name in front of a value, if there is one, and the start of the value.
    fn key(&self, at: usize) -> (Option<String>, usize) {
        let mut from = at;
        let mut end = self.word(from);
        if matches!(&self.text[from..end], "class" | "return" | "local")
            && self.format != Format::Json
        {
            from = self.skip(end);
            end = self.word(from);
        }

        let name = match self.at(from) {
            Some(quote @ ('"' | '\'')) => {
                end = self.quoted(from, quote);
                self.text[from..end].trim_matches(quote).to_string()
            }
            // `["name"] =` and `[1] =`
            Some('[') if self.format == Format::Lua => {
                end = self.text[from..].find(']').map_or(end, |to| from + to + 1);
                self.text[from..end]
                    .trim_matches(['[', ']', '"', '\''])
                    .to_string()
            }
            _ => self.text[from..end].to_string(),
        };
        if name.is_empty() {
            return (None, from);
        }

        let mut next = self.skip(end);
        if self.format == Format::Code && self.text[next..].starts_with("[]") {
            next = self.skip(next + 2);
        }
        match self.at(next) {
            Some(':' | '=') => (Some(name), self.skip(next + 1)),
            // `class Name {`
            Some('{') if !self.text[from..].starts_with(['"', '\'']) => (Some(name), next),
            _ => (None, from),
        }
    }

    fn child<'b>(&self, block: &'b Block, name: &str) -> Option<&'b Node> {
        block
            .nodes
            .iter()
            .rev()
            .find(|node| node.key.as_deref() == Some(name))
            .or_else(|| {
                let position: usize = name.parse().ok()?;
                block.nodes.get(position).filter(|node| node.key.is_none())
            })
    }

    fn text_of(&self, node: &Node) -> String {
        let raw = &self.text[node.span.clone()];
        let Kind::Quoted(quote) = node.kind else {
            return raw.to_string();
        };
        let inner = raw
            .strip_prefix(quote)
            .map(|raw| raw.strip_suffix(quote).unwrap_or(raw))
            .unwrap_or_default();
        if self.format == Format::Code {
            return inner.replace("\"\"", "\"");
        }
        serde_json::from_str(raw).unwrap_or_else(|_| {
            inner
                .replace("\\\"", "\"")
                .replace("\\'", "'")
                .replace("\\\\", "\\")
        })
    }

    fn start(&self) -> usize {
        self.skip(0)
    }
}

/// The reader calls itself for every block, so a file must not be nested without an end.
fn too_deep(text: &str) -> bool {
    let mut depth = 0i32;
    text.chars().any(|c| {
        match c {
            '{' | '[' | '(' => depth += 1,
            '}' | ']' | ')' => depth -= 1,
            _ => {}
        }
        depth > 200
    })
}

/// The place of the options of Palworld in its file.
fn palworld(text: &str) -> Option<Found> {
    lines::find(Format::Ini, text, &PALWORLD.map(String::from))
        .filter(|found| found.text.starts_with('('))
}

pub fn find(format: Format, text: &str, path: Path) -> Option<Found> {
    if too_deep(text) {
        return None;
    }
    if format == Format::Palworld {
        let outer = palworld(text)?;
        let mut found = find_in(format, &text[outer.span.clone()], path)?;
        found.span = found.span.start + outer.span.start..found.span.end + outer.span.start;
        return Some(found);
    }

    find_in(format, text, path)
}

fn find_in(format: Format, text: &str, path: Path) -> Option<Found> {
    let reader = Reader { text, format };
    let mut block = reader.block(reader.start());

    for (depth, name) in path.iter().enumerate() {
        let node = reader.child(&block, name)?;
        if depth + 1 < path.len() {
            if node.kind != Kind::Block {
                return None;
            }
            block = reader.block(node.span.start);
            continue;
        }

        let items = (node.kind == Kind::Block).then(|| {
            let inner = reader.block(node.span.start);
            let simple = inner
                .nodes
                .iter()
                .all(|node| node.key.is_none() && node.kind != Kind::Block);
            simple.then(|| {
                inner
                    .nodes
                    .iter()
                    .map(|node| reader.text_of(node))
                    .collect()
            })
        });
        // A block with names in it is neither a value nor a list.
        let items = match items {
            Some(None) => return None,
            Some(items) => items,
            None => None,
        };
        return Some(Found {
            span: node.span.clone(),
            text: reader.text_of(node),
            quote: match node.kind {
                Kind::Quoted(quote) => Some(quote),
                _ => None,
            },
            items,
        });
    }

    None
}

fn quote(format: Format, text: &str) -> Result<String, WriteError> {
    match format {
        Format::Code => Ok(format!("\"{}\"", text.replace('"', "\"\""))),
        Format::Palworld if text.contains(['"', '\\']) => Err(WriteError::NotAllowed),
        Format::Palworld => Ok(format!("\"{text}\"")),
        _ => serde_json::to_string(text).map_err(|_| WriteError::NotAllowed),
    }
}

fn render(format: Format, value: &Value, before: Option<&Found>) -> Result<String, WriteError> {
    match value {
        Value::List(items) => {
            let brackets = match format {
                Format::Json => ('[', ']'),
                Format::Palworld => ('(', ')'),
                _ => ('{', '}'),
            };
            // Numbers stay numbers if the list had numbers.
            let plain = before
                .and_then(|found| found.items.as_ref())
                .is_some_and(|items| {
                    !items.is_empty() && items.iter().all(|item| super::is_plain(item))
                });
            let items = items
                .iter()
                .map(|item| {
                    if plain && super::is_plain(item) {
                        Ok(item.clone())
                    } else {
                        quote(format, item)
                    }
                })
                .collect::<Result<Vec<_>, _>>()?;
            Ok(format!("{}{}{}", brackets.0, items.join(", "), brackets.1))
        }
        // Palworld writes names of its own without quotes, such as `None`.
        Value::Text(text)
            if format == Format::Palworld
                && before.is_some_and(|found| found.quote.is_none())
                && text.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') =>
        {
            Ok(text.clone())
        }
        _ if typed_quote(value, before) => quote(format, value.as_text()),
        _ => Ok(value.as_text().to_string()),
    }
}

pub fn write(format: Format, text: &str, path: Path, value: &Value) -> Result<String, WriteError> {
    if let Some(found) = find(format, text, path) {
        // A list is not a value and the other way round.
        if found.items.is_some() != matches!(value, Value::List(_)) {
            return Err(WriteError::NotAllowed);
        }
        return Ok(replace(
            text,
            found.span.clone(),
            &render(format, value, Some(&found))?,
        ));
    }

    if too_deep(text) {
        return Err(WriteError::NotAllowed);
    }

    if format == Format::Palworld {
        return match palworld(text) {
            Some(outer) => {
                let inner = insert(format, &text[outer.span.clone()], path, value)?;
                Ok(replace(text, outer.span, &inner))
            }
            None => {
                let [key] = path else {
                    return Err(WriteError::NoPlace);
                };
                let options = format!("({key}={})", render(format, value, None)?);
                lines::write(
                    Format::Ini,
                    text,
                    &PALWORLD.map(String::from),
                    &Value::Plain(options),
                    Default::default(),
                )
            }
        };
    }

    insert(format, text, path, value)
}

fn insert(format: Format, text: &str, path: Path, value: &Value) -> Result<String, WriteError> {
    let reader = Reader { text, format };
    let start = reader.start();
    let whole = !reader.opens(reader.at(start));
    if whole && format == Format::Json {
        return Err(WriteError::NoPlace);
    }

    // Down to the deepest block that exists.
    let mut open = start;
    let mut block = reader.block(start);
    let mut depth = 0;
    while depth + 1 < path.len() {
        let Some(node) = reader.child(&block, &path[depth]) else {
            break;
        };
        if node.kind != Kind::Block {
            return Err(WriteError::NoPlace);
        }
        open = node.span.start;
        block = reader.block(open);
        depth += 1;
    }
    let top = whole && depth == 0;
    // Places in a list have to exist already.
    if path[depth..]
        .iter()
        .any(|name| name.parse::<usize>().is_ok())
        || (!top && reader.at(block.close).is_none())
    {
        return Err(WriteError::NoPlace);
    }

    let mut entry = render(format, value, None)?;
    for (offset, name) in path[depth..].iter().enumerate().rev() {
        let list = offset + depth + 1 == path.len() && matches!(value, Value::List(_));
        entry = match format {
            Format::Json => format!("{}: {entry}", quote(format, name)?),
            Format::Palworld => format!("{name}={entry}"),
            Format::Code if list => format!("{name}[] = {entry}"),
            _ => format!("{name} = {entry}"),
        };
        if offset > 0 {
            entry = match format {
                Format::Palworld => format!("({entry})"),
                _ => format!("{{ {entry} }}"),
            };
        }
    }

    let separator = if format == Format::Code { ";" } else { "," };
    let end = newline(text);

    if top {
        let entry = if format == Format::Code {
            format!("{entry};")
        } else {
            entry
        };
        return Ok(super::insert_line(text, text.len(), &entry));
    }

    let Some((last, followed)) = block.last else {
        let inner = open + 1;
        let one_line = format == Format::Palworld;
        let tail = if format == Format::Code { ";" } else { "" };
        let filled = if one_line {
            entry
        } else {
            let line = text[..open].rfind('\n').map_or(0, |at| at + 1);
            let indent: String = text[line..]
                .chars()
                .take_while(|c| matches!(c, ' ' | '\t'))
                .collect();
            format!("{end}{indent}\t{entry}{tail}{end}{indent}")
        };
        return Ok(replace(text, inner..block.close, &filled));
    };

    // On a line of its own if the entries before are written like that.
    let first = block.nodes.first().map_or(last, |node| node.span.start);
    let line = text[..first].rfind('\n').map_or(0, |at| at + 1);
    let glue = if line > open {
        let indent: String = text[line..]
            .chars()
            .take_while(|c| matches!(c, ' ' | '\t'))
            .collect();
        format!("{end}{indent}")
    } else if format == Format::Palworld {
        String::new()
    } else {
        " ".to_string()
    };

    if followed {
        // Behind the separator, which is the next one after the last entry.
        let at = last
            + text[last..]
                .find([',', ';'])
                .map_or(0, |separator| separator + 1);
        // A comment on the same line still belongs to the entry before.
        let at = if line > open {
            at + text[at..block.close]
                .find('\n')
                .map_or(0, |to| text[at..at + to].trim_end().len())
        } else {
            at
        };
        return Ok(replace(text, at..at, &format!("{glue}{entry}{separator}")));
    }
    let tail = if format == Format::Code { ";" } else { "" };
    Ok(replace(
        text,
        last..last,
        &format!("{separator}{glue}{entry}{tail}"),
    ))
}
