//! Every feature of Zeus is an extension of its own. They all are built from this source, and the
//! feature that is on in `Cargo.toml` decides which one it becomes. `lib.rs` only wires modules
//! together: a module brings its own settings, routes, permissions and index.html variables.

use modules::updates;
#[cfg(feature = "theme")]
use modules::{appearance, avatars};
use shared::{
    State,
    extensions::{
        Extension, ExtensionPermissionsBuilder, ExtensionRouteBuilder, ExtensionUpdateInfo,
        settings::ExtensionSettingsDeserializer,
    },
};
use std::sync::Arc;

pub mod modules;
pub mod settings;

#[derive(Default)]
pub struct ExtensionStruct;

#[async_trait::async_trait]
impl Extension for ExtensionStruct {
    async fn initialize(&mut self, _state: State) {
        #[cfg(feature = "ai")]
        {
            modules::ai::bridge::provide_files();
            tokio::spawn(modules::ai::bridge::keep_current());
        }
        #[cfg(feature = "roles")]
        modules::roles::register_handlers();
    }

    async fn initialize_router(
        &mut self,
        state: State,
        builder: ExtensionRouteBuilder,
    ) -> ExtensionRouteBuilder {
        let builder = builder.add_admin_api_router(|router| {
            router.nest(
                &format!("/zeus/updates/{}", updates::own_name()),
                updates::routes::admin(&state),
            )
        });

        #[cfg(feature = "theme")]
        let builder = builder
            .add_global_router(|router| {
                router.nest("/api/zeus/appearance", appearance::routes::public(&state))
            })
            .add_admin_api_router(|router| {
                router.nest("/zeus/appearance", appearance::routes::admin(&state))
            })
            .add_client_api_router(|router| {
                router.nest("/zeus/avatars", avatars::routes::client(&state))
            });
        #[cfg(feature = "ai")]
        let builder = builder
            .add_admin_api_router(|router| {
                router.nest("/zeus/ai", modules::ai::routes::admin(&state))
            })
            .add_client_api_router(|router| {
                router.nest("/zeus/ai", modules::ai::routes::client(&state))
            });
        #[cfg(feature = "games")]
        let builder = builder
            .add_admin_api_router(|router| {
                router.nest("/zeus/olympia", modules::olympia::routes::admin(&state))
            })
            .add_client_api_router(|router| {
                router.nest("/zeus/olympia", modules::olympia::routes::client(&state))
            })
            .add_client_server_api_router(|router| {
                router
                    .nest("/zeus/olympia", modules::olympia::routes::server(&state))
                    .nest(
                        "/zeus/schedules",
                        modules::schedules::routes::server(&state),
                    )
            })
            .add_global_router(|router| {
                router.nest(
                    "/api/zeus/schedules",
                    modules::schedules::routes::public(&state),
                )
            });
        #[cfg(feature = "sleep")]
        let builder = builder.add_admin_api_router(|router| {
            router.nest("/zeus/hypnos", modules::hypnos::routes::admin(&state))
        });
        #[cfg(feature = "roles")]
        let builder = builder.add_admin_api_router(|router| {
            router.nest("/zeus/roles", modules::roles::routes::admin(&state))
        });

        builder
    }

    #[cfg(feature = "sleep")]
    async fn initialize_background_tasks(
        &mut self,
        _state: State,
        builder: shared::extensions::background_tasks::BackgroundTaskBuilder,
    ) -> shared::extensions::background_tasks::BackgroundTaskBuilder {
        modules::hypnos::register_tasks(&builder).await;

        builder
    }

    #[cfg(feature = "theme")]
    async fn initialize_index_html(
        &mut self,
        _state: State,
        builder: shared::extensions::index_html::IndexHtmlBuilder,
    ) -> shared::extensions::index_html::IndexHtmlBuilder {
        appearance::register_index_html(&builder);

        builder
    }

    async fn initialize_permissions(
        &mut self,
        _state: State,
        builder: ExtensionPermissionsBuilder,
    ) -> ExtensionPermissionsBuilder {
        #[cfg(feature = "theme")]
        let builder = appearance::register_permissions(builder);
        #[cfg(feature = "ai")]
        let builder = modules::ai::register_permissions(builder);
        #[cfg(feature = "games")]
        let builder = modules::olympia::register_permissions(builder);
        #[cfg(feature = "sleep")]
        let builder = modules::hypnos::register_permissions(builder);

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
