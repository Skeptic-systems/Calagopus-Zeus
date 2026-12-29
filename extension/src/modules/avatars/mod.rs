//! Pictures from Gravatar for users without one of their own. The panel loads them itself, so
//! browsers never talk to Gravatar and nobody sees the email hash of somebody else.

use sha2::{Digest, Sha256};
use std::time::Duration;

pub mod routes;

const GRAVATAR: &str = "https://gravatar.com/avatar";
const MAX_PICTURE: usize = 512 * 1024;

fn hash(email: &str) -> String {
    Sha256::digest(email.trim().to_lowercase().as_bytes())
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

/// Decided by the content, so that nothing but a picture can ever be delivered.
fn content_type(data: &[u8]) -> Option<&'static str> {
    match data {
        [0x89, b'P', b'N', b'G', ..] => Some("image/png"),
        [0xFF, 0xD8, 0xFF, ..] => Some("image/jpeg"),
        [b'G', b'I', b'F', b'8', ..] => Some("image/gif"),
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => Some("image/webp"),
        _ => None,
    }
}

/// `None` if there is no picture for this address.
async fn fetch(client: &reqwest::Client, hash: &str) -> Result<Option<Vec<u8>>, anyhow::Error> {
    let mut response = client
        .get(format!("{GRAVATAR}/{hash}?s=256&r=g&d=404"))
        .timeout(Duration::from_secs(5))
        .send()
        .await?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    response = response.error_for_status()?;

    let mut data = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        anyhow::ensure!(
            data.len() + chunk.len() <= MAX_PICTURE,
            "the picture is too big"
        );
        data.extend_from_slice(&chunk);
    }

    Ok(content_type(&data).is_some().then_some(data))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_ignores_case_and_spaces() {
        // The example of the Gravatar documentation.
        let expected = "84059b07d4be67b806386c0aad8070a23f18836bbaae342275dc0a83414c32ee";
        assert_eq!(hash(" MyEmailAddress@example.com "), expected);
        assert_eq!(hash("myemailaddress@example.com"), expected);
    }

    #[test]
    fn only_pictures_are_delivered() {
        assert_eq!(content_type(b"\x89PNG\r\n"), Some("image/png"));
        assert_eq!(content_type(b"RIFF1234WEBPVP8 "), Some("image/webp"));
        assert_eq!(content_type(b"<svg onload=alert(1)>"), None);
        assert_eq!(content_type(b""), None);
    }
}
