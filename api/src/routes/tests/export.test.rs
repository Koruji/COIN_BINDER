use super::*;
use crate::config::Config;
use crate::db::{Db, create_user};
use axum::http::HeaderMap;
use serde_json::Value;

async fn account(state: &AppState, email: &str, username: &str) -> i64 {
    create_user(&state.pool, email, username, "im-a-password")
        .await
        .unwrap()
}

async fn add_category(state: &AppState, user_id: i64, label: &str) -> i64 {
    sqlx::query_scalar("INSERT INTO category (user_id, label) VALUES ($1, $2) RETURNING id")
        .bind(user_id)
        .bind(label)
        .fetch_one(&state.pool)
        .await
        .unwrap()
}

async fn add_expense(state: &AppState, user_id: i64, category_id: i64, label: &str, amount: i64) {
    sqlx::query(
        "INSERT INTO expense (user_id, category_id, month, label, amount)
            VALUES ($1, $2, '2026-12', $3, $4)",
    )
    .bind(user_id)
    .bind(category_id)
    .bind(label)
    .bind(amount)
    .execute(&state.pool)
    .await
    .unwrap();
}

async fn export(state: &AppState, user_id: i64) -> (HeaderMap, Value) {
    let response = export_data(State(state.clone()), AuthUser { user_id })
        .await
        .into_response();
    assert_eq!(response.status(), 200);

    let headers = response.headers().clone();
    let body = axum::body::to_bytes(response.into_body(), 10_000)
        .await
        .unwrap();

    (headers, serde_json::from_slice(&body).unwrap())
}

fn fields(value: &Value) -> Vec<&String> {
    value.as_object().unwrap().keys().collect()
}

#[sqlx::test]
async fn exports_the_profile_the_categories_and_the_expenses_as_a_file(pool: Db) {
    let state = AppState::new(pool, Config::default());
    let john = account(&state, "john@example.com", "John").await;
    let food = add_category(&state, john, "Courses").await;
    add_category(&state, john, "Loisirs").await;
    add_expense(&state, john, food, "Marché", 1250).await;
    add_expense(&state, john, food, "Boulangerie", 320).await;

    let (headers, data) = export(&state, john).await;

    assert_eq!(
        headers[CONTENT_DISPOSITION],
        "attachment; filename=\"coin-binder-donnees.json\""
    );
    assert_eq!(headers[CACHE_CONTROL], "no-store");
    assert!(!data["exported_at"].as_str().unwrap().contains('.'));
    assert_eq!(data["user"]["email"], "john@example.com");
    assert_eq!(data["user"]["username"], "John");

    let categories = data["categories"].as_array().unwrap();
    assert_eq!(categories.len(), 2);
    assert_eq!(categories[0]["label"], "Courses");
    assert_eq!(categories[0]["expenses"][0]["label"], "Marché");
    assert_eq!(categories[0]["expenses"][0]["month"], "2026-12");
    assert_eq!(categories[0]["expenses"][0]["amount_cents"], 1250);
    assert_eq!(categories[0]["expenses"][1]["label"], "Boulangerie");
    assert_eq!(categories[1]["label"], "Loisirs");
    assert_eq!(categories[1]["expenses"], serde_json::json!([]));
}

#[sqlx::test]
async fn never_exports_the_data_of_another_account(pool: Db) {
    let state = AppState::new(pool, Config::default());
    let john = account(&state, "john@example.com", "John").await;
    let jane = account(&state, "jane@example.com", "Jane").await;
    let food = add_category(&state, john, "Courses").await;
    let secret = add_category(&state, jane, "Cadeaux").await;
    add_expense(&state, john, food, "Marché", 1250).await;
    add_expense(&state, jane, secret, "Surprise", 9900).await;

    let (_, data) = export(&state, john).await;

    let text = data.to_string();
    assert!(text.contains("Marché"));
    for private in ["jane@example.com", "Jane", "Cadeaux", "Surprise", "9900"] {
        assert!(!text.contains(private), "{private}");
    }
}

#[sqlx::test]
async fn exports_only_the_expected_fields(pool: Db) {
    let state = AppState::new(pool, Config::default());
    let john = account(&state, "john@example.com", "John").await;
    let food = add_category(&state, john, "Courses").await;
    add_expense(&state, john, food, "Marché", 1250).await;

    let (_, data) = export(&state, john).await;

    assert_eq!(fields(&data), ["categories", "exported_at", "user"]);
    assert_eq!(
        fields(&data["user"]),
        [
            "created_at",
            "email",
            "id",
            "password_changed_at",
            "username"
        ]
    );
    let category = &data["categories"][0];
    assert_eq!(
        fields(category),
        ["created_at", "expenses", "label", "month"]
    );
    assert_eq!(
        fields(&category["expenses"][0]),
        ["amount_cents", "created_at", "label", "month"]
    );
}
