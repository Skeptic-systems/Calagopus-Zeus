//! Formats with one value per line.

use super::{
    Format, Found, Path, Style, Value, WriteError, each_line, insert_line, newline, replace,
    typed_quote,
};

const SETTERS: [&str; 6] = ["set", "seta", "sets", "setr", "setu", "+set"];

struct Entry<'a> {
    key: &'a str,
    /// Where the value starts in the line, after the separator and its spaces.
    value: usize,
}

fn is_comment(format: Format, line: &str) -> bool {
    match format {
        Format::Properties => line.starts_with(['#', '!']),
        Format::Toml => line.starts_with('#'),
        Format::Ini => line.starts_with([';', '#']),
        _ => line.starts_with(['#', ';']) || line.starts_with("//"),
    }
}

fn entry(format: Format, line: &str) -> Option<Entry<'_>> {
    let body = line.trim_start();
    if body.is_empty() || is_comment(format, body) {
        return None;
    }
    let start = line.len() - body.len();

    if format == Format::Cvar {
        let word = |from: usize| -> Option<(&str, usize)> {
            let rest = &line[from..];
            let rest = &rest[rest.len() - rest.trim_start().len()..];
            let at = line.len() - rest.len();
            let end = rest.find(char::is_whitespace).unwrap_or(rest.len());
            (end > 0).then_some((&rest[..end], at + end))
        };
        let (mut key, mut end) = word(start)?;
        if SETTERS.contains(&key.to_ascii_lowercase().as_str()) {
            (key, end) = word(end)?;
        }
        let rest = &line[end..];
        return Some(Entry {
            key: key.trim_matches('"'),
            value: line.len() - rest.trim_start().len(),
        });
    }

    let at = match format {
        Format::Properties | Format::KeyValue => body.find(['=', ':']),
        _ => body.find('='),
    }?;
    let rest = &body[at + 1..];

    Some(Entry {
        key: body[..at].trim().trim_matches('"'),
        value: line.len() - rest.trim_start().len(),
    })
}

fn section(line: &str) -> Option<&str> {
    let line = line.trim();
    let end = line.rfind(']')?;
    line.starts_with('[')
        .then(|| line[1..end].trim_matches(['[', ']', ' ']))
}

/// Length of the value at the start of `rest`, its text and its quotes.
fn value(format: Format, rest: &str) -> (usize, String, Option<char>) {
    if format == Format::Properties {
        return (rest.len(), unescape(rest), None);
    }

    let quote = rest
        .chars()
        .next()
        .filter(|c| *c == '"' || (*c == '\'' && format == Format::Toml));
    if let Some(quote) = quote {
        let mut escaped = false;
        let end = rest[1..].char_indices().find(|(_, c)| {
            let ends = *c == quote && !escaped;
            escaped = format == Format::Toml && quote == '"' && *c == '\\' && !escaped;
            ends
        });
        if let Some((end, _)) = end {
            let text = &rest[1..=end];
            let text = if format == Format::Toml && quote == '"' {
                serde_json::from_str(&rest[..end + 2]).unwrap_or_else(|_| text.to_string())
            } else {
                text.to_string()
            };
            return (end + 2, text, Some(quote));
        }
    }

    let comment = match format {
        Format::Toml => rest.find('#'),
        Format::Ini => rest.find(" ;").or_else(|| rest.find("\t;")),
        Format::Cvar => rest.find(" //").or_else(|| rest.find("\t//")),
        _ => None,
    };
    let text = rest[..comment.unwrap_or(rest.len())].trim_end();
    (text.len(), text.to_string(), None)
}

fn same_key(format: Format, a: &str, b: &str) -> bool {
    match format {
        Format::Ini | Format::Cvar => a.eq_ignore_ascii_case(b),
        _ => a == b,
    }
}

/// The section a path names, if the format has sections at all.
fn split<'a>(format: Format, path: Path<'a>) -> Option<(Option<String>, &'a str)> {
    let (key, parents) = path.split_last()?;
    let parent = match (format, parents) {
        (Format::Toml, _) => Some(parents.join(".")),
        (Format::Ini, []) => None,
        (Format::Ini, _) => Some(parents.join("/")),
        _ => None,
    };
    Some((parent, key))
}

pub fn find(format: Format, text: &str, path: Path) -> Option<Found> {
    let (wanted, key) = split(format, path)?;
    let mut current = String::new();
    let mut last = None;

    for (start, line) in each_line(text) {
        if matches!(format, Format::Ini | Format::Toml)
            && let Some(name) = section(line)
        {
            current = name.to_string();
            continue;
        }
        if wanted
            .as_ref()
            .is_some_and(|wanted| !wanted.eq_ignore_ascii_case(&current))
        {
            continue;
        }
        let Some(entry) = entry(format, line).filter(|entry| same_key(format, entry.key, key))
        else {
            continue;
        };

        let (length, text, quote) = value(format, &line[entry.value..]);
        let from = start + entry.value;
        // The last one counts, that is how all of these games read their files.
        last = Some(Found {
            span: from..from + length,
            text,
            quote,
            items: None,
        });
    }

    last
}

pub fn write(
    format: Format,
    text: &str,
    path: Path,
    value: &Value,
    style: Style,
) -> Result<String, WriteError> {
    let found = find(format, text, path);
    let (wanted, key) = split(format, path).ok_or(WriteError::NoPlace)?;
    let rendered = render(format, value, found.as_ref(), style)?;

    if let Some(found) = found {
        // `key` without anything after it has no space yet.
        let glued = format == Format::Cvar
            && text[..found.span.start]
                .chars()
                .next_back()
                .is_some_and(|c| !c.is_whitespace());
        let rendered = if glued {
            format!(" {rendered}")
        } else {
            rendered
        };
        return Ok(replace(text, found.span, &rendered));
    }

    let line = match format {
        Format::Cvar if style.prefix.is_empty() => format!("{key} {rendered}"),
        Format::Cvar => format!("{} {key} {rendered}", style.prefix),
        Format::Toml => format!("{key} = {rendered}"),
        _ => format!("{key}{}{rendered}", separator(format, text)),
    };

    let Some(wanted) = wanted else {
        if format == Format::Ini && text.lines().any(|line| section(line).is_some()) {
            return Err(WriteError::NoPlace);
        }
        return Ok(insert_line(text, text.len(), &line));
    };

    // Behind the last entry of the section, so that the empty line before the next one stays.
    let mut current = String::new();
    let mut place = wanted.is_empty().then_some(0);
    for (start, content) in each_line(text) {
        let end = start
            + text[start..]
                .find('\n')
                .map_or(text.len() - start, |at| at + 1);
        if let Some(name) = section(content) {
            current = name.to_string();
            if wanted.eq_ignore_ascii_case(&current) {
                place = Some(end);
            }
        } else if wanted.eq_ignore_ascii_case(&current) && !content.trim().is_empty() {
            place = Some(end);
        }
    }

    Ok(match place {
        Some(place) => insert_line(text, place, &line),
        None => {
            let end = newline(text);
            let gap = if text.trim().is_empty() { "" } else { end };
            insert_line(text, text.len(), &format!("{gap}[{wanted}]{end}{line}"))
        }
    })
}

/// New entries look like the ones that are already there.
fn separator(format: Format, text: &str) -> &'static str {
    let sample = text.lines().find_map(|line| {
        let entry = entry(format, line)?;
        let after = line.find(entry.key)? + entry.key.len();
        Some(line[after..entry.value].trim_start_matches('"'))
    });
    match sample {
        Some(sample) if sample.contains('=') && sample.contains(' ') => " = ",
        Some(sample) if sample.contains(':') => ": ",
        _ => "=",
    }
}

fn render(
    format: Format,
    value: &Value,
    before: Option<&Found>,
    style: Style,
) -> Result<String, WriteError> {
    if matches!(value, Value::List(_)) {
        return Err(WriteError::NotAllowed);
    }
    let text = value.as_text();

    if format == Format::Properties {
        return Ok(escape(text));
    }

    let quoted = match format {
        Format::Toml => typed_quote(value, before),
        Format::Cvar => match style.quote {
            Some(false) => before.is_some_and(|before| before.quote.is_some()),
            _ => {
                before.is_some_and(|before| before.quote.is_some())
                    || matches!(value, Value::Text(_)) && !super::is_plain(text)
                    || text.is_empty()
            }
        },
        _ => before.map_or_else(
            || style.quote == Some(true) && matches!(value, Value::Text(_)),
            |before| before.quote.is_some(),
        ),
    };

    if !quoted {
        return Ok(text.to_string());
    }
    if format == Format::Toml {
        return serde_json::to_string(text).map_err(|_| WriteError::NotAllowed);
    }
    if text.contains('"') {
        return Err(WriteError::NotAllowed);
    }
    Ok(format!("\"{text}\""))
}

fn unescape(text: &str) -> String {
    let mut result = String::with_capacity(text.len());
    let mut wide: Vec<u16> = Vec::new();
    let mut chars = text.chars();

    while let Some(c) = chars.next() {
        let next = if c == '\\' { chars.next() } else { None };
        if next == Some('u') {
            let code: String = chars.by_ref().take(4).collect();
            if let Ok(unit) = u16::from_str_radix(&code, 16) {
                wide.push(unit);
            }
            continue;
        }
        if !wide.is_empty() {
            result.push_str(&String::from_utf16_lossy(&std::mem::take(&mut wide)));
        }
        match next {
            None if c == '\\' => {}
            None => result.push(c),
            Some('n') => result.push('\n'),
            Some('t') => result.push('\t'),
            Some('r') => result.push('\r'),
            Some('f') => result.push('\u{c}'),
            Some(other) => result.push(other),
        }
    }
    result.push_str(&String::from_utf16_lossy(&wide));

    result
}

fn escape(text: &str) -> String {
    let mut result = String::with_capacity(text.len());
    for (index, c) in text.chars().enumerate() {
        match c {
            '\\' => result.push_str("\\\\"),
            '\n' => result.push_str("\\n"),
            ' ' if index == 0 => result.push_str("\\ "),
            ' '..='~' => result.push(c),
            _ => {
                for unit in c.encode_utf16(&mut [0; 2]) {
                    result.push_str(&format!("\\u{unit:04X}"));
                }
            }
        }
    }
    result
}
