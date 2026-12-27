use super::*;
use crate::auth::MOCK_USER_ID;
use crate::db::{Db, create_mock_user};
use crate::models::category::NewCategory;
use crate::routes::category::{create_category, get_category_by_id};

fn user() -> AuthUser {
    AuthUser {
        user_id: MOCK_USER_ID,
    }
}

async fn setup(pool: Db) -> (AppState, i64) {
    create_mock_user(&pool).await;

    let state = AppState::new(pool, crate::config::Config::default());
    let payload = NewCategory {
        label: "Courses".to_string(),
        month: None,
    };
    let (_, Json(category)) = create_category(State(state.clone()), user(), AppJson(payload))
        .await
        .unwrap();

    (state, category.id)
}

fn new_expense(category_id: i64, label: &str, amount: i64, month: &str) -> NewExpenseForCategory {
    NewExpenseForCategory {
        category_id,
        month: month.to_string(),
        label: label.to_string(),
        amount,
    }
}

async fn create(state: &AppState, payload: NewExpenseForCategory) -> Result<Expense, AppError> {
    create_category_expense(State(state.clone()), user(), AppJson(payload))
        .await
        .map(|(_, Json(expense))| expense)
}

async fn modify(state: &AppState, id: i64, label: &str, amount: i64) -> Result<Expense, AppError> {
    let payload = UpdateExpense {
        label: label.to_string(),
        category_id: None,
        amount,
    };
    modify_expense(Path(id), user(), State(state.clone()), AppJson(payload))
        .await
        .map(|Json(expense)| expense)
}

async fn remove(state: &AppState, id: i64) -> Result<StatusCode, AppError> {
    delete_expense(Path(id), user(), State(state.clone())).await
}

async fn expense_count(state: &AppState, category_id: i64) -> usize {
    let Json(expenses) = list_category_expense(Path(category_id), user(), State(state.clone()))
        .await
        .unwrap();
    expenses.len()
}

async fn category_total(state: &AppState, category_id: i64) -> i64 {
    let Json(category) = get_category_by_id(Path(category_id), user(), State(state.clone()))
        .await
        .unwrap();
    category.amount
}

#[sqlx::test]
async fn creates_an_expense_in_its_category_and_month(pool: Db) {
    let (state, category_id) = setup(pool).await;

    let expense = create(&state, new_expense(category_id, "  Lidl ", 8900, "2026-10"))
        .await
        .unwrap();

    assert_eq!(expense.label, "Lidl");
    assert_eq!(expense.amount, 8900);
    assert_eq!(expense.category_id, category_id);
    assert_eq!(expense.month, "2026-10");
    assert_eq!(expense_count(&state, category_id).await, 1);
}

#[sqlx::test]
async fn adds_expenses_to_the_category_total_in_cents(pool: Db) {
    let (state, category_id) = setup(pool).await;

    for amount in [10, 20, 115] {
        create(&state, new_expense(category_id, "Lidl", amount, "2026-10"))
            .await
            .unwrap();
    }

    assert_eq!(category_total(&state, category_id).await, 145);
}

#[sqlx::test]
async fn rejects_invalid_expenses_without_creating_them(pool: Db) {
    let (state, category_id) = setup(pool).await;
    let invalid = [
        new_expense(category_id, "", 100, "2026-10"),
        new_expense(category_id, "   ", 100, "2026-10"),
        new_expense(category_id, "Lidl", 0, "2026-10"),
        new_expense(category_id, "Lidl", -1, "2026-10"),
        new_expense(category_id, "Lidl", 100, ""),
        new_expense(category_id, "Lidl", 100, "2026-00"),
        new_expense(category_id, "Lidl", 100, "2026-13"),
        new_expense(category_id, "Lidl", 100, "2026-1"),
        new_expense(category_id, "Lidl", 100, "2026-10-01"),
        new_expense(category_id + 1, "Lidl", 100, "2026-10"),
        new_expense(category_id, &"a".repeat(51), 100, "2026-10"),
    ];

    for payload in invalid {
        let result = create(&state, payload).await;
        assert!(matches!(result, Err(AppError::Validation(_))));
    }

    assert_eq!(expense_count(&state, category_id).await, 0);
    assert_eq!(category_total(&state, category_id).await, 0);
}

#[sqlx::test]
async fn applies_the_rules_when_modifying_an_expense(pool: Db) {
    let (state, category_id) = setup(pool).await;
    let expense = create(&state, new_expense(category_id, "Lidl", 100, "2026-10"))
        .await
        .unwrap();

    let blank = modify(&state, expense.id, " ", 200).await;
    let zero = modify(&state, expense.id, "Lidl", 0).await;

    assert!(matches!(blank, Err(AppError::Validation(_))));
    assert!(matches!(zero, Err(AppError::Validation(_))));
    assert_eq!(category_total(&state, category_id).await, 100);

    let updated = modify(&state, expense.id, " Leclerc ", 250).await.unwrap();

    assert_eq!(updated.label, "Leclerc");
    assert_eq!(updated.amount, 250);
    assert_eq!(category_total(&state, category_id).await, 250);
}

#[sqlx::test]
async fn modifies_only_the_label_and_the_amount(pool: Db) {
    let (state, category_id) = setup(pool).await;
    let expense = create(&state, new_expense(category_id, "Lidl", 100, "2026-10"))
        .await
        .unwrap();

    let updated = modify(&state, expense.id, "Leclerc", 250).await.unwrap();

    assert_eq!(updated.id, expense.id);
    assert_eq!(updated.category_id, category_id);
    assert_eq!(updated.month, "2026-10");
    assert_eq!(expense_count(&state, category_id).await, 1);
}

#[sqlx::test]
async fn returns_not_found_when_modifying_a_missing_expense(pool: Db) {
    let (state, category_id) = setup(pool).await;
    let expense = create(&state, new_expense(category_id, "Lidl", 100, "2026-10"))
        .await
        .unwrap();

    let unknown = modify(&state, expense.id + 1, "Leclerc", 250).await;
    assert!(matches!(unknown, Err(AppError::NotFound)));

    remove(&state, expense.id).await.unwrap();
    let deleted = modify(&state, expense.id, "Leclerc", 250).await;

    assert!(matches!(deleted, Err(AppError::NotFound)));
    assert_eq!(category_total(&state, category_id).await, 0);
}

#[sqlx::test]
async fn deletes_an_expense_and_updates_the_category_total(pool: Db) {
    let (state, category_id) = setup(pool).await;
    let kept = create(&state, new_expense(category_id, "Lidl", 100, "2026-10"))
        .await
        .unwrap();
    let removed = create(&state, new_expense(category_id, "Leclerc", 250, "2026-10"))
        .await
        .unwrap();

    let status = remove(&state, removed.id).await.unwrap();

    assert_eq!(status, StatusCode::NO_CONTENT);
    assert_eq!(expense_count(&state, category_id).await, 1);
    assert_eq!(category_total(&state, category_id).await, 100);

    let gone = get_expense_by_id(Path(removed.id), user(), State(state.clone())).await;
    assert!(matches!(gone, Err(AppError::NotFound)));

    let still_there = get_expense_by_id(Path(kept.id), user(), State(state.clone())).await;
    assert!(still_there.is_ok());
}

#[sqlx::test]
async fn returns_not_found_when_deleting_a_missing_expense(pool: Db) {
    let (state, category_id) = setup(pool).await;
    let expense = create(&state, new_expense(category_id, "Lidl", 100, "2026-10"))
        .await
        .unwrap();

    let unknown = remove(&state, expense.id + 1).await;
    assert!(matches!(unknown, Err(AppError::NotFound)));
    assert_eq!(expense_count(&state, category_id).await, 1);

    remove(&state, expense.id).await.unwrap();
    let twice = remove(&state, expense.id).await;

    assert!(matches!(twice, Err(AppError::NotFound)));
    assert_eq!(expense_count(&state, category_id).await, 0);
    assert_eq!(category_total(&state, category_id).await, 0);
}

#[sqlx::test]
async fn keeps_html_and_accents_as_plain_text(pool: Db) {
    let (state, category_id) = setup(pool).await;

    for label in [r#"<img src=x onerror="alert(1)">"#, &"é".repeat(50)] {
        let expense = create(&state, new_expense(category_id, label, 100, "2026-10"))
            .await
            .unwrap();

        assert_eq!(expense.label, label);
    }
}

#[sqlx::test]
async fn keeps_the_order_of_the_expenses_after_a_change(pool: Db) {
    let (state, category_id) = setup(pool).await;
    for label in ["Lidl", "Leclerc", "Auchan"] {
        create(&state, new_expense(category_id, label, 100, "2026-10"))
            .await
            .unwrap();
    }
    modify(&state, 1, "Aldi", 200).await.unwrap();

    let Json(expenses) = list_category_expense(Path(category_id), user(), State(state))
        .await
        .unwrap();
    let labels: Vec<String> = expenses.into_iter().map(|expense| expense.label).collect();

    assert_eq!(labels, ["Aldi", "Leclerc", "Auchan"]);
}

#[sqlx::test]
async fn sends_dates_in_utc_without_fractions(pool: Db) {
    let (state, category_id) = setup(pool).await;

    let expense = create(&state, new_expense(category_id, "Lidl", 100, "2026-10"))
        .await
        .unwrap();

    let json = serde_json::to_value(expense).unwrap();
    let date = json["created_at"].as_str().unwrap();
    assert_eq!(date.len(), "2026-10-01T09:30:00Z".len());
    assert!(date.ends_with('Z'));
}
