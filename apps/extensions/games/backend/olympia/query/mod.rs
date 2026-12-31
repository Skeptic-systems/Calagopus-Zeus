//! Asks a running game server who is playing. Every game speaks one of these protocols, and
//! all of them answer without a login, except Palworld, which wants its admin password.

use serde::{Deserialize, Serialize};
use std::{net::SocketAddr, time::Duration};
use tokio::{net::UdpSocket, time::timeout};

pub mod battleye;
mod http;
mod minecraft;
pub mod rcon;
mod source;
mod udp;

pub use rcon::{Talk, players};

/// One answer has to arrive in this time.
const PATIENCE: Duration = Duration::from_millis(1500);
const MAX_PLAYERS_LISTED: usize = 500;

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum Protocol {
    /// Valve's A2S, which most games on Steam answer.
    Source,
    Minecraft,
    Bedrock,
    Quake3,
    /// SA-MP and open.mp
    Samp,
    /// Multi Theft Auto
    Ase,
    Teeworlds,
    Mumble,
    Fivem,
    Satisfactory,
    Palworld,
    Eco,
    AssettoCorsa,
    Tshock,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Player {
    pub name: String,
    /// For games that kick by number.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    /// Seconds since the player joined.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub time: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub score: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ping: Option<i64>,
}

impl Player {
    fn named(name: &str) -> Self {
        Self {
            name: clean(name),
            ..Default::default()
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Status {
    pub name: String,
    pub players: u32,
    pub max: u32,
    #[serde(default)]
    pub bots: u32,
    #[serde(default)]
    pub map: String,
    #[serde(default)]
    pub version: String,
    /// Fewer names than `players` if the game does not tell all of them.
    #[serde(default)]
    pub list: Vec<Player>,
}

impl Status {
    fn finish(mut self) -> Self {
        self.name = clean(&self.name);
        self.map = clean(&self.map);
        self.version = clean(&self.version);
        self.list.retain(|player| !player.name.is_empty());
        self.list.truncate(MAX_PLAYERS_LISTED);
        self
    }
}

/// Where a server may be reached, and what is needed to get an answer there.
#[derive(Clone, Debug)]
pub struct Target {
    pub host: String,
    pub port: u16,
    pub password: Option<String>,
}

impl Target {
    /// The panel only ever asks addresses an admin has given to the server.
    async fn address(&self) -> Option<SocketAddr> {
        let mut found: Vec<_> = tokio::net::lookup_host((self.host.as_str(), self.port))
            .await
            .ok()?
            .collect();
        found.sort_by_key(SocketAddr::is_ipv6);
        found.into_iter().next()
    }
}

pub async fn ask(protocol: Protocol, target: &Target) -> Option<Status> {
    let status = match protocol {
        Protocol::Source => source::status(target).await,
        Protocol::Minecraft => minecraft::java(target).await,
        Protocol::Bedrock => minecraft::bedrock(target).await,
        Protocol::Quake3 => udp::quake3(target).await,
        Protocol::Samp => udp::samp(target).await,
        Protocol::Ase => udp::ase(target).await,
        Protocol::Teeworlds => udp::teeworlds(target).await,
        Protocol::Mumble => udp::mumble(target).await,
        Protocol::Fivem => http::fivem(target).await,
        Protocol::Satisfactory => http::satisfactory(target).await,
        Protocol::Palworld => http::palworld(target).await,
        Protocol::Eco => http::eco(target).await,
        Protocol::AssettoCorsa => http::assetto_corsa(target).await,
        Protocol::Tshock => http::tshock(target).await,
    }?;

    Some(status.finish())
}

/// Names come from strangers: without colour codes, control characters and endless length.
pub fn clean(text: &str) -> String {
    let mut result = String::new();
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '§' => {
                chars.next();
            }
            '^' if chars.peek().is_some_and(char::is_ascii_digit) => {
                chars.next();
            }
            // Also invisible characters that turn the direction of the text around.
            '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}' => {}
            c if c.is_control() => result.push(' '),
            c => result.push(c),
        }
        if result.len() > 200 {
            break;
        }
    }
    result.split_whitespace().collect::<Vec<_>>().join(" ")
}

struct Socket(UdpSocket);

impl Socket {
    async fn open(target: &Target) -> Option<Self> {
        let address = target.address().await?;
        let local = if address.is_ipv6() {
            "[::]:0"
        } else {
            "0.0.0.0:0"
        };
        let socket = UdpSocket::bind(local).await.ok()?;
        // Connected, so answers of anybody else never arrive.
        socket.connect(address).await.ok()?;
        Some(Self(socket))
    }

    async fn send(&self, packet: &[u8]) -> Option<()> {
        self.0.send(packet).await.ok().map(|_| ())
    }

    async fn receive(&self, patience: Duration) -> Option<Vec<u8>> {
        let mut buffer = vec![0; 65536];
        let length = timeout(patience, self.0.recv(&mut buffer))
            .await
            .ok()?
            .ok()?;
        buffer.truncate(length);
        Some(buffer)
    }

    /// UDP loses packets, so a question is asked twice before giving up.
    async fn ask(&self, packet: &[u8]) -> Option<Vec<u8>> {
        for _ in 0..2 {
            self.send(packet).await?;
            if let Some(answer) = self.receive(PATIENCE / 2).await {
                return Some(answer);
            }
        }
        None
    }
}

/// Reads an answer from front to back and ends quietly where the answer ends.
struct Bytes<'a>(&'a [u8]);

impl<'a> Bytes<'a> {
    fn take(&mut self, count: usize) -> Option<&'a [u8]> {
        let (head, rest) = self.0.split_at_checked(count)?;
        self.0 = rest;
        Some(head)
    }

    fn u8(&mut self) -> Option<u8> {
        self.take(1).map(|bytes| bytes[0])
    }

    fn u16(&mut self) -> Option<u16> {
        self.take(2).map(|b| u16::from_le_bytes([b[0], b[1]]))
    }

    fn u32(&mut self) -> Option<u32> {
        self.take(4)
            .map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]]))
    }

    fn f32(&mut self) -> Option<f32> {
        self.u32().map(f32::from_bits)
    }

    /// A text that ends with a zero.
    fn text(&mut self) -> Option<String> {
        let end = self.0.iter().position(|byte| *byte == 0)?;
        let text = lossy(self.take(end)?);
        self.take(1)?;
        Some(text)
    }
}

/// Old games answer in Latin-1.
fn lossy(bytes: &[u8]) -> String {
    super::format::encoding::decode(bytes).0
}

#[cfg(test)]
mod tests;
