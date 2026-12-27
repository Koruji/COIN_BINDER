use super::*;
use crate::db::Db;
use axum::extract::FromRequestParts;
use axum::http::Request;
use axum::http::header::COOKIE;

async fn state(pool: Db) -> AppState {
    create_user(&pool, "john@example.com", "John", "im-a-password")
        .await
        .unwrap();

    AppState { pool }
}

async fn attempt(state: &AppState, email: &str, password: &str) -> axum::response::Response {
    let credentials = Credentials {
        email: email.to_string(),
        password: password.to_string(),
    };

    login(State(state.clone()), AppJson(credentials))
        .await
        .into_response()
}

#[sqlx::test]
async fn sets_a_secure_cookie_and_stores_only_the_token_hash(pool: Db) {
    let state = state(pool).await;

    let response = attempt(&state, " John@Example.com ", "im-a-password").await;

    assert_eq!(response.status(), 200);
    let cookie = response.headers()[SET_COOKIE].to_str().unwrap();
    assert!(cookie.contains("HttpOnly; Secure; SameSite=Lax"));

    let token = cookie.split(['=', ';']).nth(1).unwrap();
    let (stored, valid) = sqlx::query_as::<_, (String, bool)>(
        "SELECT token_hash, expires_at > now() + INTERVAL '6 days'
                FROM session",
    )
    .fetch_one(&state.pool)
    .await
    .unwrap();

    assert_eq!(stored, session::hash_token(token));
    assert!(valid);
}

#[sqlx::test]
async fn rejects_a_wrong_email_and_a_wrong_password_the_same_way(pool: Db) {
    let state = state(pool).await;

    for (email, password) in [
        ("john@example.com", "wrong"),
        ("nobody@example.com", "im-a-password"),
    ] {
        let response = attempt(&state, email, password).await;

        assert_eq!(response.status(), 401);
        let body = axum::body::to_bytes(response.into_body(), 1024)
            .await
            .unwrap();
        assert_eq!(
            body,
            r#"{"message":"Adresse e-mail ou mot de passe incorrect"}"#
        );
    }
}

async fn logged_in(state: &AppState) -> HeaderMap {
    let response = attempt(state, "john@example.com", "im-a-password").await;
    let cookie = response.headers()[SET_COOKIE].to_str().unwrap();
    let pair = cookie.split(';').next().unwrap();

    HeaderMap::from_iter([(COOKIE, pair.parse().unwrap())])
}

async fn authenticate(state: &AppState, headers: &HeaderMap) -> Result<AuthUser, AppError> {
    let mut request = Request::new(());
    *request.headers_mut() = headers.clone();
    let (mut parts, _) = request.into_parts();

    AuthUser::from_request_parts(&mut parts, state).await
}

#[sqlx::test]
async fn returns_the_profile_without_the_password_hash(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;
    let user = authenticate(&state, &headers).await.unwrap();

    let Json(profile) = me(State(state.clone()), user, headers.clone())
        .await
        .unwrap();

    let profile = serde_json::to_value(profile).unwrap();
    let fields: Vec<&String> = profile.as_object().unwrap().keys().collect();
    assert_eq!(
        fields,
        ["created_at", "csrf_token", "email", "id", "username"]
    );
    assert_eq!(profile["email"], "john@example.com");
    assert_eq!(profile["username"], "John");

    let token = session::token_from_headers(&headers).unwrap();
    assert_eq!(profile["csrf_token"], session::csrf_token(token));
}

#[sqlx::test]
async fn logout_deletes_the_session_and_the_cookie(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;
    let user = authenticate(&state, &headers).await.unwrap();

    let response = logout(State(state.clone()), user, headers.clone())
        .await
        .into_response();

    assert_eq!(response.status(), 204);
    let cookie = response.headers()[SET_COOKIE].to_str().unwrap();
    assert!(cookie.starts_with("session=;"));
    assert!(cookie.contains("Max-Age=0"));

    let result = authenticate(&state, &headers).await;
    assert!(matches!(result, Err(AppError::Unauthorized)));
}

async fn sign_up(state: &AppState, email: &str, username: &str, password: &str) -> StatusCode {
    let registration = Registration {
        email: email.to_string(),
        username: username.to_string(),
        password: password.to_string(),
    };

    register(State(state.clone()), AppJson(registration))
        .await
        .into_response()
        .status()
}

#[sqlx::test]
async fn registers_an_account_that_can_log_in(pool: Db) {
    let state = state(pool).await;

    assert_eq!(
        sign_up(&state, " Bob@Example.com ", " John ", "bob-password").await,
        201
    );

    let response = attempt(&state, "bob@example.com", "bob-password").await;
    assert_eq!(response.status(), 200);
    let body = axum::body::to_bytes(response.into_body(), 1024)
        .await
        .unwrap();
    let profile: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(profile["username"], "John");
}

#[sqlx::test]
async fn rejects_an_email_already_used(pool: Db) {
    let state = state(pool).await;

    assert_eq!(
        sign_up(&state, "JOHN@example.com", "Other", "other-password").await,
        409
    );
}

#[sqlx::test]
async fn rejects_an_invalid_email_username_or_password(pool: Db) {
    let state = state(pool).await;
    let too_long = "a".repeat(129);
    let long_username = "é".repeat(31);
    let long_email = format!("{}@example.com", "a".repeat(250));

    for (email, username, password) in [
        ("", "Bob", "bob-password"),
        ("bob", "Bob", "bob-password"),
        ("bob@", "Bob", "bob-password"),
        ("bob@example.com", "Bob", ""),
        ("bob@example.com", "Bob", "too-short"),
        ("bob@example.com", "Bob", &too_long),
        (&long_email, "Bob", "bob-password"),
        ("bob@example.com", "  ", "bob-password"),
        ("bob@example.com", &long_username, "bob-password"),
    ] {
        assert_eq!(sign_up(&state, email, username, password).await, 400);
    }
}

#[sqlx::test(migrations = false)]
async fn names_the_existing_accounts_after_their_email(pool: Db) {
    sqlx::raw_sql(include_str!("../../../migrations/0001_init.sql"))
        .execute(&pool)
        .await
        .unwrap();
    let long_email = format!("{}@example.com", "a".repeat(50));
    sqlx::query(
        "INSERT INTO users (email, password_hash) VALUES ('john@example.com', 'x'), ($1, 'x')",
    )
    .bind(long_email)
    .execute(&pool)
    .await
    .unwrap();

    sqlx::raw_sql(include_str!("../../../migrations/0002_username.sql"))
        .execute(&pool)
        .await
        .unwrap();

    let usernames: Vec<String> = sqlx::query_scalar("SELECT username FROM users ORDER BY id")
        .fetch_all(&pool)
        .await
        .unwrap();
    assert_eq!(usernames, ["john".to_string(), "a".repeat(30)]);
}
