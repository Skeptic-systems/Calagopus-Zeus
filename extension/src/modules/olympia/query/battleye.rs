//! The remote console of BattlEye over UDP, for DayZ and Arma.

use super::{PATIENCE, Target};
use tokio::{net::UdpSocket, time::timeout};

const LOGIN: u8 = 0;
const COMMAND: u8 = 1;

fn crc32(bytes: &[u8]) -> u32 {
    !bytes.iter().fold(!0, |crc, byte| {
        (0..8).fold(crc ^ u32::from(*byte), |crc, _| {
            (crc >> 1) ^ (0xEDB8_8320 & (crc & 1).wrapping_neg())
        })
    })
}

fn packet(kind: u8, content: &[u8]) -> Vec<u8> {
    let mut body = vec![0xFF, kind];
    body.extend(content);
    let mut packet = b"BE".to_vec();
    packet.extend(crc32(&body).to_le_bytes());
    packet.extend(body);

    packet
}

/// The kind of an answer and its content.
fn open(packet: &[u8]) -> Option<(u8, &[u8])> {
    let body = packet.strip_prefix(b"BE")?.get(4..)?;
    match body {
        [0xFF, kind, content @ ..] => Some((*kind, content)),
        _ => None,
    }
}

async fn send(target: &Target, command: &str) -> Option<()> {
    let address = target.address().await?;
    let own = if address.is_ipv4() {
        "0.0.0.0:0"
    } else {
        "[::]:0"
    };
    let socket = UdpSocket::bind(own).await.ok()?;
    socket.connect(address).await.ok()?;

    let mut content = vec![0];
    content.extend(command.as_bytes());
    let password = target.password.as_deref()?.as_bytes();
    let mut buffer = vec![0; 4096];
    for (kind, content) in [(LOGIN, password), (COMMAND, &content)] {
        socket.send(&packet(kind, content)).await.ok()?;
        // In between, the server tells what else is going on.
        let answer = loop {
            let size = socket.recv(&mut buffer).await.ok()?;
            match open(&buffer[..size]) {
                Some((answered, content)) if answered == kind => break content.first().copied(),
                _ => {}
            }
        };
        if kind == LOGIN && answer != Some(1) {
            return None;
        }
    }

    Some(())
}

/// Whether the game took the command.
pub async fn run(target: &Target, command: &str) -> bool {
    matches!(
        timeout(PATIENCE * 2, send(target, command)).await,
        Ok(Some(()))
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn signs_packets() {
        assert_eq!(crc32(b"123456789"), 0xCBF4_3926);
        let packet = packet(LOGIN, b"secret");
        assert_eq!(open(&packet), Some((LOGIN, b"secret".as_slice())));
        assert_eq!(open(b"BE1234"), None);
    }

    #[tokio::test]
    async fn logs_in_and_says_something() {
        let server = UdpSocket::bind("127.0.0.1:0").await.unwrap();
        let port = server.local_addr().unwrap().port();
        let game = tokio::spawn(async move {
            let mut heard = Vec::new();
            let mut buffer = [0; 512];
            while heard.len() < 2 {
                let (size, from) = server.recv_from(&mut buffer).await.unwrap();
                let (kind, content) = open(&buffer[..size]).unwrap();
                heard.push(String::from_utf8_lossy(content).into_owned());
                server.send_to(&packet(2, b"\0noise"), from).await.unwrap();
                let answer = [u8::from(kind == LOGIN && content == b"secret")];
                server.send_to(&packet(kind, &answer), from).await.unwrap();
            }
            heard
        });
        let target = Target {
            host: "127.0.0.1".into(),
            port,
            password: Some("secret".into()),
        };
        assert!(run(&target, "say -1 Hello").await);
        assert_eq!(game.await.unwrap(), ["secret", "\0say -1 Hello"]);
    }
}
