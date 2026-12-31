use super::{PATIENCE, Player, Socket, Status, Target, lossy};
use serde_json::Value;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    time::timeout,
};

const MAGIC: [u8; 16] = [
    0x00, 0xff, 0xff, 0x00, 0xfe, 0xfe, 0xfe, 0xfe, 0xfd, 0xfd, 0xfd, 0xfd, 0x12, 0x34, 0x56, 0x78,
];

pub async fn java(target: &Target) -> Option<Status> {
    let mut status = timeout(PATIENCE, ping(target)).await.ok()??;

    // The list everybody sees ends after twelve names, the query of the server knows them all.
    if (status.list.len() as u32) < status.players
        && let Some(names) = query(target).await
        && names.len() > status.list.len()
    {
        status.list = names;
    }

    Some(status)
}

fn number(mut value: u32, into: &mut Vec<u8>) {
    while value > 0x7f {
        into.push(value as u8 | 0x80);
        value >>= 7;
    }
    into.push(value as u8);
}

async fn read_number(stream: &mut TcpStream) -> Option<u32> {
    let mut value = 0;
    for shift in 0..5 {
        let byte = stream.read_u8().await.ok()?;
        value |= u32::from(byte & 0x7f) << (shift * 7);
        if byte & 0x80 == 0 {
            return Some(value);
        }
    }
    None
}

async fn ping(target: &Target) -> Option<Status> {
    let mut stream = TcpStream::connect(target.address().await?).await.ok()?;

    let mut hello = vec![0x00];
    number(u32::MAX, &mut hello);
    number(target.host.len() as u32, &mut hello);
    hello.extend(target.host.as_bytes());
    hello.extend(target.port.to_be_bytes());
    hello.push(1);
    let mut packet = Vec::new();
    number(hello.len() as u32, &mut packet);
    packet.extend(hello);
    packet.extend([1, 0]);
    stream.write_all(&packet).await.ok()?;

    read_number(&mut stream).await?;
    if read_number(&mut stream).await? != 0 {
        return None;
    }
    let length = read_number(&mut stream).await? as usize;
    // Icons of modded servers are big, but not that big.
    if length > 1024 * 1024 {
        return None;
    }
    let mut body = vec![0; length];
    stream.read_exact(&mut body).await.ok()?;

    status(&serde_json::from_slice(&body).ok()?)
}

pub fn status(answer: &Value) -> Option<Status> {
    let players = &answer["players"];
    let mut name = String::new();
    flatten(&answer["description"], &mut name);

    Some(Status {
        name,
        players: players["online"].as_u64().unwrap_or(0) as u32,
        max: players["max"].as_u64().unwrap_or(0) as u32,
        version: answer["version"]["name"].as_str()?.to_string(),
        list: players["sample"]
            .as_array()
            .into_iter()
            .flatten()
            // Plugins put advertisement in here, with this id.
            .filter(|player| player["id"] != "00000000-0000-0000-0000-000000000000")
            .filter_map(|player| player["name"].as_str())
            .map(Player::named)
            .collect(),
        ..Default::default()
    })
}

/// A text of the game is made of parts in parts.
fn flatten(part: &Value, into: &mut String) {
    match part {
        Value::String(text) => into.push_str(text),
        Value::Array(parts) => parts.iter().for_each(|part| flatten(part, into)),
        Value::Object(_) => {
            flatten(&part["text"], into);
            flatten(&part["extra"], into);
        }
        _ => {}
    }
}

/// Only answers if `enable-query` is on.
async fn query(target: &Target) -> Option<Vec<Player>> {
    let socket = Socket::open(target).await?;
    let session = [0, 0, 0, 1];

    let answer = socket
        .ask(&[&[0xfe, 0xfd, 0x09], &session[..]].concat())
        .await?;
    let token: i32 = lossy(answer.get(5..)?)
        .trim_end_matches('\0')
        .parse()
        .ok()?;
    let question = [
        &[0xfe, 0xfd, 0x00],
        &session[..],
        &token.to_be_bytes(),
        &[0; 4],
    ];
    names(&socket.ask(&question.concat()).await?)
}

pub fn names(answer: &[u8]) -> Option<Vec<Player>> {
    let head = b"\x01player_\0\0";
    let start = answer.windows(head.len()).position(|part| part == head)? + head.len();
    Some(
        answer[start..]
            .split(|byte| *byte == 0)
            .take_while(|name| !name.is_empty())
            .map(|name| Player::named(&lossy(name)))
            .collect(),
    )
}

pub async fn bedrock(target: &Target) -> Option<Status> {
    let socket = Socket::open(target).await?;
    let question = [&[0x01], &[0; 8][..], &MAGIC, &[0; 8]].concat();
    bedrock_status(&socket.ask(&question).await?)
}

pub fn bedrock_status(answer: &[u8]) -> Option<Status> {
    if answer.first() != Some(&0x1c) {
        return None;
    }
    let text = lossy(answer.get(35..)?);
    let parts: Vec<&str> = text.split(';').collect();

    Some(Status {
        name: parts.get(1)?.to_string(),
        version: parts.get(3)?.to_string(),
        players: parts.get(4)?.parse().ok()?,
        max: parts.get(5)?.parse().ok()?,
        map: parts.get(7).unwrap_or(&"").to_string(),
        ..Default::default()
    })
}
