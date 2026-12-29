use super::{Bytes, PATIENCE, Player, Socket, Status, Target};
use std::collections::BTreeMap;

const HEAD: [u8; 4] = [0xff; 4];

pub async fn status(target: &Target) -> Option<Status> {
    let socket = Socket::open(target).await?;
    let question = [&HEAD[..], b"TSource Engine Query\0"].concat();

    let mut answer = exchange(&socket, &question).await?;
    // Newer servers want to know first that the question is not forged.
    for _ in 0..2 {
        let Some(challenge) = answer.strip_prefix(&[0x41]) else {
            break;
        };
        answer = exchange(&socket, &[&question, challenge].concat()).await?;
    }
    let mut status = info(&answer)?;

    if status.players > 0 {
        status.list = players(&socket).await.unwrap_or_default();
    }

    Some(status)
}

async fn players(socket: &Socket) -> Option<Vec<Player>> {
    let mut answer = exchange(socket, &[&HEAD[..], b"U", &HEAD].concat()).await?;
    for _ in 0..2 {
        let Some(challenge) = answer.strip_prefix(&[0x41]) else {
            break;
        };
        answer = exchange(socket, &[&HEAD[..], b"U", challenge].concat()).await?;
    }
    Some(player_list(&answer))
}

/// Sends a question and puts the parts of the answer together. The result starts behind the head.
async fn exchange(socket: &Socket, question: &[u8]) -> Option<Vec<u8>> {
    let first = socket.ask(question).await?;
    if let Some(body) = first.strip_prefix(&HEAD) {
        return Some(body.to_vec());
    }

    let mut parts = BTreeMap::new();
    let mut packet = first;
    loop {
        let (total, number, body) = part(&packet)?;
        parts.insert(number, body);
        if parts.len() >= usize::from(total) {
            break;
        }
        packet = socket.receive(PATIENCE / 2).await?;
    }

    let whole = parts.into_values().flatten().collect::<Vec<_>>();
    Some(
        whole
            .strip_prefix(&HEAD)
            .map(<[u8]>::to_vec)
            .unwrap_or(whole),
    )
}

fn part(packet: &[u8]) -> Option<(u8, u8, Vec<u8>)> {
    let mut bytes = Bytes(packet.strip_prefix(&[0xfe, 0xff, 0xff, 0xff])?);
    let id = bytes.u32()?;
    // Compressed answers only exist in games nobody hosts anymore.
    if id & 0x8000_0000 != 0 {
        return None;
    }
    let total = bytes.u8()?;

    // The engine before Source has both numbers in one byte and nothing else.
    let mut old = Bytes(bytes.0);
    if total & 0x0f >= 2 && (total >> 4) < (total & 0x0f) && {
        let number = old.0.first().copied().unwrap_or(0xff);
        number >= total || (total >> 4 == 0 && old.0.starts_with(&HEAD))
    } {
        return Some((total & 0x0f, total >> 4, old.0.to_vec()));
    }

    let number = old.u8()?;
    old.u16()?;
    (total > 0 && total <= 32 && number < total).then(|| (total, number, old.0.to_vec()))
}

pub fn info(answer: &[u8]) -> Option<Status> {
    let mut bytes = Bytes(answer);
    match bytes.u8()? {
        0x49 => {
            bytes.u8()?;
            let mut status = Status {
                name: bytes.text()?,
                map: bytes.text()?,
                ..Default::default()
            };
            bytes.text()?;
            bytes.text()?;
            bytes.u16()?;
            status.players = bytes.u8()?.into();
            status.max = bytes.u8()?.into();
            status.bots = bytes.u8()?.into();
            bytes.take(4)?;
            status.version = bytes.text().unwrap_or_default();
            if let Some(tags) = keywords(&mut bytes) {
                many_players(&tags, &mut status);
            }
            status.players = status.players.saturating_sub(status.bots);
            Some(status)
        }
        // Half-Life servers of the old kind.
        0x6d => {
            bytes.text()?;
            let mut status = Status {
                name: bytes.text()?,
                map: bytes.text()?,
                ..Default::default()
            };
            bytes.text()?;
            bytes.text()?;
            status.players = bytes.u8()?.into();
            status.max = bytes.u8()?.into();
            Some(status)
        }
        _ => None,
    }
}

fn keywords(bytes: &mut Bytes) -> Option<String> {
    let extra = bytes.u8()?;
    if extra & 0x80 != 0 {
        bytes.u16()?;
    }
    if extra & 0x10 != 0 {
        bytes.take(8)?;
    }
    if extra & 0x40 != 0 {
        bytes.u16()?;
        bytes.text()?;
    }
    if extra & 0x20 == 0 {
        return None;
    }
    bytes.text()
}

/// The numbers of the answer end at 255. Rust writes the real ones into its tags.
fn many_players(tags: &str, status: &mut Status) {
    let number = |name: &str| {
        tags.split(',')
            .find_map(|tag| tag.strip_prefix(name)?.parse::<u32>().ok())
    };
    if let (Some(players), Some(max)) = (number("cp"), number("mp")) {
        status.players = players;
        status.max = max;
        status.bots = 0;
    }
}

pub fn player_list(answer: &[u8]) -> Vec<Player> {
    let mut bytes = Bytes(answer);
    if bytes.u8() != Some(0x44) || bytes.u8().is_none() {
        return Vec::new();
    }

    let mut list = Vec::new();
    while let Some(player) = (|| {
        bytes.u8()?;
        let name = bytes.text()?;
        let score = bytes.u32()?.cast_signed();
        let time = bytes.f32()?;
        Some(Player {
            score: Some(score.into()),
            time: (time.is_finite() && time >= 0.0).then_some(time as u64),
            ..Player::named(&name)
        })
    })() {
        list.push(player);
    }
    list
}
