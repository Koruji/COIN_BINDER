use super::*;
use crate::db::{create_pool, init_account};

async fn state() -> AppState {
    let pool = create_pool("sqlite::memory:").await;
    init_account(&pool, "john@example.com", "im-a-password").await;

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
