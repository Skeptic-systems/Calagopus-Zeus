//! Cargo only knows about Rust files, but the descriptions of the games are built in as well.

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed=src/modules/olympia/games");
}
