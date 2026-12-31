//! Finds out what a Minecraft server runs, which decides which plugins and mods work on it.

use std::cmp::Ordering;

/// The loaders of Modrinth a server understands, the exact one first.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Loaders {
    pub plugins: Vec<&'static str>,
    pub mods: Vec<&'static str>,
}

const FOLIA: &[&str] = &["folia"];
const PURPUR: &[&str] = &["purpur", "paper", "spigot", "bukkit"];
const PAPER: &[&str] = &["paper", "spigot", "bukkit"];
const SPIGOT: &[&str] = &["spigot", "bukkit"];
const BUKKIT: &[&str] = &["bukkit"];

fn plugins_by_name(egg: &str) -> &'static [&'static str] {
    let has = |names: &[&str]| names.iter().any(|name| egg.contains(name));
    if has(&["folia", "canvas"]) {
        FOLIA
    } else if has(&["purpur"]) {
        PURPUR
    } else if has(&["paper", "pufferfish", "leaf", "leaves"]) {
        PAPER
    } else if has(&["spigot"]) {
        SPIGOT
    } else if has(&["bukkit"]) {
        BUKKIT
    } else {
        &[]
    }
}

fn mods_by_name(egg: &str) -> &'static [&'static str] {
    let egg = egg.replace("curseforge", "");
    if egg.contains("neoforge") {
        &["neoforge"]
    } else if egg.contains("sponge") {
        &["sponge"]
    } else if egg.contains("forge") {
        &["forge"]
    } else if egg.contains("quilt") {
        &["quilt", "fabric"]
    } else if egg.contains("fabric") {
        &["fabric"]
    } else {
        &[]
    }
}

/// `root` and `libraries` are the names in the folder of the server and in `libraries/net`. What
/// is there counts more than the name of the egg, since a server can be changed by hand.
pub fn detect(egg: &str, root: &[&str], libraries: &[&str]) -> Loaders {
    let egg = egg.to_lowercase();
    let has = |name: &str| root.contains(&name);
    let starts = |name: &str| root.iter().any(|entry| entry.starts_with(name));

    let by_name = plugins_by_name(&egg);
    let plugins = if has("purpur.yml") {
        PURPUR
    } else if has("spigot.yml") || has("bukkit.yml") {
        match by_name {
            // Paper has kept its own file in a folder for years, so the name decides.
            [] | ["bukkit"] if has("paper.yml") || has("version_history.json") => PAPER,
            [] if has("spigot.yml") => SPIGOT,
            [] => BUKKIT,
            known => known,
        }
    } else {
        by_name
    };

    let mods: &[&str] = if has(".quilt") || starts("quilt-server") {
        &["quilt", "fabric"]
    } else if has(".fabric") || starts("fabric-server") {
        &["fabric"]
    } else if libraries.contains(&"neoforged") {
        &["neoforge"]
    } else if libraries.contains(&"minecraftforge") || starts("forge-") {
        &["forge"]
    } else {
        mods_by_name(&egg)
    };

    Loaders {
        plugins: plugins.to_vec(),
        mods: mods.to_vec(),
    }
}

/// `1.21.8` or `26.1`, not `latest` and not a snapshot.
pub fn is_version(text: &str) -> bool {
    let parts: Vec<_> = text.split('.').collect();
    (2..=3).contains(&parts.len())
        && parts
            .iter()
            .all(|part| (1..=3).contains(&part.len()) && part.bytes().all(|b| b.is_ascii_digit()))
}

/// Paper writes down what it runs: `"currentVersion":"1.21.8-60-29c8822 (MC: 1.21.8)"`.
pub fn in_history(text: &str) -> Option<String> {
    let history: serde_json::Value = serde_json::from_str(text).ok()?;
    let current = history["currentVersion"].as_str()?;
    let version = match current.split_once("MC: ") {
        Some((_, rest)) => rest.trim_end_matches(')'),
        None => current.split('-').next()?,
    };
    is_version(version).then(|| version.to_string())
}

pub fn newer(a: &str, b: &str) -> Ordering {
    let numbers = |text: &str| -> Vec<u32> {
        text.split('.')
            .filter_map(|part| part.parse().ok())
            .collect()
    };
    numbers(a).cmp(&numbers(b))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_what_a_server_runs() {
        let paper = detect("Paper", &["plugins", "bukkit.yml", "spigot.yml"], &[]);
        assert_eq!(
            paper,
            Loaders {
                plugins: PAPER.to_vec(),
                mods: vec![]
            }
        );
        assert_eq!(detect("Paper", &[], &[]).plugins, PAPER);
        assert_eq!(
            detect("Vanilla Minecraft", &["world"], &[]),
            Loaders::default()
        );
        assert_eq!(detect("NeoForge", &[], &[]).mods, ["neoforge"]);
        assert_eq!(detect("CurseForge Generic", &[], &[]).mods, [""; 0]);
        assert_eq!(
            detect("CurseForge Generic", &["mods"], &["minecraftforge"]).mods,
            ["forge"]
        );
        assert_eq!(
            detect("Modrinth Generic", &[".fabric", "mods"], &[]).mods,
            ["fabric"]
        );
        assert_eq!(
            detect(
                "Vanilla",
                &["bukkit.yml", "spigot.yml", "version_history.json"],
                &[]
            )
            .plugins,
            PAPER
        );
        // Both at once
        let hybrid = detect(
            "Arclight",
            &["bukkit.yml", "spigot.yml", "mods"],
            &["minecraftforge"],
        );
        assert_eq!(
            (hybrid.plugins, hybrid.mods),
            (SPIGOT.to_vec(), vec!["forge"])
        );
    }

    #[test]
    fn reads_versions() {
        assert_eq!(
            in_history(r#"{"currentVersion":"1.21.8-60-29c8822 (MC: 1.21.8)"}"#).as_deref(),
            Some("1.21.8")
        );
        assert_eq!(
            in_history(r#"{"currentVersion":"26.1.2-12-abc"}"#).as_deref(),
            Some("26.1.2")
        );
        assert_eq!(in_history("{}"), None);
        for bad in ["latest", "1", "1.21-pre1", "24w14a", "", "1..2", "1.2.3.4"] {
            assert!(!is_version(bad), "{bad}");
        }
        assert_eq!(newer("1.21.10", "1.21.8"), Ordering::Greater);
        assert_eq!(newer("26.1", "1.21.8"), Ordering::Greater);
    }
}
