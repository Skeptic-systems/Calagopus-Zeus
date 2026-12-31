//! YAML as games write it: nested maps with plain values, and lists of maps.

use super::{
    Found, Path, Value, WriteError, each_line, insert_line, is_plain, replace, typed_quote,
};

struct Level {
    indent: usize,
    key: String,
    /// The position in a list instead of a name.
    item: bool,
}

struct Line {
    path: Vec<String>,
    indent: usize,
    /// Start of the line behind this one.
    next: usize,
    /// The place of what comes after the colon.
    value: usize,
    end: usize,
}

fn split_key(body: &str) -> Option<(String, usize)> {
    let quote = body.chars().next().filter(|c| matches!(c, '"' | '\''));
    if let Some(quote) = quote {
        let end = body[1..].find(quote)? + 1;
        let rest = body[end + 1..].trim_start();
        return rest
            .starts_with(':')
            .then(|| (body[1..end].to_string(), body.len() - rest.len() + 1));
    }
    let at = body
        .match_indices(':')
        .map(|(at, _)| at)
        .find(|at| body[at + 1..].is_empty() || body[at + 1..].starts_with([' ', '\t']))?;
    Some((body[..at].trim().to_string(), at + 1))
}

fn walk(text: &str) -> Vec<Line> {
    let mut stack: Vec<Level> = Vec::new();
    let mut result = Vec::new();
    // Texts over several lines can contain anything.
    let mut block: Option<usize> = None;

    for (start, line) in each_line(text) {
        let mut body = line.trim_start();
        let mut indent = line.len() - body.len();
        if body.is_empty() || body.starts_with('#') || body.starts_with("---") {
            continue;
        }
        if block.is_some_and(|parent| indent > parent) {
            continue;
        }
        block = None;

        while body == "-" || body.starts_with("- ") {
            let mut position = 0;
            while let Some(top) = stack.last() {
                if top.indent > indent || (top.indent == indent && top.item) {
                    if top.indent == indent {
                        position = top.key.parse::<usize>().map_or(0, |last| last + 1);
                    }
                    stack.pop();
                } else {
                    break;
                }
            }
            stack.push(Level {
                indent,
                key: position.to_string(),
                item: true,
            });
            let rest = body[1..].trim_start();
            indent += body.len() - rest.len();
            body = rest;
        }

        let Some((key, value)) = split_key(body) else {
            continue;
        };
        while stack.last().is_some_and(|top| top.indent >= indent) {
            stack.pop();
        }
        stack.push(Level {
            indent,
            key,
            item: false,
        });

        let rest = &body[value..];
        if rest.trim_start().starts_with(['|', '>']) {
            block = Some(indent);
        }
        let end = start + line.len();
        result.push(Line {
            path: stack.iter().map(|level| level.key.clone()).collect(),
            indent,
            next: end + text[end..].find('\n').map_or(text.len() - end, |at| at + 1),
            value: end - rest.trim_start().len(),
            end,
        });
    }

    result
}

fn scalar(rest: &str) -> Option<(usize, String, Option<char>)> {
    match rest.chars().next() {
        Some('"') => {
            let mut escaped = false;
            let (end, _) = rest[1..].char_indices().find(|(_, c)| {
                let ends = *c == '"' && !escaped;
                escaped = *c == '\\' && !escaped;
                ends
            })?;
            let raw = &rest[..end + 2];
            let text = serde_json::from_str(raw).unwrap_or_else(|_| rest[1..=end].to_string());
            Some((end + 2, text, Some('"')))
        }
        Some('\'') => {
            let mut at = 1;
            loop {
                at += rest[at..].find('\'')?;
                if !rest[at + 1..].starts_with('\'') {
                    break;
                }
                at += 2;
            }
            Some((at + 1, rest[1..at].replace("''", "'"), Some('\'')))
        }
        Some('|' | '>' | '&' | '*' | '!' | '{' | '[') => None,
        _ => {
            let end = if rest.starts_with('#') {
                0
            } else {
                rest.find(" #").unwrap_or(rest.len())
            };
            let text = rest[..end].trim_end();
            Some((text.len(), text.to_string(), None))
        }
    }
}

pub fn find(text: &str, path: Path) -> Option<Found> {
    let lines = walk(text);
    let at = lines.iter().position(|line| line.path == path)?;
    // A key with keys below it is not a value.
    if lines
        .get(at + 1)
        .is_some_and(|next| next.path.len() > path.len() && next.path.starts_with(path))
    {
        return None;
    }

    let line = &lines[at];
    let (length, text, quote) = scalar(&text[line.value..line.end])?;
    Some(Found {
        span: line.value..line.value + length,
        text,
        quote,
        items: None,
    })
}

fn render(value: &Value, before: Option<&Found>) -> Result<String, WriteError> {
    let text = value.as_text();
    if matches!(value, Value::List(_)) {
        return Err(WriteError::NotAllowed);
    }
    let simple = !text.is_empty()
        && !is_plain(text)
        && !matches!(
            text.to_ascii_lowercase().as_str(),
            "yes" | "no" | "on" | "off" | "~"
        )
        && text
            .chars()
            .all(|c| c.is_alphanumeric() || matches!(c, ' ' | '_' | '.' | '/'))
        && text.trim() == text;

    if before.is_some_and(|found| found.quote == Some('"')) {
        return serde_json::to_string(text).map_err(|_| WriteError::NotAllowed);
    }
    let quoted = before.is_some_and(|found| found.quote.is_some())
        || matches!(value, Value::Text(_)) && !simple && typed_quote(value, before);
    Ok(if quoted {
        format!("'{}'", text.replace('\'', "''"))
    } else {
        text.to_string()
    })
}

pub fn write(text: &str, path: Path, value: &Value) -> Result<String, WriteError> {
    if let Some(found) = find(text, path) {
        let rendered = render(value, Some(&found))?;
        // `key:` without a value has no space yet.
        let glued = text[..found.span.start].ends_with(':');
        let rendered = if glued {
            format!(" {rendered}")
        } else {
            rendered
        };
        return Ok(replace(text, found.span, &rendered));
    }

    let rendered = render(value, None)?;
    let lines = walk(text);
    if lines.iter().any(|line| line.path == path) || path.is_empty() {
        return Err(WriteError::NoPlace);
    }

    // The deepest map on the way that exists.
    let known = (1..path.len()).rev().find_map(|depth| {
        lines
            .iter()
            .position(|line| line.path == path[..depth])
            .map(|at| (depth, at))
    });
    let (depth, place, mut indent) = match known {
        Some((depth, at)) => {
            let parent = &lines[at];
            let child = lines
                .get(at + 1)
                .filter(|next| next.path.len() == depth + 1 && next.path.starts_with(&parent.path));
            // `key: value` cannot get children.
            if child.is_none() && !text[parent.value..parent.end].trim().is_empty() {
                return Err(WriteError::NoPlace);
            }
            (
                depth,
                parent.next,
                child.map_or(parent.indent + 2, |child| child.indent),
            )
        }
        None => (0, text.len(), 0),
    };
    if path[depth..].iter().any(|key| key.parse::<usize>().is_ok()) {
        return Err(WriteError::NoPlace);
    }

    let mut block = Vec::new();
    for (offset, key) in path[depth..].iter().enumerate() {
        let last = depth + offset + 1 == path.len();
        block.push(format!(
            "{}{key}:{}",
            " ".repeat(indent),
            if last {
                format!(" {rendered}")
            } else {
                String::new()
            }
        ));
        indent += 2;
    }
    Ok(insert_line(text, place, &block.join(super::newline(text))))
}
