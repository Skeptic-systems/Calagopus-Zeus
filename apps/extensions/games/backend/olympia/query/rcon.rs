//! Valve's remote console over TCP, for games that only tell there who is playing.

use super::{PATIENCE, Player, Target};
use serde::Deserialize;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    time::timeout,
};

/// How a game writes its list of players.
#[derive(Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Talk {
    Ark,
    Palworld,
}

const LOGIN: i32 = 3;
const COMMAND: i32 = 2;
const MAX_PACKET: usize = 64 * 1024;

fn packet(id: i32, kind: i32, text: &str) -> Vec<u8> {
    let length = text.len() as i32 + 10;
    let mut packet = Vec::with_capacity(text.len() + 14);
    packet.extend(length.to_le_bytes());
    packet.extend(id.to_le_bytes());
    packet.extend(kind.to_le_bytes());
    packet.extend(text.as_bytes());
    packet.extend([0, 0]);
    packet
}

async fn receive(stream: &mut TcpStream) -> Option<(i32, i32, String)> {
    let length = usize::try_from(stream.read_i32_le().await.ok()?).ok()?;
    if !(10..=MAX_PACKET).contains(&length) {
        return None;
    }
    let mut body = vec![0; length];
    stream.read_exact(&mut body).await.ok()?;
    let number = |at: usize| Some(i32::from_le_bytes(body.get(at..at + 4)?.try_into().ok()?));
    let text = super::lossy(&body[8..length - 2]);

    Some((number(0)?, number(4)?, text))
}

async fn send(target: &Target, command: &str) -> Option<TcpStream> {
    let mut stream = TcpStream::connect(target.address().await?).await.ok()?;
    stream
        .write_all(&packet(1, LOGIN, target.password.as_deref()?))
        .await
        .ok()?;
    loop {
        // Before the real answer some games send an empty one.
        match receive(&mut stream).await? {
            (-1, ..) => return None,
            (_, COMMAND, _) => break,
            _ => {}
        }
    }
    stream.write_all(&packet(2, COMMAND, command)).await.ok()?;

    Some(stream)
}

/// Whether the game took the command. Some games never answer one like this.
pub async fn run(target: &Target, command: &str) -> bool {
    let Ok(Some(mut stream)) = timeout(PATIENCE * 2, send(target, command)).await else {
        return false;
    };
    // Others forget the command if nobody waits for the answer.
    let _ = timeout(PATIENCE, receive(&mut stream)).await;

    true
}

async fn ask(target: &Target, command: &str) -> Option<String> {
    let mut stream = send(target, command).await?;
    loop {
        let (id, _, text) = receive(&mut stream).await?;
        // ARK sends this whenever it likes.
        if id == 2 && text.trim() != "Keep Alive" {
            return Some(text);
        }
    }
}

/// `0. Mira, 76561198000000001`
fn ark(text: &str) -> Vec<Player> {
    text.lines()
        .filter_map(|line| {
            let (number, rest) = line.trim().split_once(". ")?;
            number.parse::<u32>().ok()?;
            let (name, id) = rest.rsplit_once(',')?;
            Some(Player {
                id: Some(id.trim().to_string()).filter(|id| !id.is_empty()),
                ..Player::named(name)
            })
        })
        .collect()
}

/// `name,playeruid,steamid` and a line for everybody.
fn palworld(text: &str) -> Vec<Player> {
    text.lines()
        .skip(1)
        .filter_map(|line| {
            let mut parts = line.trim().rsplitn(3, ',');
            let (id, _, name) = (parts.next()?, parts.next()?, parts.next()?);
            Some(Player {
                id: Some(id.trim().to_string()).filter(|id| !id.is_empty()),
                ..Player::named(name)
            })
        })
        .collect()
}

pub async fn players(talk: Talk, target: &Target) -> Option<Vec<Player>> {
    let command = match talk {
        Talk::Ark => "ListPlayers",
        Talk::Palworld => "ShowPlayers",
    };
    let text = timeout(PATIENCE * 2, ask(target, command)).await.ok()??;

    match talk {
        // Anything else would be an error and not an empty server.
        Talk::Ark if text.contains("No Players") => Some(Vec::new()),
        Talk::Ark => Some(ark(&text)).filter(|list| !list.is_empty()),
        Talk::Palworld => text.starts_with("name,").then(|| palworld(&text)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::net::TcpListener;

    fn short(list: &[Player]) -> Vec<(&str, &str)> {
        list.iter()
            .map(|p| (p.name.as_str(), p.id.as_deref().unwrap_or("")))
            .collect()
    }

    #[test]
    fn reads_the_lists_of_the_games() {
        let list = ark("0. Mira, 76561198000000001 \n1. a, b. c, 0002abc9 \n");
        assert_eq!(
            short(&list),
            [("Mira", "76561198000000001"), ("a, b. c", "0002abc9")]
        );
        let list = palworld("name,playeruid,steamid\nMira,123,steam_765\nx,y,9,steam_1\n");
        assert_eq!(short(&list), [("Mira", "steam_765"), ("x,y", "steam_1")]);
    }

    #[tokio::test]
    async fn logs_in_and_asks() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        tokio::spawn(async move {
            loop {
                let (mut stream, _) = listener.accept().await.unwrap();
                let (id, kind, text) = receive(&mut stream).await.unwrap();
                assert_eq!(kind, LOGIN);
                stream.write_all(&packet(id, 0, "")).await.unwrap();
                if text != "secret" {
                    stream.write_all(&packet(-1, COMMAND, "")).await.unwrap();
                    continue;
                }
                stream.write_all(&packet(id, COMMAND, "")).await.unwrap();
                let (id, _, text) = receive(&mut stream).await.unwrap();
                assert_eq!(text, "ListPlayers");
                stream.write_all(&packet(0, 0, "Keep Alive")).await.unwrap();
                stream
                    .write_all(&packet(id, 0, "\n0. Mira, 7656 \n "))
                    .await
                    .unwrap();
            }
        });
        let target = |password: &str| Target {
            host: "127.0.0.1".into(),
            port,
            password: Some(password.into()),
        };
        let list = players(Talk::Ark, &target("secret")).await.unwrap();
        assert_eq!(short(&list), [("Mira", "7656")]);
        assert_eq!(players(Talk::Ark, &target("wrong")).await, None);
    }
}
