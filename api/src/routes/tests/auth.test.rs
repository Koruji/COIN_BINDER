use super::*;
use crate::config::Config;
use crate::db::Db;
use axum::extract::FromRequestParts;
use axum::http::Request;
use axum::http::header::{COOKIE, RETRY_AFTER};
use std::net::{IpAddr, Ipv4Addr};

const IP: IpAddr = IpAddr::V4(Ipv4Addr::LOCALHOST);
const OTHER_IP: IpAddr = IpAddr::V4(Ipv4Addr::BROADCAST);

async fn state(pool: Db) -> AppState {
    create_user(&pool, "john@example.com", "John", "im-a-password")
        .await
        .unwrap();

    AppState::new(pool, Config::default())
}

async fn attempt(state: &AppState, email: &str, password: &str) -> axum::response::Response {
    attempt_from(IP, state, email, password).await
}

async fn attempt_from(
    ip: IpAddr,
    state: &AppState,
    email: &str,
    password: &str,
) -> axum::response::Response {
    let credentials = Credentials {
        email: email.to_string(),
        password: password.to_string(),
    };

    login(State(state.clone()), ClientIp(ip), AppJson(credentials))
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
        [
            "created_at",
            "csrf_token",
            "email",
            "id",
            "password_changed_at",
            "username"
        ]
    );
    assert_eq!(profile["email"], "john@example.com");
    assert_eq!(profile["username"], "John");
    assert!(profile["password_changed_at"].is_null());

    let token = session::token_from_headers(&headers).unwrap();
    assert_eq!(profile["csrf_token"], session::csrf_token(token));
}

fn with_csrf_token(headers: &HeaderMap) -> HeaderMap {
    let mut headers = headers.clone();
    let token = session::token_from_headers(&headers).unwrap().to_string();
    headers.insert(
        crate::csrf::HEADER_NAME,
        session::csrf_token(&token).parse().unwrap(),
    );

    headers
}

async fn rename(state: &AppState, headers: &HeaderMap, username: &str) -> Result<User, AppError> {
    let user = authenticate(state, &with_csrf_token(headers))
        .await
        .unwrap();
    let update = ProfileUpdate {
        username: username.to_string(),
    };

    update_me(State(state.clone()), user, AppJson(update))
        .await
        .map(|Json(user)| user)
}

#[sqlx::test]
async fn renames_only_the_logged_in_user(pool: Db) {
    let state = state(pool).await;
    create_user(&state.pool, "bob@example.com", "Bob", "bob-password")
        .await
        .unwrap();
    let headers = logged_in(&state).await;

    let user = rename(&state, &headers, " Koruji ").await.unwrap();

    assert_eq!(user.username, "Koruji");
    assert_eq!(user.email, "john@example.com");
    let usernames: Vec<String> = sqlx::query_scalar("SELECT username FROM users ORDER BY id")
        .fetch_all(&state.pool)
        .await
        .unwrap();
    assert_eq!(usernames, ["Koruji", "Bob"]);
}

#[sqlx::test]
async fn keeps_the_username_when_the_new_one_is_invalid(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;

    for username in ["", "  ", &"é".repeat(31)] {
        let result = rename(&state, &headers, username).await;

        assert!(matches!(result, Err(AppError::Validation(_))));
    }

    let username: String = sqlx::query_scalar("SELECT username FROM users")
        .fetch_one(&state.pool)
        .await
        .unwrap();
    assert_eq!(username, "John");
}

async fn change(
    state: &AppState,
    headers: &HeaderMap,
    current_password: &str,
    new_password: &str,
    logout_others: bool,
) -> Result<User, AppError> {
    let headers = with_csrf_token(headers);
    let user = authenticate(state, &headers).await.unwrap();
    let change = PasswordChange {
        current_password: current_password.to_string(),
        new_password: new_password.to_string(),
        logout_others,
    };

    change_password(State(state.clone()), user, headers, AppJson(change))
        .await
        .map(|Json(user)| user)
}

#[sqlx::test]
async fn changes_the_password_of_the_logged_in_user_only(pool: Db) {
    let state = state(pool).await;
    create_user(&state.pool, "bob@example.com", "Bob", "im-a-password")
        .await
        .unwrap();
    let headers = logged_in(&state).await;

    let user = change(&state, &headers, "im-a-password", "a-new-password", true)
        .await
        .unwrap();

    assert!(user.password_changed_at.is_some());
    for (email, password, status) in [
        ("john@example.com", "im-a-password", 401),
        ("john@example.com", "a-new-password", 200),
        ("bob@example.com", "im-a-password", 200),
    ] {
        assert_eq!(attempt(&state, email, password).await.status(), status);
    }
}

#[sqlx::test]
async fn closes_the_other_sessions_only_when_asked(pool: Db) {
    let state = state(pool).await;
    create_user(&state.pool, "bob@example.com", "Bob", "bob-password")
        .await
        .unwrap();
    attempt(&state, "bob@example.com", "bob-password").await;
    let current = logged_in(&state).await;
    let other = logged_in(&state).await;

    change(&state, &current, "im-a-password", "a-new-password", false)
        .await
        .unwrap();
    assert!(authenticate(&state, &other).await.is_ok());

    change(&state, &current, "a-new-password", "another-password", true)
        .await
        .unwrap();
    assert!(authenticate(&state, &current).await.is_ok());
    assert!(matches!(
        authenticate(&state, &other).await,
        Err(AppError::Unauthorized)
    ));
    let sessions: i64 = sqlx::query_scalar("SELECT count(*) FROM session")
        .fetch_one(&state.pool)
        .await
        .unwrap();
    assert_eq!(sessions, 2);
}

#[sqlx::test]
async fn keeps_the_password_and_the_sessions_when_the_change_is_refused(pool: Db) {
    let state = state(pool).await;
    let current = logged_in(&state).await;
    let other = logged_in(&state).await;
    let too_long = "a".repeat(129);

    for (current_password, new_password, message) in [
        (
            "wrong",
            "a-new-password",
            "Le mot de passe actuel est incorrect",
        ),
        (
            "im-a-password",
            "too-short",
            "Le mot de passe doit faire entre 12 et 128 caractères",
        ),
        (
            "im-a-password",
            &too_long,
            "Le mot de passe doit faire entre 12 et 128 caractères",
        ),
        (
            "im-a-password",
            "im-a-password",
            "Le nouveau mot de passe doit être différent de l’actuel",
        ),
    ] {
        let result = change(&state, &current, current_password, new_password, true).await;

        assert!(matches!(result, Err(AppError::Validation(text)) if text == message));
    }

    assert!(authenticate(&state, &current).await.is_ok());
    assert!(authenticate(&state, &other).await.is_ok());
    let changed: bool = sqlx::query_scalar("SELECT password_changed_at IS NOT NULL FROM users")
        .fetch_one(&state.pool)
        .await
        .unwrap();
    assert!(!changed);
    let response = attempt(&state, "john@example.com", "im-a-password").await;
    assert_eq!(response.status(), 200);
}

#[sqlx::test]
async fn blocks_the_password_changes_after_5_wrong_passwords(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;

    for _ in 0..4 {
        let result = change(&state, &headers, "wrong", "a-new-password", true).await;
        assert!(matches!(result, Err(AppError::Validation(_))));
    }
    change(&state, &headers, "im-a-password", "a-new-password", true)
        .await
        .unwrap();

    for _ in 0..5 {
        let result = change(&state, &headers, "wrong", "another-password", true).await;
        assert!(matches!(result, Err(AppError::Validation(_))));
    }
    let result = change(&state, &headers, "a-new-password", "another-password", true).await;
    assert!(matches!(result, Err(AppError::TooManyRequests(_))));

    assert!(authenticate(&state, &headers).await.is_ok());
    let response = attempt(&state, "john@example.com", "a-new-password").await;
    assert_eq!(response.status(), 200);
}

async fn delete_account(
    state: &AppState,
    headers: &HeaderMap,
    password: &str,
) -> axum::response::Response {
    let user = authenticate(state, &with_csrf_token(headers))
        .await
        .unwrap();
    let deletion = AccountDeletion {
        password: password.to_string(),
    };

    delete_me(State(state.clone()), user, AppJson(deletion))
        .await
        .into_response()
}

async fn add_expense(state: &AppState, email: &str) {
    sqlx::query(
        "WITH new_category AS (
            INSERT INTO category (user_id, label)
                SELECT id, 'Courses' FROM users WHERE email = $1
                RETURNING id, user_id
        )
        INSERT INTO expense (user_id, category_id, month, label, amount)
            SELECT user_id, id, '2026-12', 'Pain', 250 FROM new_category",
    )
    .bind(email)
    .execute(&state.pool)
    .await
    .unwrap();
}

async fn count_rows(state: &AppState) -> (i64, i64, i64, i64) {
    sqlx::query_as(
        "SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM session),
            (SELECT count(*) FROM category), (SELECT count(*) FROM expense)",
    )
    .fetch_one(&state.pool)
    .await
    .unwrap()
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

    register(State(state.clone()), ClientIp(IP), AppJson(registration))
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

#[sqlx::test]
async fn blocks_an_email_after_5_failures_whether_it_exists_or_not(pool: Db) {
    let state = state(pool).await;

    for email in ["john@example.com", "nobody@example.com"] {
        for _ in 0..5 {
            assert_eq!(attempt(&state, email, "wrong").await.status(), 401);
        }

        let variant = format!(" {} ", email.to_uppercase());
        let response = attempt(&state, &variant, "im-a-password").await;

        assert_eq!(response.status(), 429);
        let retry_after: u64 = response.headers()[RETRY_AFTER]
            .to_str()
            .unwrap()
            .parse()
            .unwrap();
        assert!((841..=900).contains(&retry_after));
        let body = axum::body::to_bytes(response.into_body(), 1024)
            .await
            .unwrap();
        assert_eq!(
            body,
            r#"{"message":"Trop de tentatives. Réessaie dans 15 minutes."}"#
        );
    }

    let response = attempt_from(OTHER_IP, &state, "john@example.com", "im-a-password").await;
    assert_eq!(response.status(), 200);
}

#[sqlx::test]
async fn blocks_an_address_after_20_failures_on_different_emails(pool: Db) {
    let state = state(pool).await;

    for index in 0..20 {
        let email = format!("user{index}@example.com");
        assert_eq!(attempt(&state, &email, "wrong").await.status(), 401);
    }

    let response = attempt(&state, "john@example.com", "im-a-password").await;
    assert_eq!(response.status(), 429);
}

#[sqlx::test]
async fn a_successful_login_resets_the_counter_of_the_email(pool: Db) {
    let state = state(pool).await;

    for _ in 0..3 {
        for _ in 0..4 {
            let response = attempt(&state, "john@example.com", "wrong").await;
            assert_eq!(response.status(), 401);
        }

        let response = attempt(&state, "john@example.com", "im-a-password").await;
        assert_eq!(response.status(), 200);
    }
}

#[sqlx::test]
async fn does_not_count_the_successful_logins(pool: Db) {
    let mut state = state(pool).await;
    state.config = Config {
        login_limit_per_ip: 1,
        ..Config::default()
    }
    .into();

    for _ in 0..3 {
        let response = attempt(&state, "john@example.com", "im-a-password").await;
        assert_eq!(response.status(), 200);
    }
}

#[sqlx::test]
async fn keeps_a_logged_in_user_connected_while_logins_are_blocked(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;

    for _ in 0..6 {
        attempt(&state, "john@example.com", "wrong").await;
    }

    assert!(authenticate(&state, &headers).await.is_ok());
}

#[sqlx::test]
async fn blocks_the_sign_ups_of_an_address_after_5_requests(pool: Db) {
    let state = state(pool).await;

    assert_eq!(sign_up(&state, "invalid", "Bob", "bob-password").await, 400);
    assert_eq!(
        sign_up(&state, "john@example.com", "Bob", "bob-password").await,
        409
    );
    for index in 0..4 {
        let email = format!("bob{index}@example.com");
        assert_eq!(sign_up(&state, &email, "Bob", "bob-password").await, 201);
    }

    for email in ["bob5@example.com", "john@example.com"] {
        assert_eq!(sign_up(&state, email, "Bob", "bob-password").await, 429);
    }

    let response = attempt(&state, "john@example.com", "im-a-password").await;
    assert_eq!(response.status(), 200);
}

#[sqlx::test]
async fn deletes_the_account_and_the_data_of_the_logged_in_user_only(pool: Db) {
    let state = state(pool).await;
    create_user(&state.pool, "bob@example.com", "Bob", "bob-password")
        .await
        .unwrap();
    attempt(&state, "bob@example.com", "bob-password").await;
    let current = logged_in(&state).await;
    let other = logged_in(&state).await;
    add_expense(&state, "john@example.com").await;
    add_expense(&state, "bob@example.com").await;
    assert_eq!(count_rows(&state).await, (2, 3, 2, 2));

    let response = delete_account(&state, &current, "im-a-password").await;

    assert_eq!(response.status(), 204);
    let cookie = response.headers()[SET_COOKIE].to_str().unwrap();
    assert!(cookie.starts_with("session=;"));
    assert!(cookie.contains("Max-Age=0"));

    assert_eq!(count_rows(&state).await, (1, 1, 1, 1));
    let owners: Vec<String> = sqlx::query_scalar(
        "SELECT email FROM users
            JOIN session ON session.user_id = users.id
            JOIN category ON category.user_id = users.id
            JOIN expense ON expense.user_id = users.id",
    )
    .fetch_all(&state.pool)
    .await
    .unwrap();
    assert_eq!(owners, ["bob@example.com"]);
    for headers in [&current, &other] {
        let result = authenticate(&state, headers).await;
        assert!(matches!(result, Err(AppError::Unauthorized)));
    }
}

#[sqlx::test]
async fn frees_the_email_of_a_deleted_account(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;
    add_expense(&state, "john@example.com").await;

    delete_account(&state, &headers, "im-a-password").await;

    let response = attempt(&state, "john@example.com", "im-a-password").await;
    assert_eq!(response.status(), 401);
    assert_eq!(
        sign_up(&state, "john@example.com", "John", "a-new-password").await,
        201
    );
    let response = attempt(&state, "john@example.com", "a-new-password").await;
    assert_eq!(response.status(), 200);
    assert_eq!(count_rows(&state).await, (1, 1, 0, 0));
}

#[sqlx::test]
async fn deletes_nothing_when_the_password_is_wrong(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;
    add_expense(&state, "john@example.com").await;

    for password in ["", "wrong"] {
        let response = delete_account(&state, &headers, password).await;

        assert_eq!(response.status(), 400);
        let body = axum::body::to_bytes(response.into_body(), 1024)
            .await
            .unwrap();
        assert_eq!(body, r#"{"message":"Le mot de passe est incorrect"}"#);
    }

    assert_eq!(count_rows(&state).await, (1, 1, 1, 1));
    assert!(authenticate(&state, &headers).await.is_ok());
}

#[sqlx::test]
async fn shares_the_limit_between_the_deletion_and_the_password_change(pool: Db) {
    let state = state(pool).await;
    let headers = logged_in(&state).await;

    for _ in 0..3 {
        let result = change(&state, &headers, "wrong", "a-new-password", true).await;
        assert!(matches!(result, Err(AppError::Validation(_))));
    }
    for _ in 0..2 {
        let response = delete_account(&state, &headers, "wrong").await;
        assert_eq!(response.status(), 400);
    }

    let response = delete_account(&state, &headers, "im-a-password").await;
    assert_eq!(response.status(), 429);
    let result = change(&state, &headers, "im-a-password", "a-new-password", true).await;
    assert!(matches!(result, Err(AppError::TooManyRequests(_))));
    assert_eq!(count_rows(&state).await, (1, 1, 0, 0));
}
