//! Every decision about a server, without touching anything.
//!
//! The clock of a server only moves while it is certain that nobody plays. Whatever is not certain
//! pauses it, so in doubt a server keeps running.

use super::settings::HypnosSettings;
use chrono::{DateTime, TimeDelta, Utc};
use shared::models::server::AdminApiServerLimits;

/// Packets a second a server receives. Somebody who plays sends more than the lower one all the
/// time, and an empty server gets less than the upper one.
const QUIET: f64 = 1.0;
const LOUD: f64 = 20.0;
/// Many servers download updates when they start, that says nothing about players.
const WARMUP: TimeDelta = TimeDelta::minutes(10);

/// Somebody who starts a sleeping server gets this long to join.
const GRACE_STOP: TimeDelta = TimeDelta::hours(24);
const GRACE_SUSPEND: TimeDelta = TimeDelta::hours(1);
/// A big world may take a while to save.
const STOPPING: TimeDelta = TimeDelta::minutes(10);
/// How long suspending waits for the node to know the size of a server.
const MEASURING: TimeDelta = TimeDelta::days(1);

/// Docker does not accept much less, and 0 would be no limit at all.
const LEAST_MEMORY: i64 = 32;
const LEAST_CPU: i32 = 1;
const MIB: u64 = 1024 * 1024;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Seen {
    /// Not a game, so nobody could play on it.
    NoGame,
    Offline,
    Players(u32),
    /// The game says that nobody is there.
    Empty,
    /// The game says nothing, but nobody talks to it.
    Quiet,
    /// The game says nothing, and somebody talks to it.
    Busy,
    Unclear,
}

impl Seen {
    pub fn name(self) -> &'static str {
        match self {
            Self::NoGame => "no-game",
            Self::Offline => "offline",
            Self::Players(_) => "players",
            Self::Empty => "empty",
            Self::Quiet => "quiet",
            Self::Busy => "busy",
            Self::Unclear => "unclear",
        }
    }

    pub fn active(self) -> bool {
        matches!(self, Self::Players(_) | Self::Busy | Self::NoGame)
    }

    pub fn deserted(self) -> bool {
        matches!(self, Self::Offline | Self::Empty | Self::Quiet)
    }
}

/// `players` is the answer of the game, `rate` the packets a second since the last look.
pub fn judge(players: Option<u32>, rate: Option<f64>, uptime: TimeDelta, traffic: bool) -> Seen {
    match (players, rate) {
        (Some(0), Some(rate)) if rate >= LOUD => Seen::Unclear,
        (Some(0), _) => Seen::Empty,
        (Some(players), _) => Seen::Players(players),
        (None, Some(rate)) if traffic && uptime >= WARMUP => {
            if rate < QUIET {
                Seen::Quiet
            } else {
                Seen::Busy
            }
        }
        (None, _) => Seen::Unclear,
    }
}

/// `None` if the counter started over or does not count at all.
pub fn rate(before: i64, now: i64, elapsed: TimeDelta, uptime: TimeDelta) -> Option<f64> {
    let seconds = elapsed.as_seconds_f64();
    if before <= 0 || now < before || uptime < elapsed || !(20.0..=600.0).contains(&seconds) {
        return None;
    }

    Some((now - before) as f64 / seconds)
}

pub struct Situation {
    pub seen: Seen,
    pub idle: TimeDelta,
    pub uptime: TimeDelta,
    /// When Hypnos stopped the server, if nobody played since.
    pub stopped: Option<DateTime<Utc>>,
    /// Whether the size of the server is known and did not change since the last look.
    pub measured: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    Nothing,
    Stop,
    Suspend,
}

pub fn decide(rules: &HypnosSettings, now: DateTime<Utc>, server: &Situation) -> Action {
    if !server.seen.deserted() {
        return Action::Nothing;
    }
    let after = |days: u32| days > 0 && server.idle >= TimeDelta::days(days.into());
    let running = server.seen != Seen::Offline;
    // Somebody started it after Hypnos had stopped it.
    let restarted = running
        && server.uptime > TimeDelta::zero()
        && server
            .stopped
            .is_some_and(|stopped| now - server.uptime > stopped);
    let stopping = running && !restarted && server.stopped.is_some();
    let had_time = server.stopped.is_some_and(|at| now - at >= STOPPING);

    if after(rules.suspend_days) {
        if restarted && server.uptime < GRACE_SUSPEND {
            return Action::Nothing;
        }
        let late = server.idle >= TimeDelta::days(rules.suspend_days.into()) + MEASURING;
        return match (running, stopping) {
            (false, _) if !rules.shrink || server.measured || late => Action::Suspend,
            (false, _) => Action::Nothing,
            // It does not react, so the node ends it.
            (true, true) if had_time => Action::Suspend,
            (true, true) => Action::Nothing,
            (true, false) => Action::Stop,
        };
    }
    if running && after(rules.stop_days) {
        let wait = (restarted && server.uptime < GRACE_STOP) || (stopping && !had_time);
        return if wait { Action::Nothing } else { Action::Stop };
    }

    Action::Nothing
}

/// The limits of a server that only keeps its files. Limits that are switched off stay like that,
/// except for the disk.
pub fn shrunk(limits: AdminApiServerLimits, disk_bytes: Option<u64>) -> AdminApiServerLimits {
    let used = disk_bytes
        .filter(|bytes| *bytes > 0)
        .and_then(|bytes| i64::try_from(bytes.div_ceil(MIB)).ok());
    let disk = match used {
        Some(used) if limits.disk == 0 || used < limits.disk => used,
        _ => limits.disk,
    };

    AdminApiServerLimits {
        cpu: limits.cpu.min(LEAST_CPU),
        memory: limits.memory.min(LEAST_MEMORY),
        memory_overhead: 0,
        swap: limits.swap.min(0),
        disk,
        ..limits
    }
}

/// Gives back what was taken. A limit an admin has changed in the meantime stays.
pub fn restored(
    current: AdminApiServerLimits,
    before: AdminApiServerLimits,
    after: AdminApiServerLimits,
) -> AdminApiServerLimits {
    macro_rules! pick {
        ($field:ident) => {
            if current.$field == after.$field {
                before.$field
            } else {
                current.$field
            }
        };
    }

    AdminApiServerLimits {
        cpu: pick!(cpu),
        memory: pick!(memory),
        memory_overhead: pick!(memory_overhead),
        swap: pick!(swap),
        disk: pick!(disk),
        ..current
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn minutes(minutes: i64) -> TimeDelta {
        TimeDelta::minutes(minutes)
    }

    #[test]
    fn the_answer_of_the_game_counts_most() {
        let long = minutes(60);
        assert_eq!(judge(Some(3), Some(0.0), long, true), Seen::Players(3));
        assert_eq!(judge(Some(0), Some(2.0), long, true), Seen::Empty);
        assert_eq!(judge(Some(0), None, long, false), Seen::Empty);
        // It hides its players or something else is going on.
        assert_eq!(judge(Some(0), Some(50.0), long, true), Seen::Unclear);
    }

    #[test]
    fn traffic_decides_for_silent_games() {
        let long = minutes(60);
        assert_eq!(judge(None, Some(0.2), long, true), Seen::Quiet);
        assert_eq!(judge(None, Some(1.0), long, true), Seen::Busy);
        assert_eq!(judge(None, Some(0.2), long, false), Seen::Unclear);
        assert_eq!(judge(None, None, long, true), Seen::Unclear);
        // An update is no player.
        assert_eq!(judge(None, Some(900.0), minutes(3), true), Seen::Unclear);
    }

    #[test]
    fn a_rate_needs_a_counter_that_goes_on() {
        let (minute, long) = (minutes(1), minutes(60));
        assert_eq!(rate(100, 160, minute, long), Some(1.0));
        assert_eq!(rate(100, 100, minute, long), Some(0.0));
        assert_eq!(rate(0, 0, minute, long), None);
        assert_eq!(rate(100, 90, minute, long), None);
        assert_eq!(rate(100, 160, minute, TimeDelta::seconds(20)), None);
        assert_eq!(rate(100, 160, TimeDelta::seconds(3), long), None);
        assert_eq!(rate(100, 160, minutes(30), long), None);
    }

    fn server(seen: Seen, days: i64) -> Situation {
        Situation {
            seen,
            idle: TimeDelta::days(days),
            uptime: if seen == Seen::Offline {
                TimeDelta::zero()
            } else {
                TimeDelta::days(30)
            },
            stopped: None,
            measured: true,
        }
    }

    fn ask(server: &Situation) -> Action {
        decide(&HypnosSettings::default(), Utc::now(), server)
    }

    #[test]
    fn stops_after_two_weeks_and_suspends_after_three() {
        assert_eq!(ask(&server(Seen::Empty, 13)), Action::Nothing);
        assert_eq!(ask(&server(Seen::Empty, 14)), Action::Stop);
        assert_eq!(ask(&server(Seen::Quiet, 14)), Action::Stop);
        assert_eq!(ask(&server(Seen::Offline, 14)), Action::Nothing);
        assert_eq!(ask(&server(Seen::Offline, 20)), Action::Nothing);
        assert_eq!(ask(&server(Seen::Offline, 21)), Action::Suspend);
    }

    #[test]
    fn does_nothing_in_doubt() {
        for seen in [Seen::Unclear, Seen::Busy, Seen::Players(1), Seen::NoGame] {
            assert_eq!(ask(&server(seen, 100)), Action::Nothing);
        }
    }

    #[test]
    fn stops_before_it_suspends() {
        let mut running = server(Seen::Empty, 21);
        assert_eq!(ask(&running), Action::Stop);
        running.stopped = Some(Utc::now() - minutes(2));
        assert_eq!(ask(&running), Action::Nothing);
        running.stopped = Some(Utc::now() - minutes(11));
        assert_eq!(ask(&running), Action::Suspend);
    }

    #[test]
    fn who_starts_a_server_gets_time_to_join() {
        let mut started = server(Seen::Empty, 15);
        started.stopped = Some(Utc::now() - TimeDelta::days(1));
        started.uptime = minutes(5);
        assert_eq!(ask(&started), Action::Nothing);
        started.stopped = Some(Utc::now() - TimeDelta::days(3));
        started.uptime = TimeDelta::hours(25);
        assert_eq!(ask(&started), Action::Stop);

        started.idle = TimeDelta::days(21);
        started.uptime = minutes(5);
        assert_eq!(ask(&started), Action::Nothing);
        started.uptime = minutes(61);
        assert_eq!(ask(&started), Action::Stop);
    }

    #[test]
    fn waits_until_the_size_is_known() {
        let mut offline = server(Seen::Offline, 21);
        offline.measured = false;
        assert_eq!(ask(&offline), Action::Nothing);
        offline.idle = TimeDelta::days(22);
        assert_eq!(ask(&offline), Action::Suspend);
    }

    #[test]
    fn zero_days_switches_a_step_off() {
        let ask = |stop_days, suspend_days, seen| {
            let rules = HypnosSettings {
                stop_days,
                suspend_days,
                ..Default::default()
            };
            decide(&rules, Utc::now(), &server(seen, 500))
        };
        assert_eq!(ask(0, 0, Seen::Empty), Action::Nothing);
        assert_eq!(ask(14, 0, Seen::Empty), Action::Stop);
        assert_eq!(ask(14, 0, Seen::Offline), Action::Nothing);
        assert_eq!(ask(0, 21, Seen::Offline), Action::Suspend);
    }

    fn limits(cpu: i32, memory: i64, swap: i64, disk: i64) -> AdminApiServerLimits {
        AdminApiServerLimits {
            cpu,
            memory,
            memory_overhead: 0,
            swap,
            disk,
            io_weight: Some(500),
            bandwidth: None,
        }
    }

    fn numbers(limits: AdminApiServerLimits) -> (i32, i64, i64, i64) {
        (limits.cpu, limits.memory, limits.swap, limits.disk)
    }

    #[test]
    fn a_server_shrinks_to_what_it_uses() {
        let ten = Some(10 * 1024 * MIB);
        let full = limits(400, 8192, 1024, 30 * 1024);
        assert_eq!(numbers(shrunk(full, ten)), (1, 32, 0, 10 * 1024));
        assert_eq!(shrunk(full, Some(10 * 1024 * MIB + 1)).disk, 10 * 1024 + 1);
        // Never more than before, and an unknown size changes nothing.
        assert_eq!(shrunk(full, Some(40 * 1024 * MIB)).disk, 30 * 1024);
        assert_eq!(shrunk(full, Some(0)).disk, 30 * 1024);
        assert_eq!(shrunk(full, None).disk, 30 * 1024);
        assert_eq!(
            numbers(shrunk(limits(0, 0, -1, 0), ten)),
            (0, 0, -1, 10 * 1024)
        );
    }

    #[test]
    fn waking_up_gives_the_limits_back() {
        let before = limits(400, 8192, 1024, 30 * 1024);
        let after = shrunk(before, Some(10 * 1024 * MIB));
        assert_eq!(numbers(restored(after, before, after)), numbers(before));

        let mut changed = after;
        changed.disk = 15 * 1024;
        assert_eq!(restored(changed, before, after).disk, 15 * 1024);
        assert_eq!(restored(changed, before, after).memory, 8192);
    }
}
