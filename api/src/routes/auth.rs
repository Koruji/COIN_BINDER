use crate::auth::AuthUser;
use crate::client_ip::ClientIp;
use crate::db::create_user;
use crate::error::AppError;
use crate::json::AppJson;
use crate::models::user::{
    AccountDeletion, Credentials, PasswordChange, ProfileUpdate, Registration, SessionUser, User,
};
use crate::password::{hash_password, verify_password};
use crate::rate_limit::{Key, LOGIN_WINDOW, PASSWORD_WINDOW, REGISTER_WINDOW, Rule};
use crate::session;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::header::SET_COOKIE;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{AppendHeaders, IntoResponse};
use std::sync::LazyLock;
use std::time::Instant;

static DUMMY_HASH: LazyLock<String> =
    LazyLock::new(|| hash_password("dummy").expect("Can't hash the password"));

const PASSWORD_MIN_LENGTH: usize = 12;
const PASSWORD_MAX_LENGTH: usize = 128;
const EMAIL_MAX_LENGTH: usize = 254;
const USERNAME_MAX_LENGTH: usize = 30;

fn validate_username(username: &str) -> Result<(), AppError> {
    let length = username.trim().chars().count();

    if length == 0 {
        return Err(AppError::Validation(
            "L’identifiant est obligatoire".to_string(),
        ));
    }

    if length > USERNAME_MAX_LENGTH {
        return Err(AppError::Validation(format!(
            "L’identifiant ne doit pas dépasser {USERNAME_MAX_LENGTH} caractères"
        )));
    }

    Ok(())
}

fn validate_registration(registration: &Registration) -> Result<(), AppError> {
    let valid_email = matches!(
        registration.email.trim().split_once('@'),
        Some((name, domain)) if !name.is_empty() && !domain.is_empty()
    );

    if !valid_email {
        return Err(AppError::Validation(
            "L’adresse e-mail n’est pas valide".to_string(),
        ));
    }

    if registration.email.trim().chars().count() > EMAIL_MAX_LENGTH {
        return Err(AppError::Validation(format!(
            "L’adresse e-mail ne doit pas dépasser {EMAIL_MAX_LENGTH} caractères"
        )));
    }

    validate_username(&registration.username)?;

    validate_password(&registration.password)
}

fn validate_password(password: &str) -> Result<(), AppError> {
    let length = password.chars().count();

    if !(PASSWORD_MIN_LENGTH..=PASSWORD_MAX_LENGTH).contains(&length) {
        return Err(AppError::Validation(format!(
            "Le mot de passe doit faire entre {PASSWORD_MIN_LENGTH} et {PASSWORD_MAX_LENGTH} caractères"
        )));
    }

    Ok(())
}

pub async fn register(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    AppJson(registration): AppJson<Registration>,
) -> Result<StatusCode, AppError> {
    validate_registration(&registration)?;

    let rules = [Rule {
        key: Key::RegisterIp(ip),
        limit: state.config.register_limit_per_ip,
        window: REGISTER_WINDOW,
    }];
    state
        .limiter
        .attempt(&rules, Instant::now())
        .map_err(AppError::TooManyRequests)?;

    create_user(
        &state.pool,
        &registration.email,
        &registration.username,
        &registration.password,
    )
    .await
    .inspect_err(|error| {
        if matches!(error, AppError::Database(_)) {
            state.limiter.cancel(&rules);
        }
    })?;

    Ok(StatusCode::CREATED)
}

pub async fn login(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    AppJson(credentials): AppJson<Credentials>,
) -> Result<impl IntoResponse, AppError> {
    let email = credentials.email.trim().to_lowercase();

    if email.chars().count() > EMAIL_MAX_LENGTH {
        return Err(AppError::InvalidCredentials);
    }

    let rules = [
        Rule {
            key: Key::LoginEmail(ip, email.clone()),
            limit: state.config.login_limit_per_email,
            window: LOGIN_WINDOW,
        },
        Rule {
            key: Key::LoginIp(ip),
            limit: state.config.login_limit_per_ip,
            window: LOGIN_WINDOW,
        },
    ];
    state
        .limiter
        .attempt(&rules, Instant::now())
        .map_err(AppError::TooManyRequests)?;

    let account =
        sqlx::query_as::<_, (i64, String)>("SELECT id, password_hash FROM users WHERE email = $1")
            .bind(&email)
            .fetch_optional(&state.pool)
            .await
            .inspect_err(|_| state.limiter.cancel(&rules))?;

    let hash = match &account {
        Some((_, hash)) => hash,
        None => DUMMY_HASH.as_str(),
    };
    let password_matches = verify_password(&credentials.password, hash);

    let user_id = match account {
        Some((id, _)) if password_matches => id,
        _ => return Err(AppError::InvalidCredentials),
    };

    state.limiter.cancel(&rules);
    state.limiter.reset(&rules[0].key);

    let token = session::generate_token();

    sqlx::query(
        "INSERT INTO session (token_hash, user_id, expires_at)
            VALUES ($1, $2, now() + $3 * INTERVAL '1 second')",
    )
    .bind(session::hash_token(&token))
    .bind(user_id)
    .bind(session::DURATION_SECONDS)
    .execute(&state.pool)
    .await?;

    let user = sqlx::query_as::<_, User>(
        "SELECT id, email, username, created_at, password_changed_at FROM users WHERE id = $1",
    )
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

    let user = sqlx::query_as::<_, User>(
        "SELECT id, email, username, created_at, password_changed_at FROM users WHERE id = $1",
    )
    .bind(auth_user.user_id)
    .fetch_one(&state.pool)
    .await?;

    Ok(Json(SessionUser {
        user,
        csrf_token: session::csrf_token(token),
    }))
}

pub async fn update_me(
    State(state): State<AppState>,
    auth_user: AuthUser,
    AppJson(update): AppJson<ProfileUpdate>,
) -> Result<Json<User>, AppError> {
    validate_username(&update.username)?;

    let user = sqlx::query_as::<_, User>(
        "UPDATE users SET username = $1 WHERE id = $2
            RETURNING id, email, username, created_at, password_changed_at",
    )
    .bind(update.username.trim())
    .bind(auth_user.user_id)
    .fetch_one(&state.pool)
    .await?;

    Ok(Json(user))
}

pub async fn change_password(
    State(state): State<AppState>,
    auth_user: AuthUser,
    headers: HeaderMap,
    AppJson(change): AppJson<PasswordChange>,
) -> Result<Json<User>, AppError> {
    let token = session::token_from_headers(&headers).ok_or(AppError::Unauthorized)?;
    validate_password(&change.new_password)?;

    let rules = [Rule {
        key: Key::PasswordUser(auth_user.user_id),
        limit: state.config.login_limit_per_email,
        window: PASSWORD_WINDOW,
    }];
    state
        .limiter
        .attempt(&rules, Instant::now())
        .map_err(AppError::TooManyRequests)?;

    let hash = sqlx::query_scalar::<_, String>("SELECT password_hash FROM users WHERE id = $1")
        .bind(auth_user.user_id)
        .fetch_one(&state.pool)
        .await
        .inspect_err(|_| state.limiter.cancel(&rules))?;

    if !verify_password(&change.current_password, &hash) {
        return Err(AppError::Validation(
            "Le mot de passe actuel est incorrect".to_string(),
        ));
    }

    state.limiter.reset(&rules[0].key);

    if change.new_password == change.current_password {
        return Err(AppError::Validation(
            "Le nouveau mot de passe doit être différent de l’actuel".to_string(),
        ));
    }

    let new_hash = hash_password(&change.new_password).expect("Can't hash the password");
    let mut transaction = state.pool.begin().await?;

    let user = sqlx::query_as::<_, User>(
        "UPDATE users
            SET password_hash = $1, password_changed_at = date_trunc('second', now())
            WHERE id = $2
            RETURNING id, email, username, created_at, password_changed_at",
    )
    .bind(new_hash)
    .bind(auth_user.user_id)
    .fetch_one(&mut *transaction)
    .await?;

    if change.logout_others {
        sqlx::query("DELETE FROM session WHERE user_id = $1 AND token_hash <> $2")
            .bind(auth_user.user_id)
            .bind(session::hash_token(token))
            .execute(&mut *transaction)
            .await?;
    }

    transaction.commit().await?;

    Ok(Json(user))
}

pub async fn delete_me(
    State(state): State<AppState>,
    auth_user: AuthUser,
    AppJson(deletion): AppJson<AccountDeletion>,
) -> Result<impl IntoResponse, AppError> {
    let rules = [Rule {
        key: Key::PasswordUser(auth_user.user_id),
        limit: state.config.login_limit_per_email,
        window: PASSWORD_WINDOW,
    }];

    state
        .limiter
        .attempt(&rules, Instant::now())
        .map_err(AppError::TooManyRequests)?;

    let hash = sqlx::query_scalar::<_, String>("SELECT password_hash FROM users WHERE id = $1")
        .bind(auth_user.user_id)
        .fetch_one(&state.pool)
        .await
        .inspect_err(|_| state.limiter.cancel(&rules))?;

    if !verify_password(&deletion.password, &hash) {
        return Err(AppError::Validation(
            "Le mot de passe est incorrect".to_string(),
        ));
    }

    state.limiter.reset(&rules[0].key);

    sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(auth_user.user_id)
        .execute(&state.pool)
        .await?;

    Ok((
        StatusCode::NO_CONTENT,
        AppendHeaders([(SET_COOKIE, session::expired_cookie())]),
    ))
}

pub async fn logout(
    State(state): State<AppState>,
    _auth_user: AuthUser,
    headers: HeaderMap,
) -> Result<impl IntoResponse, AppError> {
    let token = session::token_from_headers(&headers).ok_or(AppError::Unauthorized)?;

    sqlx::query("DELETE FROM session WHERE token_hash = $1")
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
