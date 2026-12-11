use crate::error::AppError;
use crate::json::AppJson;
use crate::models::user::{Credentials, User};
use crate::password::{hash_password, verify_password};
use crate::session;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::header::SET_COOKIE;
use axum::response::{AppendHeaders, IntoResponse};
use std::sync::LazyLock;

static DUMMY_HASH: LazyLock<String> =
    LazyLock::new(|| hash_password("dummy").expect("Can't hash the password"));

pub async fn login(
    State(state): State<AppState>,
    AppJson(credentials): AppJson<Credentials>,
) -> Result<impl IntoResponse, AppError> {
    let email = credentials.email.trim().to_lowercase();

    let account =
        sqlx::query_as::<_, (i64, String)>("SELECT id, password_hash FROM users WHERE email = ?")
            .bind(&email)
            .fetch_optional(&state.pool)
            .await?;

    let hash = match &account {
        Some((_, hash)) => hash,
        None => DUMMY_HASH.as_str(),
    };
    let password_matches = verify_password(&credentials.password, hash);

    let user_id = match account {
        Some((id, _)) if password_matches => id,
        _ => return Err(AppError::InvalidCredentials),
    };

    let token = session::generate_token();

    sqlx::query(
        "INSERT INTO session (token_hash, user_id, expires_at)
            VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ? || ' seconds'))",
    )
    .bind(session::hash_token(&token))
    .bind(user_id)
    .bind(session::DURATION_SECONDS)
    .execute(&state.pool)
    .await?;

    let user = sqlx::query_as::<_, User>("SELECT id, email, created_at FROM users WHERE id = ?")
        .bind(user_id)
        .fetch_one(&state.pool)
        .await?;

    Ok((
        AppendHeaders([(SET_COOKIE, session::cookie(&token))]),
        Json(user),
    ))
}

#[cfg(test)]
#[path = "tests/auth.test.rs"]
mod tests;
