//! The role new accounts start with. The panel creates everybody without one.

use crate::settings::ZeusSettings;
use shared::{
    State,
    models::{ByUuid, CreatableModel, ListenerPriority, user::User, user_session::UserSession},
};

pub mod routes;
pub mod settings;

async fn default_role(state: &State) -> Result<Option<uuid::Uuid>, anyhow::Error> {
    Ok(state
        .settings
        .get()
        .await?
        .find_extension_settings::<ZeusSettings>()?
        .roles
        .default_role)
}

/// The default role, if new accounts can still be given it: it can have been deleted or have become
/// a role for admins in the meantime. Nobody should be unable to sign up because of this, so
/// problems only end up in the log.
async fn usable_role(
    state: &State,
    transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
) -> Result<Option<uuid::Uuid>, sqlx::Error> {
    let role = match default_role(state).await {
        Ok(Some(role)) => role,
        Ok(None) => return Ok(None),
        Err(err) => {
            tracing::warn!("zeus: the default role cannot be read: {err:?}");
            return Ok(None);
        }
    };

    let usable = sqlx::query_scalar(
        "SELECT uuid FROM roles WHERE uuid = $1 AND cardinality(admin_permissions) = 0",
    )
    .bind(role)
    .fetch_optional(&mut **transaction)
    .await?;
    if usable.is_none() {
        tracing::warn!(%role, "zeus: the default role cannot be given to new users");
    }

    Ok(usable)
}

/// Covers every way an account is created, except the first administrator of a new panel.
pub fn register_handlers() {
    User::register_create_handler(
        ListenerPriority::Lowest,
        |options, _query, state, transaction| {
            Box::pin(async move {
                if options.role_uuid.is_none() && !options.admin {
                    options.role_uuid = usable_role(state, transaction).await?;
                }

                Ok(())
            })
        },
    );

    // The sign-up form writes the account without the handlers above and then logs it in. An
    // account without a role that is older than that was left without one on purpose.
    UserSession::register_create_handler(
        ListenerPriority::Lowest,
        |options, _query, state, transaction| {
            Box::pin(async move {
                let new: Option<uuid::Uuid> = sqlx::query_scalar(
                    "SELECT uuid FROM users
                    WHERE uuid = $1 AND role_uuid IS NULL AND NOT admin
                        AND created > NOW() - INTERVAL '30 seconds'
                        AND NOT EXISTS (SELECT 1 FROM user_sessions WHERE user_uuid = users.uuid)",
                )
                .bind(options.user_uuid)
                .fetch_optional(&mut **transaction)
                .await?;
                let Some(user) = new else {
                    return Ok(());
                };

                if let Some(role) = usable_role(state, transaction).await? {
                    sqlx::query("UPDATE users SET role_uuid = $2 WHERE uuid = $1")
                        .bind(user)
                        .bind(role)
                        .execute(&mut **transaction)
                        .await?;
                    User::invalidate_cached(&state.database, user).await;
                }

                Ok(())
            })
        },
    );
}
