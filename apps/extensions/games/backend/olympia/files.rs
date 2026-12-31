//! Reads and writes the files of a server through Wings, with the same checks and the same
//! entries in the activity log as the file manager of the panel.

use super::{
    egg,
    format::encoding::{self, Encoding},
    games::OneOrMany,
    store::{Package, Shape},
};
use axum::http::StatusCode;
use compact_str::CompactString;
use shared::{
    ApiError, State,
    models::server::{Server, ServerActivityLogger},
    response::ApiResponse,
};
use std::{collections::HashMap, io::Cursor, path::Path};
use tokio::io::AsyncReadExt;
use wings_api::{
    DirectoryEntry, ServerState,
    client::{ApiHttpError, WingsClient},
};

pub struct Content {
    pub path: String,
    pub text: String,
    pub encoding: Encoding,
}

fn refused(status: StatusCode, err: wings_api::ApiError) -> ApiResponse {
    ApiResponse::new_serialized(ApiError::new_wings_value(err)).with_status(status)
}

/// `None` if the file does not exist or this person may not see it.
async fn read_one(
    state: &State,
    server: &Server,
    path: &str,
) -> Result<Option<Content>, ApiResponse> {
    let mut server = server.clone();
    if server.is_ignored(path, false) {
        return Ok(None);
    }

    let max_size = state
        .settings
        .get_as(|settings| settings.server.max_file_manager_view_size)
        .await?;
    let answer = server
        .node
        .api_client(&state.database)
        .await?
        .get_servers_server_files_contents(
            server.uuid,
            &wings_api::servers_server_files_contents::get::Query {
                file: Some(path.into()),
                max_size: Some(max_size),
                ignored: server.subuser_ignored_files.clone(),
                ..Default::default()
            },
        )
        .await;
    let reader = match answer {
        Ok(reader) => reader,
        // Wings says the second one for folders and the like.
        Err(ApiHttpError::Http(StatusCode::NOT_FOUND | StatusCode::EXPECTATION_FAILED, _)) => {
            return Ok(None);
        }
        Err(ApiHttpError::Http(status @ StatusCode::PAYLOAD_TOO_LARGE, err)) => {
            return Err(refused(status, err));
        }
        Err(err) => return Err(err.into()),
    };

    let mut bytes = Vec::new();
    reader
        .take(max_size as u64)
        .read_to_end(&mut bytes)
        .await
        .map_err(anyhow::Error::from)?;
    let (text, encoding) = encoding::decode(&bytes);

    Ok(Some(Content {
        path: path.into(),
        text,
        encoding,
    }))
}

/// All places a file may be at, with the variables of the server filled in.
pub fn places(path: &OneOrMany, variables: &HashMap<String, String>) -> Vec<String> {
    path.as_slice()
        .iter()
        .filter_map(|path| egg::fill(path, variables))
        .collect()
}

/// The first of the files that exists.
pub async fn read(
    state: &State,
    server: &Server,
    places: &[String],
) -> Result<Option<Content>, ApiResponse> {
    for path in places {
        if let Some(content) = read_one(state, server, path).await? {
            return Ok(Some(content));
        }
    }

    Ok(None)
}

pub async fn write(
    state: &State,
    server: &Server,
    user: uuid::Uuid,
    logger: &ServerActivityLogger,
    content: &Content,
) -> Result<(), ApiResponse> {
    let mut server = server.clone();
    if server.is_ignored(&content.path, false) {
        return Err(ApiResponse::error("file not found").with_status(StatusCode::NOT_FOUND));
    }
    let Some(bytes) = encoding::encode(&content.text, content.encoding) else {
        return Err(ApiResponse::error("the file cannot hold these characters")
            .with_status(StatusCode::BAD_REQUEST));
    };

    let written = server
        .node
        .api_client(&state.database)
        .await?
        .post_servers_server_files_write(
            server.uuid,
            wings_api::client::AsyncRequestReader::new(Cursor::new(bytes)),
            &wings_api::servers_server_files_write::post::Query {
                file: Some(content.path.as_str().into()),
                user: Some(user),
                ignored: server.subuser_ignored_files.clone(),
                ..Default::default()
            },
        )
        .await;
    let revision_id = match written {
        Ok(answer) => answer.revision_id,
        Err(ApiHttpError::Http(
            status @ (StatusCode::NOT_FOUND | StatusCode::EXPECTATION_FAILED),
            err,
        )) => return Err(refused(status, err)),
        Err(err) => return Err(err.into()),
    };

    logger
        .log(
            "server:file.write",
            serde_json::json!({ "file": content.path, "revision_id": revision_id }),
        )
        .await;

    Ok(())
}

/// Types a command into the console. `false` if the server is off.
pub async fn command(
    state: &State,
    server: &Server,
    logger: &ServerActivityLogger,
    command: String,
) -> Result<bool, ApiResponse> {
    let sent = server
        .node
        .api_client(&state.database)
        .await?
        .post_servers_server_commands(
            server.uuid,
            &wings_api::servers_server_commands::post::RequestBody {
                commands: vec![command.as_str().into()],
            },
        )
        .await;
    match sent {
        Ok(_) => {}
        Err(ApiHttpError::Http(StatusCode::EXPECTATION_FAILED, _)) => return Ok(false),
        Err(err) => return Err(err.into()),
    }

    logger
        .log(
            "server:console.command",
            serde_json::json!({ "command": command }),
        )
        .await;

    Ok(true)
}

/// What is in a folder, `None` if it does not exist or this person may not see it.
pub async fn list(
    state: &State,
    server: &Server,
    folder: &str,
) -> Result<Option<Vec<DirectoryEntry>>, ApiResponse> {
    let answer = server
        .node
        .api_client(&state.database)
        .await?
        .get_servers_server_files_list(
            server.uuid,
            &wings_api::servers_server_files_list::get::Query {
                directory: Some(folder.into()),
                ignored: server.subuser_ignored_files.clone(),
                ..Default::default()
            },
        )
        .await;

    match answer {
        Ok(answer) => Ok(Some(answer.entries)),
        Err(ApiHttpError::Http(StatusCode::NOT_FOUND | StatusCode::EXPECTATION_FAILED, _)) => {
            Ok(None)
        }
        Err(err) => Err(err.into()),
    }
}

/// The SHA-1 of files in a folder, by their name.
pub async fn hashes(
    state: &State,
    server: &Server,
    folder: &str,
    names: &[String],
) -> Result<HashMap<String, String>, ApiResponse> {
    let mut found = HashMap::new();
    // The names are part of the address, which must not become too long.
    for names in names.chunks(40) {
        let answer = server
            .node
            .api_client(&state.database)
            .await?
            .get_servers_server_files_fingerprints(
                server.uuid,
                &wings_api::servers_server_files_fingerprints::get::Query {
                    algorithm: Some(wings_api::Algorithm::Sha1),
                    files: Some(
                        names
                            .iter()
                            .map(|name| format!("{folder}/{name}").into())
                            .collect(),
                    ),
                    ignored: server.subuser_ignored_files.clone(),
                    ..Default::default()
                },
            )
            .await?;
        found.extend(answer.fingerprints.into_iter().map(|(path, hash)| {
            let name = path.rsplit('/').next().unwrap_or_default().to_string();
            (name, hash.to_string())
        }));
    }

    Ok(found)
}

/// Deletes things in a folder. They go into the trash of the panel if it is on.
pub async fn remove(
    state: &State,
    server: &Server,
    logger: &ServerActivityLogger,
    folder: &str,
    names: Vec<CompactString>,
) -> Result<u64, ApiResponse> {
    let mut server = server.clone();
    let mut names: Vec<CompactString> = names
        .into_iter()
        .filter(|name| !server.is_ignored_either(Path::new(folder).join(name)))
        .collect();
    if names.is_empty() {
        return Ok(0);
    }
    let client = client(state, &server).await?;
    let mut count = 0;

    let trash = server
        .effective_trash(&*state.settings.get().await?)
        .retention
        .is_some();
    if trash {
        let request = wings_api::servers_server_files_trash::post::RequestBody {
            root: folder.into(),
            files: names,
        };
        let done = client
            .post_servers_server_files_trash(server.uuid, &request)
            .await
            .map_err(explain)?;
        if !done.entries.is_empty() {
            count += done.entries.len() as u64;
            let files: Vec<_> = done.entries.iter().map(|entry| &entry.name).collect();
            logger
                .log(
                    "server:file.trash",
                    serde_json::json!({ "directory": folder, "files": files }),
                )
                .await;
        }
        names = done.skipped;
    }
    if !names.is_empty() {
        let request = wings_api::servers_server_files_delete::post::RequestBody {
            root: folder.into(),
            files: names,
        };
        let done = client
            .post_servers_server_files_delete(server.uuid, &request)
            .await
            .map_err(explain)?;
        count += done.deleted;
        logger
            .log(
                "server:file.delete",
                serde_json::json!({ "directory": folder, "files": request.files }),
            )
            .await;
    }

    Ok(count)
}

/// Wings explains quite well what is wrong, for example that the disk is full.
fn explain(err: ApiHttpError) -> ApiResponse {
    match err {
        ApiHttpError::Http(
            status
            @ (StatusCode::NOT_FOUND | StatusCode::EXPECTATION_FAILED | StatusCode::CONFLICT),
            err,
        ) => refused(status, err),
        err => err.into(),
    }
}

async fn client(state: &State, server: &Server) -> Result<WingsClient, ApiResponse> {
    Ok(server
        .node
        .api_client(&state.database)
        .await?
        .ignoring(server.subuser_ignored_files.clone().unwrap_or_default()))
}

/// Downloads are finished here before they replace anything.
const STAGE: &str = ".zeus-download";
const ARCHIVE: &str = "download.zip";
const PLUGINS: &str = "BepInEx/plugins";
pub const PATCHERS: &str = "BepInEx/patchers";

pub async fn has(
    state: &State,
    server: &Server,
    folder: &str,
    name: &str,
) -> Result<bool, ApiResponse> {
    let entries = list(state, server, folder).await?.unwrap_or_default();

    Ok(entries.iter().any(|entry| entry.name == name))
}

/// Puts one download into a folder and takes away what it replaces. Whatever goes wrong, the old
/// one stays until the new one is complete.
pub async fn install(
    state: &State,
    server: &Server,
    logger: &ServerActivityLogger,
    package: &Package,
    folder: &str,
    old: Vec<CompactString>,
) -> Result<(), ApiResponse> {
    let (Shape::File(name) | Shape::Folder(name)) = &package.shape;
    let mut seen = server.clone();
    if seen.is_ignored_either(Path::new(folder).join(name)) {
        return Err(ApiResponse::error("file not found").with_status(StatusCode::NOT_FOUND));
    }

    let result = place(state, server, logger, package, folder, name, old).await;
    let left = wings_api::servers_server_files_delete::post::RequestBody {
        root: "/".into(),
        files: vec![STAGE.into()],
    };
    if let Err(err) = server
        .node
        .api_client(&state.database)
        .await?
        .post_servers_server_files_delete(server.uuid, &left)
        .await
    {
        tracing::warn!("zeus: a finished download could not be cleaned up: {err:?}");
    }

    result
}

async fn place(
    state: &State,
    server: &Server,
    logger: &ServerActivityLogger,
    package: &Package,
    folder: &str,
    name: &str,
    mut old: Vec<CompactString>,
) -> Result<(), ApiResponse> {
    // Its own rules do not know the stage, and nothing of the person ends up there.
    let client = server.node.api_client(&state.database).await?;
    let unpack = matches!(package.shape, Shape::Folder(_));
    let stage = format!("{STAGE}/{name}");

    client
        .post_servers_server_files_pull(
            server.uuid,
            &wings_api::servers_server_files_pull::post::RequestBody {
                root: if unpack {
                    stage.as_str().into()
                } else {
                    STAGE.into()
                },
                url: package.url.as_str().into(),
                file_name: Some(if unpack { ARCHIVE.into() } else { name.into() }),
                use_header: false,
                foreground: true,
            },
        )
        .await
        .map_err(explain)?;
    logger
        .log(
            "server:file.pull",
            serde_json::json!({ "directory": folder, "url": package.url }),
        )
        .await;

    if unpack {
        client
            .post_servers_server_files_decompress(
                server.uuid,
                &wings_api::servers_server_files_decompress::post::RequestBody {
                    root: stage.as_str().into(),
                    file: ARCHIVE.into(),
                    foreground: true,
                },
            )
            .await
            .map_err(explain)?;
        client
            .post_servers_server_files_delete(
                server.uuid,
                &wings_api::servers_server_files_delete::post::RequestBody {
                    root: stage.as_str().into(),
                    files: vec![ARCHIVE.into()],
                },
            )
            .await
            .map_err(explain)?;
        // BepInEx loads this kind only from a folder of its own.
        if folder == PLUGINS && has(state, server, &stage, "patchers").await? {
            if has(state, server, PATCHERS, name).await? {
                remove(state, server, logger, PATCHERS, vec![name.into()]).await?;
            }
            let from = format!("{stage}/patchers");
            move_to(&client, server, &from, &format!("{PATCHERS}/{name}")).await?;
        }
    }

    if !old.iter().any(|old| old == name) {
        old.push(name.into());
    }
    let there: Vec<CompactString> = list(state, server, folder)
        .await?
        .unwrap_or_default()
        .into_iter()
        .map(|entry| entry.name)
        .filter(|name| old.contains(name))
        .collect();
    remove(state, server, logger, folder, there).await?;

    move_to(&client, server, &stage, &format!("{folder}/{name}")).await
}

async fn move_to(
    client: &WingsClient,
    server: &Server,
    from: &str,
    to: &str,
) -> Result<(), ApiResponse> {
    let moved = client
        .put_servers_server_files_rename_with(
            server.uuid,
            &wings_api::servers_server_files_rename::put::RequestBody {
                root: "/".into(),
                files: vec![
                    wings_api::servers_server_files_rename::put::RequestBodyFiles {
                        from: from.into(),
                        to: to.into(),
                    },
                ],
            },
            &wings_api::servers_server_files_rename::put::Extra {
                create_directories: true,
                ..Default::default()
            },
        )
        .await
        .map_err(explain)?;
    if moved.renamed == 0 {
        return Err(
            ApiResponse::error("the download could not be put into its folder")
                .with_status(StatusCode::CONFLICT),
        );
    }

    Ok(())
}

pub async fn is_off(state: &State, server: &Server) -> Result<bool, ApiResponse> {
    let now = server
        .node
        .api_client(&state.database)
        .await?
        // Older Wings describe a single server in a way this panel cannot read.
        .get_servers_utilization()
        .await?;

    Ok(now
        .get(&server.uuid)
        .is_some_and(|usage| matches!(usage.state, ServerState::Offline)))
}
