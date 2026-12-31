//! The service that `install.sh` sets up when the panel runs without a container. It starts as soon
//! as the file `update` appears and writes its progress into `status.json`.

use super::routes::Progress;
use std::{path::PathBuf, sync::LazyLock};

/// Next to the data of the panel, where the host can see it as well.
static FOLDER: LazyLock<PathBuf> = LazyLock::new(|| {
    std::env::var_os("ZEUS_DIR").map_or_else(|| "/var/lib/calagopus/zeus".into(), PathBuf::from)
});

pub fn is_there() -> bool {
    FOLDER.join("host").is_file()
}

pub fn progress() -> Option<Progress> {
    // Asked for, but not picked up yet.
    if FOLDER.join("update").exists() {
        return Some(Progress::running("queued"));
    }

    serde_json::from_slice(&std::fs::read(FOLDER.join("status.json")).ok()?).ok()
}

pub fn start() -> std::io::Result<()> {
    std::fs::write(FOLDER.join("update"), "")
}
