use axum::http::HeaderValue;
use axum::http::header::STRICT_TRANSPORT_SECURITY;
use axum::middleware::{from_fn, from_fn_with_state};
use axum::{Router, routing::get, routing::post, routing::put};
use std::net::SocketAddr;
use tower_http::set_header::SetResponseHeaderLayer;

mod auth;
mod cleanup;
mod client_ip;
mod config;
mod cors;
mod csrf;
mod db;
mod error;
mod json;
mod models;
mod password;
mod rate_limit;
mod routes;
mod session;
mod state;

use state::AppState;

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt::init();

    let config = config::Config::from_env();
    let pool = db::create_pool(config.database_url.as_str()).await;

    let app_state = AppState::new(pool, config.clone());
    tokio::spawn(cleanup::run(app_state.clone()));

    let app = Router::new()
        .route("/health", get(health_check))
        .route("/register", post(routes::auth::register))
        .route("/login", post(routes::auth::login))
        .route("/logout", post(routes::auth::logout))
        .route(
            "/me",
            get(routes::auth::me)
                .put(routes::auth::update_me)
                .delete(routes::auth::delete_me),
        )
        .route("/me/password", put(routes::auth::change_password))
        .route("/me/export", get(routes::export::export_data))
        .route(
            "/categories",
            get(routes::category::list_category).post(routes::category::create_category),
        )
        .route(
            "/categories/{id}",
            get(routes::category::get_category_by_id)
                .put(routes::category::modify_category)
                .delete(routes::category::delete_category),
        )
        .route(
            "/categories/{category_id}/expenses",
            get(routes::expense::list_category_expense),
        )
        .route(
            "/categories/expenses",
            post(routes::expense::create_category_expense),
        )
        .route(
            "/categories/expenses/{id}",
            get(routes::expense::get_expense_by_id)
                .put(routes::expense::modify_expense)
                .delete(routes::expense::delete_expense),
        )
        .route("/summary", get(routes::summary::get_summary))
        .layer(from_fn_with_state(
            config.client_origin.clone(),
            csrf::verify_origin,
        ))
        .layer(cors::cors(&config.client_origin))
        .layer(from_fn(cors::preflight_status))
        .layer(SetResponseHeaderLayer::overriding(
            STRICT_TRANSPORT_SECURITY,
            HeaderValue::from_static("max-age=31536000"),
        ))
        .with_state(app_state);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .unwrap();
}

async fn health_check() -> &'static str {
    "ok"
}
