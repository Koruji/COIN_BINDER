use crate::auth::AuthUser;
use crate::db::create_user;
use crate::error::AppError;
use crate::json::AppJson;
use crate::models::user::{Credentials, SessionUser, User};
use crate::password::{hash_password, verify_password};
use crate::session;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::header::SET_COOKIE;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{AppendHeaders, IntoResponse};
use std::sync::LazyLock;

static DUMMY_HASH: LazyLock<String> =
    LazyLock::new(|| hash_password("dummy").expect("Can't hash the password"));

const PASSWORD_MIN_LENGTH: usize = 12;
const PASSWORD_MAX_LENGTH: usize = 128;
const EMAIL_MAX_LENGTH: usize = 254;

fn validate_credentials(credentials: &Credentials) -> Result<(), AppError> {
    let valid_email = matches!(
        credentials.email.trim().split_once('@'),
        Some((name, domain)) if !name.is_empty() && !domain.is_empty()
    );

    if !valid_email {
        return Err(AppError::Validation(
            "L’identifiant doit être une adresse email".to_string(),
        ));
    }

    if credentials.email.trim().chars().count() > EMAIL_MAX_LENGTH {
        return Err(AppError::Validation(format!(
            "L'identifiant ne doit pas dépasser {EMAIL_MAX_LENGTH} caractères"
        )));
    }

    let length = credentials.password.chars().count();

    if !(PASSWORD_MIN_LENGTH..=PASSWORD_MAX_LENGTH).contains(&length) {
        return Err(AppError::Validation(format!(
            "Le mot de passe doit faire entre {PASSWORD_MIN_LENGTH} et {PASSWORD_MAX_LENGTH} caractères"
        )));
    }

    Ok(())
}

pub async fn register(
    State(state): State<AppState>,
    AppJson(credentials): AppJson<Credentials>,
) -> Result<StatusCode, AppError> {
    validate_credentials(&credentials)?;
    create_user(&state.pool, &credentials.email, &credentials.password).await?;

    Ok(StatusCode::CREATED)
}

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
        Json(SessionUser {
            user,
            csrf_token: session::csrf_token(&token),
        }),
    ))
}

pub async fn me(
    State(state): State<AppState>,
    auth_user: AuthUser,
    headers: HeaderMap,
) -> Result<Json<SessionUser>, AppError> {
    let token = session::token_from_headers(&headers).ok_or(AppError::Unauthorized)?;

    let user = sqlx::query_as::<_, User>("SELECT id, email, created_at FROM users WHERE id = ?")
        .bind(auth_user.user_id)
        .fetch_one(&state.pool)
        .await?;

    Ok(Json(SessionUser {
        user,
        csrf_token: session::csrf_token(token),
    }))
}

pub async fn logout(
    State(state): State<AppState>,
    _auth_user: AuthUser,
    headers: HeaderMap,
) -> Result<impl IntoResponse, AppError> {
    let token = session::token_from_headers(&headers).ok_or(AppError::Unauthorized)?;

    sqlx::query("DELETE FROM session WHERE token_hash = ?")
        .bind(session::hash_token(token))
        .execute(&state.pool)
        .await?;

    Ok((
        StatusCode::NO_CONTENT,
        AppendHeaders([(SET_COOKIE, session::expired_cookie())]),
    ))
}

#[cfg(test)]
#[path = "tests/auth.test.rs"]
mod tests;
