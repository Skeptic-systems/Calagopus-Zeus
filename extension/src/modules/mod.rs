//! Every module only exists in the extensions that need it, see `scripts/packages.mjs`.

#[cfg(feature = "ai")]
pub mod ai;
#[cfg(feature = "theme")]
pub mod appearance;
#[cfg(feature = "theme")]
pub mod avatars;
#[cfg(feature = "sleep")]
pub mod hypnos;
// Hypnos asks it who is playing, also without the extension for games.
#[cfg(any(feature = "games", feature = "sleep"))]
pub mod olympia;
#[cfg(feature = "roles")]
pub mod roles;
#[cfg(feature = "games")]
pub mod schedules;
pub mod updates;
