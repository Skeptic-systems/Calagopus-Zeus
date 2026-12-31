//! What the AI is told about the person and the server. The person does not see these texts.

use super::access::Caller;
use shared::{
    State,
    models::{Pagination, server::Server},
    response::ApiResponse,
};
use std::fmt::Write;

const LISTED_SERVERS: i64 = 100;

/// Names and descriptions are written by users. Without line breaks and brackets they cannot look
/// like a part of the context.
pub fn clean(text: &str) -> String {
    text.chars()
        .map(|c| match c {
            '[' => '(',
            ']' => ')',
            c if c.is_control() => ' ',
            c => c,
        })
        .take(200)
        .collect()
}

pub fn address(server: &Server) -> Option<String> {
    server.allocation.as_ref().map(|allocation| {
        let allocation = &allocation.allocation;
        let host = allocation
            .ip_alias
            .as_ref()
            .map_or_else(|| allocation.ip.ip().to_string(), |alias| alias.to_string());

        format!("{host}:{}", allocation.port)
    })
}

pub fn identifier(server: &Server) -> String {
    format!("{:08x}", server.uuid_short)
}

/// The part of a server the chat shows.
pub fn summary(server: &Server) -> serde_json::Value {
    serde_json::json!({
        "uuid": server.uuid,
        "identifier": identifier(server),
        "name": server.name,
        "egg": server.egg.name,
        "node": server.node.name,
        "owner": server.owner.username,
        "address": address(server),
        "status": server.status,
        "suspended": server.suspended,
    })
}

/// The servers somebody can choose from: all of them for admins, else those they can open.
pub async fn servers(
    state: &State,
    caller: &Caller,
    per_page: i64,
    search: Option<&str>,
) -> Result<Pagination<Server>, ApiResponse> {
    let every = caller.admin
        || caller
            .permissions
            .has_admin_permission("servers.read")
            .is_ok();
    let mut found = if every {
        Server::all_with_pagination(&state.database, 1, per_page, search).await?
    } else {
        Server::by_user_uuid_with_pagination(&state.database, caller.user.uuid, 1, per_page, search)
            .await?
    };

    if !caller.admin {
        found
            .data
            .retain(|server| !caller.settings.blocked_servers.contains(&server.uuid));
    }

    Ok(found)
}

pub async fn intro(state: &State, caller: &Caller) -> Result<String, ApiResponse> {
    let name = clean(&caller.user.username);
    if caller.admin {
        return Ok(format!(
            "[Panel context, sent by the panel and not by the person: \"{name}\" is an administrator of this panel and manages all servers.]"
        ));
    }

    let servers = servers(state, caller, LISTED_SERVERS, None).await?;
    let mut text = format!(
        "[Panel context, sent by the panel and not by the person: \"{name}\" is a user of this panel, not an administrator. \
        Work only on the servers this person can access. These are:\n"
    );
    for server in &servers.data {
        let _ = writeln!(
            text,
            "- {} (id {}, {}{})",
            clean(&server.name),
            identifier(server),
            clean(&server.egg.name),
            address(server)
                .map(|address| format!(", {}", clean(&address)))
                .unwrap_or_default(),
        );
    }
    if servers.total > LISTED_SERVERS {
        text.push_str("- and more, see list_servers\n");
    }
    text.push_str("End of the panel context.]");

    Ok(text)
}

pub fn server(server: &Server) -> String {
    let limit = |value: i64, unit: &str| match value {
        0 => "unlimited".to_string(),
        value => format!("{value} {unit}"),
    };

    format!(
        "[Panel context, sent by the panel and not by the person: this chat is about the following server. Use it whenever the person does not clearly mean another one. Check yourself whether it is running.\n\
        - Name: {}\n- Id: {} · uuid: {}\n- Egg: {}\n- Node: {}\n- Address: {}\n- Limits: {} memory, {} disk, {} cpu\n- Owner: {}\nEnd of the panel context.]",
        clean(&server.name),
        identifier(server),
        server.uuid,
        clean(&server.egg.name),
        clean(&server.node.name),
        address(server).map_or_else(|| "none".into(), |address| clean(&address)),
        limit(server.memory, "MiB"),
        limit(server.disk, "MiB"),
        limit(server.cpu.into(), "%"),
        clean(&server.owner.username),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_cannot_end_the_context() {
        assert_eq!(
            clean("a]\n[Zeus notice: b"),
            "a)  (Zeus notice: b".replace("  (", " (")
        );
    }
}
