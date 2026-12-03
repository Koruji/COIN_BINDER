use super::*;
use crate::auth::MOCK_USER_ID;
use crate::db::create_pool;
use crate::json::AppJson;
use crate::models::category::NewCategory;
use crate::models::expense::NewExpenseForCategory;
use crate::routes::category::create_category;
use crate::routes::expense::create_category_expense;
use axum::http::StatusCode;

fn user() -> AuthUser {
    AuthUser {
        user_id: MOCK_USER_ID,
    }
}

async fn state() -> AppState {
    AppState {
        pool: create_pool("sqlite::memory:").await,
    }
}

async fn spend(state: &AppState, label: &str, amount: i64) {
    let payload = NewCategory {
        label: label.to_string(),
        month: None,
    };
    let (_, Json(category)) = create_category(State(state.clone()), user(), AppJson(payload))
        .await
        .unwrap();
    let payload = NewExpenseForCategory {
        category_id: category.id,
        month: "2026-11".to_string(),
        label: "Test".to_string(),
        amount,
    };
    let (status, _) = create_category_expense(State(state.clone()), user(), AppJson(payload))
        .await
        .unwrap();

    assert_eq!(status, StatusCode::CREATED);
}

async fn totals(state: &AppState, month: &str) -> Result<(i64, i64), AppError> {
    let query = Query(MonthQuery {
        month: Some(month.to_string()),
    });
    get_summary(State(state.clone()), user(), query)
        .await
        .map(|Json(summary)| (summary.expenses, summary.categories_expenses))
}

#[tokio::test]
async fn sums_the_month_with_and_without_mandatory_expenses() {
    let state = state().await;
    spend(&state, "Obligatoire", 500).await;
    spend(&state, "Courses", 300).await;

    assert_eq!(totals(&state, "2026-11").await.unwrap(), (800, 300));
    assert_eq!(totals(&state, "2026-10").await.unwrap(), (0, 0));
}

#[tokio::test]
async fn rejects_an_invalid_month() {
    let state = state().await;

    let result = totals(&state, "2026-00").await;

    assert!(matches!(result, Err(AppError::Validation(_))));
}
