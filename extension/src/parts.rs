//! Which parts of Zeus are in use. The installer asks for them and writes the answer down here,
//! next to the data of the panel. Without that file everything is on.

use std::{path::PathBuf, sync::LazyLock};

/// A folder the host can see as well, both in a container and without one.
pub static FOLDER: LazyLock<PathBuf> = LazyLock::new(|| {
    std::env::var_os("ZEUS_DIR").map_or_else(|| "/var/lib/calagopus/zeus".into(), PathBuf::from)
});

const NAMES: [&str; 4] = ["theme", "ai", "games", "sleep"];

static CHOSEN: LazyLock<Vec<&'static str>> = LazyLock::new(|| {
    read(
        std::fs::read_to_string(FOLDER.join("parts"))
            .ok()
            .as_deref(),
    )
});

fn read(text: Option<&str>) -> Vec<&'static str> {
    NAMES
        .into_iter()
        .filter(|name| text.is_none_or(|text| text.split_whitespace().any(|part| part == *name)))
        .collect()
}

pub fn chosen() -> &'static [&'static str] {
    &CHOSEN
}

pub fn has(part: &str) -> bool {
    CHOSEN.contains(&part)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn everything_is_on_until_somebody_chose() {
        assert_eq!(read(None), NAMES);
        assert_eq!(read(Some("games\ntheme other")), ["theme", "games"]);
        assert!(read(Some("")).is_empty());
    }
}
