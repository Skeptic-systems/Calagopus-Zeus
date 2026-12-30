//! Zeus is a small platform: `lib.rs` only wires modules together, every feature lives in
//! `modules/`. A module brings its own settings, routes, permissions and index.html variables.

use modules::{ai, appearance, avatars, hypnos, olympia, roles, updates};
use shared::{
    State,
    extensions::{
        Extension, ExtensionPermissionsBuilder, ExtensionRouteBuilder, ExtensionUpdateInfo,
        background_tasks::BackgroundTaskBuilder, index_html::IndexHtmlBuilder,
        settings::ExtensionSettingsDeserializer,
    },
};
use std::sync::Arc;

pub mod modules;
pub mod parts;
pub mod settings;

#[derive(Default)]
pub struct ExtensionStruct;

#[async_trait::async_trait]
impl Extension for ExtensionStruct {
    async fn initialize(&mut self, _state: State) {
        roles::register_handlers();
        if parts::has("ai") {
            ai::bridge::provide_files();
            tokio::spawn(ai::bridge::keep_current());
        }
    }

    async fn initialize_router(
        &mut self,
        state: State,
        builder: ExtensionRouteBuilder,
    ) -> ExtensionRouteBuilder {
        let mut builder = builder.add_admin_api_router(|router| {
            router
                .nest("/zeus/roles", roles::routes::admin(&state))
                .nest("/zeus/updates", updates::routes::admin(&state))
        });

        if parts::has("theme") {
            builder = builder
                .add_global_router(|router| {
                    router.nest("/api/zeus/appearance", appearance::routes::public(&state))
                })
                .add_admin_api_router(|router| {
                    router.nest("/zeus/appearance", appearance::routes::admin(&state))
                })
                .add_client_api_router(|router| {
                    router.nest("/zeus/avatars", avatars::routes::client(&state))
                });
        }
        if parts::has("ai") {
            builder = builder
                .add_admin_api_router(|router| router.nest("/zeus/ai", ai::routes::admin(&state)))
                .add_client_api_router(|router| {
                    router.nest("/zeus/ai", ai::routes::client(&state))
                });
        }
        if parts::has("games") {
            builder = builder
                .add_admin_api_router(|router| {
                    router.nest("/zeus/olympia", olympia::routes::admin(&state))
                })
                .add_client_api_router(|router| {
                    router.nest("/zeus/olympia", olympia::routes::client(&state))
                })
                .add_client_server_api_router(|router| {
                    router.nest("/zeus/olympia", olympia::routes::server(&state))
                });
        }
        if parts::has("sleep") {
            builder = builder.add_admin_api_router(|router| {
                router.nest("/zeus/hypnos", hypnos::routes::admin(&state))
            });
        }

        builder
    }

    async fn initialize_background_tasks(
        &mut self,
        _state: State,
        builder: BackgroundTaskBuilder,
    ) -> BackgroundTaskBuilder {
        if parts::has("sleep") {
            hypnos::register_tasks(&builder).await;
        }

        builder
    }

    async fn initialize_index_html(
        &mut self,
        _state: State,
        builder: IndexHtmlBuilder,
    ) -> IndexHtmlBuilder {
        builder.add_variable("parts", |_| Ok(serde_json::json!(parts::chosen())));
        if parts::has("theme") {
            appearance::register_index_html(&builder);
        }

        builder
    }

    async fn initialize_permissions(
        &mut self,
        _state: State,
        builder: ExtensionPermissionsBuilder,
    ) -> ExtensionPermissionsBuilder {
        let mut builder = builder;
        if parts::has("theme") {
            builder = appearance::register_permissions(builder);
        }
        if parts::has("ai") {
            builder = ai::register_permissions(builder);
        }
        if parts::has("games") {
            builder = olympia::register_permissions(builder);
        }
        if parts::has("sleep") {
            builder = hypnos::register_permissions(builder);
        }

        builder
    }

    async fn check_for_updates(
        &self,
        state: State,
        current_version: &semver::Version,
    ) -> Result<Option<ExtensionUpdateInfo>, anyhow::Error> {
        updates::check(&state, current_version).await
    }

    async fn settings_deserializer(&self, _state: State) -> ExtensionSettingsDeserializer {
        Arc::new(settings::ZeusSettingsDeserializer)
    }
}
