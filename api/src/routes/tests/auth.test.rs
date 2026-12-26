use super::*;
use crate::db::create_pool;
use axum::extract::FromRequestParts;
use axum::http::Request;
use axum::http::header::COOKIE;

async fn state() -> AppState {
    let pool = create_pool("sqlite::memory:").await;
    create_user(&pool, "john@example.com", "im-a-password")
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

#[tokio::test]
async fn sets_a_secure_cookie_and_stores_only_the_token_hash() {
    let state = state().await;

    let response = attempt(&state, " John@Example.com ", "im-a-password").await;

    assert_eq!(response.status(), 200);
    let cookie = response.headers()[SET_COOKIE].to_str().unwrap();
    assert!(cookie.contains("HttpOnly; Secure; SameSite=Lax"));

    let token = cookie.split(['=', ';']).nth(1).unwrap();
    let (stored, valid) = sqlx::query_as::<_, (String, bool)>(
        "SELECT token_hash, expires_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+6 days')
                FROM session",
    )
    .fetch_one(&state.pool)
    .await
    .unwrap();

    assert_eq!(stored, session::hash_token(token));
    assert!(valid);
}

#[tokio::test]
async fn rejects_a_wrong_email_and_a_wrong_password_the_same_way() {
    let state = state().await;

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
            r#"{"message":"Identifiant ou mot de passe incorrect"}"#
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

#[tokio::test]
async fn returns_the_profile_without_the_password_hash() {
    let state = state().await;
    let headers = logged_in(&state).await;
    let user = authenticate(&state, &headers).await.unwrap();

    let Json(profile) = me(State(state.clone()), user, headers.clone())
        .await
        .unwrap();

    let profile = serde_json::to_value(profile).unwrap();
    let fields: Vec<&String> = profile.as_object().unwrap().keys().collect();
    assert_eq!(fields, ["created_at", "csrf_token", "email", "id"]);
    assert_eq!(profile["email"], "john@example.com");

    let token = session::token_from_headers(&headers).unwrap();
    assert_eq!(profile["csrf_token"], session::csrf_token(token));
}

#[tokio::test]
async fn logout_deletes_the_session_and_the_cookie() {
    let state = state().await;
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

async fn sign_up(state: &AppState, email: &str, password: &str) -> StatusCode {
    let credentials = Credentials {
        email: email.to_string(),
        password: password.to_string(),
    };

    register(State(state.clone()), AppJson(credentials))
        .await
        .into_response()
        .status()
}

#[tokio::test]
async fn registers_an_account_that_can_log_in() {
    let state = state().await;

    assert_eq!(
        sign_up(&state, " Bob@Example.com ", "bob-password").await,
        201
    );

    let response = attempt(&state, "bob@example.com", "bob-password").await;
    assert_eq!(response.status(), 200);
}

#[tokio::test]
async fn rejects_an_email_already_used() {
    let state = state().await;

    assert_eq!(
        sign_up(&state, "JOHN@example.com", "other-password").await,
        409
    );
}

#[tokio::test]
async fn rejects_an_invalid_email_or_password() {
    let state = state().await;
    let too_long = "a".repeat(129);
    let long_email = format!("{}@example.com", "a".repeat(250));

    for (email, password) in [
        ("", "bob-password"),
        ("bob", "bob-password"),
        ("bob@", "bob-password"),
        ("bob@example.com", ""),
        ("bob@example.com", "too-short"),
        ("bob@example.com", &too_long),
        (&long_email, "bob-password"),
    ] {
        assert_eq!(sign_up(&state, email, password).await, 400);
    }
}
