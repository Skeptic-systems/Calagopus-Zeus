//! XML. The last part of a path is an `@attribute`, or else the text of the element itself.

use super::{Found, Path, Value, WriteError, newline, replace};
use std::ops::Range;

struct Tag<'a> {
    name: &'a str,
    /// From `<` to behind `>`.
    span: Range<usize>,
    attributes: Vec<(&'a str, Range<usize>)>,
    kind: Kind,
}

#[derive(PartialEq, Clone, Copy)]
enum Kind {
    Open,
    Close,
    Single,
}

fn tags(text: &str) -> Vec<Tag<'_>> {
    let mut result = Vec::new();
    let mut at = 0;

    while let Some(offset) = text[at..].find('<') {
        let start = at + offset;
        let rest = &text[start..];
        let special = [
            ("<!--", "-->"),
            ("<![CDATA[", "]]>"),
            ("<?", "?>"),
            ("<!", ">"),
        ]
        .into_iter()
        .find(|(open, _)| rest.starts_with(open));
        if let Some((_, close)) = special {
            at = start + rest.find(close).map_or(rest.len(), |end| end + close.len());
            continue;
        }

        let mut quote = None;
        let end = rest.char_indices().find(|(_, c)| {
            match quote {
                Some(open) if *c == open => quote = None,
                None if matches!(c, '"' | '\'') => quote = Some(*c),
                None if *c == '>' => return true,
                _ => {}
            }
            false
        });
        let Some((end, _)) = end else { break };
        let inner = &rest[1..end];
        let kind = if inner.starts_with('/') {
            Kind::Close
        } else if inner.ends_with('/') {
            Kind::Single
        } else {
            Kind::Open
        };
        let name = inner
            .trim_start_matches('/')
            .split(|c: char| c.is_whitespace() || c == '/')
            .next()
            .unwrap_or_default();

        result.push(Tag {
            name,
            span: start..start + end + 1,
            attributes: attributes(inner, start + 1),
            kind,
        });
        at = start + end + 1;
    }

    result
}

fn attributes(inner: &str, offset: usize) -> Vec<(&str, Range<usize>)> {
    let mut result = Vec::new();
    let mut at = inner.find(char::is_whitespace).unwrap_or(inner.len());

    while let Some(equals) = inner[at..].find('=') {
        let name = inner[at..at + equals].trim();
        let rest = &inner[at + equals + 1..];
        let open = at + equals + 1 + (rest.len() - rest.trim_start().len());
        let Some(quote) = inner[open..]
            .chars()
            .next()
            .filter(|c| matches!(c, '"' | '\''))
        else {
            break;
        };
        let Some(length) = inner[open + 1..].find(quote) else {
            break;
        };
        result.push((name, offset + open + 1..offset + open + 1 + length));
        at = open + length + 2;
    }

    result
}

/// `property[name=ServerName]`
fn matches(text: &str, tag: &Tag, segment: &str) -> bool {
    let Some((name, filter)) = segment.split_once('[') else {
        return tag.name == segment;
    };
    let (key, value) = filter
        .trim_end_matches(']')
        .split_once('=')
        .unwrap_or_default();
    tag.name == name
        && tag
            .attributes
            .iter()
            .any(|(name, span)| *name == key && unescape(&text[span.clone()]) == value)
}

struct Place {
    /// How many parts of the path exist.
    depth: usize,
    /// The deepest element of the path that exists: its tag and where it is closed.
    tag: usize,
    close: Option<usize>,
}

fn locate(text: &str, tags: &[Tag], elements: Path) -> Option<Place> {
    let mut best: Option<Place> = None;
    // How deep the reader is, and how much of that belongs to the path.
    let (mut level, mut depth) = (0, 0);
    let mut open: Vec<(usize, usize)> = Vec::new();

    for (index, tag) in tags.iter().enumerate() {
        if tag.kind == Kind::Close {
            level = usize::saturating_sub(level, 1);
            if depth > level {
                depth = level;
                if let Some((opened, at)) = open.pop()
                    && let Some(best) = &mut best
                    && best.tag == opened
                    && best.depth == at
                {
                    best.close = Some(tag.span.start);
                }
            }
            continue;
        }

        if depth == level && depth < elements.len() && matches(text, tag, &elements[depth]) {
            let deeper = best.as_ref().is_none_or(|best| depth + 1 > best.depth);
            if deeper {
                best = Some(Place {
                    depth: depth + 1,
                    tag: index,
                    close: None,
                });
            }
            if tag.kind == Kind::Open {
                depth += 1;
                open.push((index, depth));
            }
        }
        if tag.kind == Kind::Open {
            level += 1;
        }
    }

    best
}

fn split(path: Path<'_>) -> (Path<'_>, Option<&str>) {
    match path.split_last() {
        Some((last, elements)) if last.starts_with('@') => (elements, Some(&last[1..])),
        _ => (path, None),
    }
}

pub fn find(text: &str, path: Path) -> Option<Found> {
    let tags = tags(text);
    let (elements, attribute) = split(path);
    let place = locate(text, &tags, elements).filter(|place| place.depth == elements.len())?;
    let tag = &tags[place.tag];

    let span = match attribute {
        Some(attribute) => tag
            .attributes
            .iter()
            .find(|(name, _)| *name == attribute)
            .map(|(_, span)| span.clone())?,
        None if tag.kind == Kind::Single => tag.span.end..tag.span.end,
        None => {
            let close = place.close?;
            // An element with others inside is not a value.
            if text[tag.span.end..close].contains('<') {
                return None;
            }
            tag.span.end..close
        }
    };

    Some(Found {
        text: unescape(text[span.clone()].trim()),
        span,
        quote: None,
        items: None,
    })
}

pub fn write(text: &str, path: Path, value: &Value) -> Result<String, WriteError> {
    if matches!(value, Value::List(_)) {
        return Err(WriteError::NotAllowed);
    }
    let rendered = escape(value.as_text());
    let tags = tags(text);
    let (elements, attribute) = split(path);
    let place = locate(text, &tags, elements).ok_or(WriteError::NoPlace)?;
    let tag = &tags[place.tag];

    if place.depth == elements.len() {
        if let Some(found) = find(text, path)
            && !(attribute.is_none() && tag.kind == Kind::Single)
        {
            return Ok(replace(text, found.span, &rendered));
        }
        let end = tag.span.end;
        return match attribute {
            Some(attribute) => {
                let at = end - if tag.kind == Kind::Single { 2 } else { 1 };
                let at = text[..at].trim_end().len();
                Ok(replace(
                    text,
                    at..at,
                    &format!(" {attribute}=\"{rendered}\""),
                ))
            }
            // `<Name />` becomes `<Name>value</Name>`
            None if tag.kind == Kind::Single => {
                let at = text[..end - 2].trim_end().len();
                Ok(replace(
                    text,
                    at..end,
                    &format!(">{rendered}</{}>", tag.name),
                ))
            }
            None => Err(WriteError::NoPlace),
        };
    }

    // Only one level can be missing, everything else is a file of something else.
    if place.depth + 1 != elements.len() {
        return Err(WriteError::NoPlace);
    }
    let close = place.close.ok_or(WriteError::NoPlace)?;
    let segment = &elements[place.depth];
    let (name, filter) = segment.split_once('[').unwrap_or((segment, ""));
    let filter = filter
        .trim_end_matches(']')
        .split_once('=')
        .map(|(key, value)| format!(" {key}=\"{}\"", escape(value)))
        .unwrap_or_default();
    let element = match attribute {
        Some(attribute) => format!("<{name}{filter} {attribute}=\"{rendered}\" />"),
        None => format!("<{name}{filter}>{rendered}</{name}>"),
    };

    // On a line of its own, a step deeper than the closing tag.
    let line = text[..close].rfind('\n').map_or(0, |at| at + 1);
    let indent = &text[line..close];
    if !indent.trim().is_empty() {
        return Ok(replace(text, close..close, &element));
    }
    let step = if indent.contains('\t') || indent.is_empty() {
        "\t"
    } else {
        "  "
    };
    Ok(replace(
        text,
        line..line,
        &format!("{indent}{step}{element}{}", newline(text)),
    ))
}

fn unescape(text: &str) -> String {
    if !text.contains('&') {
        return text.to_string();
    }
    text.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}
