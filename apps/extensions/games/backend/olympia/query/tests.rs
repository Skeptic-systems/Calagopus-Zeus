use super::*;
use serde_json::json;

#[test]
fn names_are_cleaned() {
    assert_eq!(clean("§aHel§llo\n §r world"), "Hello world");
    assert_eq!(clean("^1Red^7 Baron"), "Red Baron");
    assert_eq!(clean("a\u{202e}b"), "ab");
    assert!(clean(&"x".repeat(5000)).len() < 300);
}

#[test]
fn source_answers() {
    let mut answer = b"\x49\x11Rusty\0Procedural Map\0rust\0Rust\0\0\0".to_vec();
    answer.extend([255, 255, 0, b'd', b'l', 0, 1]);
    answer.extend(b"2511\0\xb1\x5f\x6d12345678mp400,cp287,ptrak,qp0,v2511\0");
    let status = source::info(&answer).unwrap();
    assert_eq!((status.players, status.max), (287, 400));
    assert_eq!(status.map, "Procedural Map");

    let mut answer = b"\x44\x02\0Mira\0".to_vec();
    answer.extend(7u32.to_le_bytes());
    answer.extend(61.5f32.to_le_bytes());
    answer.extend(b"\x01Noah\0\xff\xff\xff\xff");
    answer.extend(f32::NAN.to_le_bytes());
    let list = source::player_list(&answer);
    assert_eq!(list.len(), 2);
    assert_eq!((list[0].score, list[0].time), (Some(7), Some(61)));
    assert_eq!((list[1].score, list[1].time), (Some(-1), None));
}

#[test]
fn minecraft_answers() {
    let status = minecraft::status(&json!({
        "version": { "name": "Paper 1.21.4", "protocol": 769 },
        "players": { "online": 2, "max": 20, "sample": [
            { "name": "mira", "id": "4566e69f-c907-48ee-8d71-d7ba5aa00d20" },
            { "name": "§6Buy VIP", "id": "00000000-0000-0000-0000-000000000000" },
        ] },
        "description": { "text": "", "extra": [ { "text": "A " }, "world" ] },
    }))
    .unwrap();
    assert_eq!(status.name, "A world");
    assert_eq!(status.list, [Player::named("mira")]);

    let names =
        minecraft::names(b"\0\0\0\0\x01splitnum\0\x80\0hostname\0x\0\0\x01player_\0\0a\0b\0\0");
    assert_eq!(names.unwrap(), [Player::named("a"), Player::named("b")]);

    let mut answer = vec![0x1c];
    answer.extend([0; 34]);
    answer.extend(
        b"MCPE;Dedicated Server;800;1.21.80;3;10;13253860892328930865;Bedrock level;Survival;1;",
    );
    let status = minecraft::bedrock_status(&answer).unwrap();
    assert_eq!(
        (status.players, status.max, &*status.map),
        (3, 10, "Bedrock level")
    );
}

#[test]
fn small_protocols() {
    let status = udp::quake3_status(
        b"\xff\xff\xff\xffstatusResponse\n\\sv_hostname\\^1My ^7Server\\mapname\\ut4_turnpike\\sv_maxclients\\16\n5 48 \"^2mira\"\n0 0 \"Bot\"\n",
    )
    .unwrap()
    .finish();
    assert_eq!(
        (&*status.name, status.players, status.bots, status.max),
        ("My Server", 1, 1, 16)
    );
    assert_eq!(
        (&*status.list[0].name, status.list[0].ping),
        ("mira", Some(48))
    );

    let mut answer = b"SAMP\x7f\0\0\x01\x61\x1ei\0\x02\0\x32\0".to_vec();
    for text in ["Los Santos", "Freeroam", "English"] {
        answer.extend((text.len() as u32).to_le_bytes());
        answer.extend(text.as_bytes());
    }
    let status = udp::samp_status(&answer).unwrap();
    assert_eq!(
        (&*status.name, &*status.map, status.players, status.max),
        ("Los Santos", "Freeroam", 2, 50)
    );

    let mut answer = b"EYE1".to_vec();
    let mut text = |value: &str| {
        answer.push(value.len() as u8 + 1);
        answer.extend(value.as_bytes());
    };
    for value in [
        "mta", "22003", "Race", "race", "None", "1.6", "0", "1", "32", "rule", "x", "",
    ] {
        text(value);
    }
    answer.push(0b1_0001);
    for value in ["noah", "33"] {
        answer.push(value.len() as u8 + 1);
        answer.extend(value.as_bytes());
    }
    let status = udp::ase_status(&answer).unwrap();
    assert_eq!((status.players, status.max, &*status.map), (1, 32, "race"));
    assert_eq!(
        (&*status.list[0].name, status.list[0].ping),
        ("noah", Some(33))
    );

    let mut answer = vec![0xff; 10];
    answer.extend(
        b"inf30\x000.6.4\0Tee\0dm1\0DM\0\x30\x001\x008\x001\x008\0nameless\0clan\0-1\x0010\x001\0",
    );
    let status = udp::teeworlds_status(&answer).unwrap();
    assert_eq!((&*status.map, status.players, status.max), ("dm1", 1, 8));
    assert_eq!(status.list[0].score, Some(10));
}

/// Servers are operated by strangers and can answer with anything.
#[test]
fn nonsense_is_no_answer() {
    let mut seed = 7u32;
    for length in 0..3000 {
        let mut bytes: Vec<u8> = (0..length % 97)
            .map(|_| {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                (seed >> 24) as u8
            })
            .collect();
        let head: &[u8] = match length % 7 {
            0 => b"\x49\x11",
            1 => b"\x44\x05",
            2 => b"EYE1",
            3 => b"SAMP\0\0\0\0\0\0i",
            4 => b"\xff\xff\xff\xffstatusResponse\n",
            5 => b"\xff\xff\xff\xffinf3",
            _ => b"\x1c",
        };
        bytes.splice(0..0, head.iter().copied());
        let _ = source::info(&bytes);
        source::player_list(&bytes);
        let _ = udp::ase_status(&bytes);
        let _ = udp::samp_status(&bytes);
        let _ = udp::quake3_status(&bytes);
        let _ = udp::teeworlds_status(&bytes);
        let _ = minecraft::bedrock_status(&bytes);
        let _ = minecraft::names(&bytes);
    }
}
