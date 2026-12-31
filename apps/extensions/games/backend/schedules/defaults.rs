//! Which schedules a server gets. The panel checks and runs them like any other.

use super::chat::Channel;
use crate::modules::olympia::games::Game;
use serde_json::{Value, json};
use shared::models::server_schedule::ExportedServerSchedule;

pub const RESTART: &str = "Default restart";
pub const BACKUP: &str = "Default backup";
/// The backups are kept in a group of this name, so they never push out others.
pub const GROUP: &str = "Default backups";
pub const KEEP: u32 = 5;

/// The hours at which something happens. The players hear about it ten minutes before.
const RESTARTS: &[u32] = &[5, 10];
const BACKUPS: &[u32] = &[0, 3, 6, 9, 12, 15, 18, 21];
/// Worlds that are so big that a backup is felt.
const BIG_BACKUPS: &[u32] = &[5, 17];
const BIG: [&str; 2] = ["ark-sa", "ark-se"];

const MINUTE: u64 = 60 * 1000;

pub fn restarts(game: Option<&Game>) -> Option<&'static [u32]> {
    game.is_some_and(|game| game.id.starts_with("minecraft-"))
        .then_some(RESTARTS)
}

pub fn backups(game: Option<&Game>) -> &'static [u32] {
    match game {
        Some(game) if BIG.contains(&game.id.as_str()) => BIG_BACKUPS,
        _ => BACKUPS,
    }
}

/// Ten minutes before each of these hours.
fn cron(hours: &[u32]) -> String {
    let mut before: Vec<u32> = hours.iter().map(|hour| (hour + 23) % 24).collect();
    before.sort_unstable();
    let before: Vec<String> = before.iter().map(u32::to_string).collect();

    format!("0 50 {} * * *", before.join(","))
}

fn running() -> Value {
    json!({
        "type": "not",
        "condition": { "type": "server_state", "state": "offline" },
    })
}

fn schedule(
    name: &str,
    hours: &[u32],
    condition: Value,
    actions: Vec<Value>,
) -> Result<ExportedServerSchedule, serde_json::Error> {
    let steps: Vec<_> = actions
        .into_iter()
        .enumerate()
        .map(|(index, action)| json!({ "action": action, "order": index + 1 }))
        .collect();

    serde_json::from_value(json!({
        "name": name,
        "enabled": true,
        "triggers": [{ "type": "cron", "schedule": cron(hours) }],
        "condition": condition,
        "steps": steps,
    }))
}

/// The three messages, the last one at the full hour. Without a chat only the time passes.
fn countdown(channel: &Channel, what: &str, now: &str) -> Vec<Value> {
    let sleep = |minutes: u64| json!({ "type": "sleep", "duration": minutes * MINUTE });
    let messages = [
        channel.say(&format!("{what} in 10 minutes.")),
        channel.say(&format!("{what} in 5 minutes.")),
        channel.say(now),
    ];
    let [Some(ten), Some(five), Some(now)] = messages else {
        return vec![sleep(10)];
    };

    vec![ten, sleep(5), five, sleep(5), now]
}

pub fn restart(
    channel: &Channel,
    hours: &[u32],
) -> Result<ExportedServerSchedule, serde_json::Error> {
    let mut actions = countdown(
        channel,
        "The server will restart",
        "The server is restarting now!",
    );
    actions.extend([
        json!({ "type": "sleep", "duration": 5000 }),
        // Somebody may have stopped it in the meantime, and then it should stay off.
        json!({ "type": "if", "condition": running() }),
        json!({ "type": "send_power", "ignore_failure": false, "action": "restart" }),
        json!({ "type": "end_if" }),
    ]);

    schedule(RESTART, hours, running(), actions)
}

/// A game that is off does not change, so its older backups are worth more than new ones. The files
/// of everything else can change at any time.
pub fn backup(
    channel: &Channel,
    hours: &[u32],
    game: bool,
    group: uuid::Uuid,
) -> Result<ExportedServerSchedule, serde_json::Error> {
    let mut actions = countdown(
        channel,
        "The server will make a backup",
        "The server is making a backup now, there may be some lag.",
    );
    actions.push(json!({
        "type": "create_backup",
        "ignore_failure": false,
        "foreground": true,
        "name": null,
        "backup_group_uuid": group,
        "ignored_files": [],
        "output_into": null,
    }));
    let condition = if game {
        running()
    } else {
        json!({ "type": "none" })
    };

    schedule(BACKUP, hours, condition, actions)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modules::olympia::games;

    fn actions(schedule: &ExportedServerSchedule) -> Vec<String> {
        schedule
            .steps
            .iter()
            .map(|step| {
                let action = serde_json::to_value(&step.action).unwrap();
                let text = |key: &str| action[key].as_str().unwrap_or_default().to_string();
                format!("{} {}{}", text("type"), text("command"), action["duration"])
            })
            .collect()
    }

    #[test]
    fn starts_ten_minutes_early() {
        assert_eq!(cron(RESTARTS), "0 50 4,9 * * *");
        assert_eq!(cron(BACKUPS), "0 50 2,5,8,11,14,17,20,23 * * *");
        assert_eq!(cron(BIG_BACKUPS), "0 50 4,16 * * *");
        // A restart in the middle of a backup would break it.
        assert!(RESTARTS.iter().all(|hour| !BACKUPS.contains(hour)));
    }

    #[test]
    fn only_minecraft_restarts() {
        let hours = |id: &str| {
            let game = games::by_id(id);
            (restarts(game).is_some(), backups(game).len())
        };
        assert_eq!(hours("minecraft-java"), (true, 8));
        assert_eq!(hours("minecraft-bedrock"), (true, 8));
        assert_eq!(hours("ark-sa"), (false, 2));
        assert_eq!(hours("ark-se"), (false, 2));
        assert_eq!(hours("palworld"), (false, 8));
        assert_eq!((restarts(None), backups(None).len()), (None, 8));
    }

    #[test]
    fn warns_before_it_restarts() {
        let game = games::by_id("minecraft-java").unwrap();
        let schedule = restart(&Channel::Console(game), RESTARTS).unwrap();
        assert!(shared::utils::validate_data(&schedule).is_ok());
        assert_eq!(
            actions(&schedule),
            [
                "send_command say The server will restart in 10 minutes.null",
                "sleep 300000",
                "send_command say The server will restart in 5 minutes.null",
                "sleep 300000",
                "send_command say The server is restarting now!null",
                "sleep 5000",
                "if null",
                "send_power null",
                "end_if null",
            ]
        );
    }

    #[test]
    fn backs_up_games_without_a_chat_as_well() {
        let schedule = backup(&Channel::None, BACKUPS, true, uuid::Uuid::nil()).unwrap();
        assert!(shared::utils::validate_data(&schedule).is_ok());
        assert_eq!(actions(&schedule), ["sleep 600000", "create_backup null"]);
    }
}
