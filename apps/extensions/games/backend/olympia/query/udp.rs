//! The small protocols: one question, one answer.

use super::{Bytes, PATIENCE, Player, Socket, Status, Target, lossy};
use std::{collections::HashMap, net::IpAddr};

pub async fn quake3(target: &Target) -> Option<Status> {
    let socket = Socket::open(target).await?;
    // Medal of Honor wants to know where a packet goes. Everybody ignores the wrong one.
    socket.send(b"\xff\xff\xff\xff\x02getstatus\n").await?;
    let answer = socket.ask(b"\xff\xff\xff\xffgetstatus\n").await?;
    quake3_status(&answer)
}

pub fn quake3_status(answer: &[u8]) -> Option<Status> {
    let text = lossy(answer.strip_prefix(&[0xff; 4])?);
    let mut lines = text.trim_start_matches(char::is_control).lines();
    if !lines.next()?.starts_with("statusResponse") {
        return None;
    }

    let parts: Vec<&str> = lines.next()?.split('\\').skip(1).collect();
    let rules: HashMap<String, &str> = parts
        .as_chunks::<2>()
        .0
        .iter()
        .map(|[key, value]| (key.to_ascii_lowercase(), *value))
        .collect();
    let rule = |names: &[&str]| {
        names
            .iter()
            .find_map(|name| rules.get(*name))
            .map(|value| value.to_string())
    };

    let mut bots = 0;
    let mut list = Vec::new();
    for line in lines {
        let mut words = line.splitn(3, ' ');
        let score = words.next().and_then(|word| word.parse().ok());
        let ping = words.next().and_then(|word| word.parse().ok());
        let Some(name) = words.next() else { continue };
        // Some games write a team or a number behind the ping.
        let name = name.split_once('"').map_or(name, |(_, name)| name);
        if ping == Some(0) {
            bots += 1;
        }
        list.push(Player {
            score,
            ping,
            ..Player::named(name.trim_end().trim_end_matches('"'))
        });
    }

    Some(Status {
        name: rule(&["sv_hostname", "hostname"]).unwrap_or_default(),
        map: rule(&["mapname"]).unwrap_or_default(),
        version: rule(&["gamename", "version"]).unwrap_or_default(),
        max: rule(&["sv_maxclients", "maxclients"])
            .and_then(|max| max.parse().ok())
            .unwrap_or(0),
        players: list.len() as u32 - bots,
        bots,
        list,
    })
}

pub async fn samp(target: &Target) -> Option<Status> {
    let IpAddr::V4(ip) = target.address().await?.ip() else {
        return None;
    };
    let socket = Socket::open(target).await?;
    let question = |kind: u8| {
        [
            b"SAMP",
            &ip.octets()[..],
            &target.port.to_le_bytes(),
            &[kind],
        ]
        .concat()
    };

    let mut status = samp_status(&socket.ask(&question(b'i')).await?)?;
    if status.players > 0
        && let Some(answer) = socket.ask(&question(b'c')).await
    {
        status.list = samp_players(&answer).unwrap_or_default();
    }
    Some(status)
}

pub fn samp_status(answer: &[u8]) -> Option<Status> {
    let mut bytes = Bytes(answer.strip_prefix(b"SAMP")?);
    if bytes.take(7)?[6] != b'i' {
        return None;
    }
    bytes.u8()?;
    let players = bytes.u16()?.into();
    let max = bytes.u16()?.into();
    let mut text = || {
        let length = bytes.u32()?;
        bytes.take(length as usize).map(lossy)
    };

    Some(Status {
        name: text()?,
        players,
        max,
        // The mode says more about these servers than their only map.
        map: text().unwrap_or_default(),
        ..Default::default()
    })
}

fn samp_players(answer: &[u8]) -> Option<Vec<Player>> {
    let mut bytes = Bytes(answer.get(11..)?);
    let count = bytes.u16()?;
    let mut list = Vec::new();
    for _ in 0..count {
        let length = bytes.u8()?;
        let name = lossy(bytes.take(length.into())?);
        list.push(Player {
            score: bytes.u32().map(|score| score.cast_signed().into()),
            ..Player::named(&name)
        });
    }
    Some(list)
}

pub async fn ase(target: &Target) -> Option<Status> {
    let socket = Socket::open(target).await?;
    ase_status(&socket.ask(b"s").await?)
}

pub fn ase_status(answer: &[u8]) -> Option<Status> {
    let mut bytes = Bytes(answer.strip_prefix(b"EYE1")?);
    // The length counts itself.
    let text = |bytes: &mut Bytes| {
        let length = bytes.u8()?;
        bytes.take(usize::from(length).checked_sub(1)?).map(lossy)
    };

    text(&mut bytes)?;
    text(&mut bytes)?;
    let mut status = Status {
        name: text(&mut bytes)?,
        ..Default::default()
    };
    let mode = text(&mut bytes)?;
    status.map = text(&mut bytes)?;
    if status.map.is_empty() || status.map == "None" {
        status.map = mode;
    }
    status.version = text(&mut bytes)?;
    text(&mut bytes)?;
    status.players = text(&mut bytes)?.parse().ok()?;
    status.max = text(&mut bytes)?.parse().ok()?;

    // Rules in pairs until an empty name, then the players.
    while let Some(rule) = text(&mut bytes)
        && !rule.is_empty()
    {
        text(&mut bytes)?;
    }
    while let Some(flags) = bytes.u8() {
        let mut fields = [const { None }; 6];
        for (bit, field) in fields.iter_mut().enumerate() {
            if flags & (1 << bit) != 0 {
                *field = text(&mut bytes);
            }
        }
        let Some(name) = &fields[0] else { break };
        status.list.push(Player {
            ping: fields[4].as_ref().and_then(|ping| ping.parse().ok()),
            ..Player::named(name)
        });
    }

    Some(status)
}

pub async fn teeworlds(target: &Target) -> Option<Status> {
    let socket = Socket::open(target).await?;
    let mut question = vec![0xff; 10];
    question.extend(b"gie3\0");
    teeworlds_status(&socket.ask(&question).await?)
}

pub fn teeworlds_status(answer: &[u8]) -> Option<Status> {
    let start = answer.windows(4).position(|part| part == b"inf3")? + 4;
    let mut bytes = Bytes(&answer[start..]);
    let mut text = || bytes.text();
    text()?;
    let version = text()?;
    let name = text()?;
    let map = text()?;
    text()?;
    text()?;
    text()?;
    text()?;
    let players = text()?.parse().ok()?;
    let max = text()?.parse().ok()?;
    let mut list = Vec::new();
    while let Some(name) = text() {
        text();
        text();
        let score = text().and_then(|score| score.parse().ok());
        text();
        list.push(Player {
            score,
            ..Player::named(&name)
        });
    }

    Some(Status {
        name,
        players,
        max,
        map,
        version,
        list,
        ..Default::default()
    })
}

pub async fn mumble(target: &Target) -> Option<Status> {
    let socket = Socket::open(target).await?;
    socket.send(&[0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8]).await?;
    let answer = socket.receive(PATIENCE).await?;
    let number = |at: usize| {
        answer
            .get(at..at + 4)
            .map(|b| u32::from_be_bytes([b[0], b[1], b[2], b[3]]))
    };
    if answer.get(4..12)? != [1, 2, 3, 4, 5, 6, 7, 8] {
        return None;
    }

    Some(Status {
        version: format!("{}.{}.{}", answer[1], answer[2], answer[3]),
        players: number(12)?,
        max: number(16)?,
        ..Default::default()
    })
}
