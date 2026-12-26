use axum::http::header::CONTENT_TYPE;
use axum::http::{HeaderName, HeaderValue, Method};
use axum::middleware::from_fn_with_state;
use axum::{Router, routing::get, routing::post};

mod auth;
mod config;
mod csrf;
mod db;
mod error;
mod json;
mod models;
mod password;
mod routes;
mod session;
mod state;

use state::AppState;
use tower_http::cors::CorsLayer;

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt::init();

    let config = config::Config::from_env();
    let pool = db::create_pool(config.database_url.as_str()).await;

    let app_state = AppState { pool };

    let app = Router::new()
        .route("/health", get(health_check))
        .route("/register", post(routes::auth::register))
        .route("/login", post(routes::auth::login))
        .route("/logout", post(routes::auth::logout))
        .route("/me", get(routes::auth::me))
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
        .layer(cors(&config.client_origin))
        .with_state(app_state);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

fn cors(client_origin: &str) -> CorsLayer {
    let origin = client_origin
        .parse::<HeaderValue>()
        .expect("CLIENT_ORIGIN invalide");

    CorsLayer::new()
        .allow_origin(origin)
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE])
        .allow_headers([CONTENT_TYPE, HeaderName::from_static(csrf::HEADER_NAME)])
        .allow_credentials(true)
}

async fn health_check() -> &'static str {
    "ok"
}
