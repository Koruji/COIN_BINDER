use super::*;
use crate::auth::MOCK_USER_ID;
use crate::db::create_pool;
use crate::models::expense::NewExpenseForCategory;
use crate::routes::expense::create_category_expense;

async fn state() -> AppState {
    AppState {
        pool: create_pool("sqlite::memory:").await,
    }
}

fn user() -> AuthUser {
    AuthUser {
        user_id: MOCK_USER_ID,
    }
}

async fn create_in(
    state: &AppState,
    label: &str,
    month: Option<&str>,
) -> Result<Category, AppError> {
    let payload = NewCategory {
        label: label.to_string(),
        month: month.map(str::to_string),
    };
    create_category(State(state.clone()), user(), AppJson(payload))
        .await
        .map(|(_, Json(category))| category)
}

async fn create(state: &AppState, label: &str) -> Result<Category, AppError> {
    create_in(state, label, None).await
}

async fn rename(state: &AppState, id: i64, label: &str) -> Result<Category, AppError> {
    let payload = UpdateCategory {
        label: label.to_string(),
    };
    modify_category(Path(id), user(), State(state.clone()), AppJson(payload))
        .await
        .map(|Json(category)| category)
}

async fn list(state: &AppState, month: &str) -> Result<Vec<MonthlyCategory>, AppError> {
    let query = MonthQuery {
        month: Some(month.to_string()),
    };
    list_category(State(state.clone()), user(), Query(query))
        .await
        .map(|Json(categories)| categories)
}

async fn labels(state: &AppState) -> Vec<String> {
    list(state, "2026-11")
        .await
        .unwrap()
        .into_iter()
        .map(|category| category.label)
        .collect()
}

async fn spend(state: &AppState, category_id: i64, amount: i64, month: &str) {
    let payload = NewExpenseForCategory {
        category_id,
        month: month.to_string(),
        label: "Test".to_string(),
        amount,
    };
    let (status, _) = create_category_expense(State(state.clone()), user(), AppJson(payload))
        .await
        .unwrap();

    assert_eq!(status, StatusCode::CREATED);
}

async fn remove(state: &AppState, id: i64) -> Result<StatusCode, AppError> {
    delete_category(Path(id), user(), State(state.clone())).await
}

async fn expense_count(state: &AppState) -> i64 {
    sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM expense")
        .fetch_one(&state.pool)
        .await
        .unwrap()
}

#[tokio::test]
async fn creates_a_trimmed_category_and_lists_it() {
    let state = state().await;

    create(&state, "  Courses ").await.unwrap();

    assert_eq!(labels(&state).await, vec!["Courses"]);
}

#[tokio::test]
async fn rejects_a_blank_or_too_long_label() {
    let state = state().await;

    for label in ["", "   ", &"a".repeat(31)] {
        let result = create(&state, label).await;
        assert!(matches!(result, Err(AppError::Validation(_))));
    }

    assert!(labels(&state).await.is_empty());
}

#[tokio::test]
async fn accepts_a_label_of_thirty_accented_characters() {
    let state = state().await;

    assert!(create(&state, &"é".repeat(30)).await.is_ok());
}

#[tokio::test]
async fn rejects_a_duplicate_label_ignoring_case_and_spaces() {
    let state = state().await;
    create(&state, "Épargne").await.unwrap();

    let result = create(&state, "  épargne ").await;

    assert!(matches!(result, Err(AppError::Conflict(_))));
    assert_eq!(labels(&state).await, vec!["Épargne"]);
}

#[tokio::test]
async fn applies_the_label_rules_when_renaming() {
    let state = state().await;
    create(&state, "Courses").await.unwrap();
    let other = create(&state, "Loisirs").await.unwrap();

    let duplicate = rename(&state, other.id, "courses").await;
    let blank = rename(&state, other.id, " ").await;
    let same = rename(&state, other.id, "LOISIRS").await.unwrap();

    assert!(matches!(duplicate, Err(AppError::Conflict(_))));
    assert!(matches!(blank, Err(AppError::Validation(_))));
    assert_eq!(same.label, "LOISIRS");
}

#[tokio::test]
async fn keeps_the_original_label_when_renaming_fails() {
    let state = state().await;
    create(&state, "Courses").await.unwrap();
    let other = create(&state, "Loisirs").await.unwrap();

    let duplicate = rename(&state, other.id, "courses").await;
    let blank = rename(&state, other.id, " ").await;

    assert!(matches!(duplicate, Err(AppError::Conflict(_))));
    assert!(matches!(blank, Err(AppError::Validation(_))));
    assert_eq!(labels(&state).await, vec!["Courses", "Loisirs"]);
}

#[tokio::test]
async fn keeps_the_expenses_unchanged_when_renaming() {
    let state = state().await;
    let food = create(&state, "Courses").await.unwrap();
    spend(&state, food.id, 300, "2026-11").await;
    spend(&state, food.id, 200, "2026-11").await;

    let renamed = rename(&state, food.id, "Alimentation").await.unwrap();

    let categories = list(&state, "2026-11").await.unwrap();
    assert_eq!(renamed.id, food.id);
    assert_eq!(expense_count(&state).await, 2);
    assert_eq!(categories.len(), 1);
    assert_eq!(categories[0].label, "Alimentation");
    assert_eq!(categories[0].amount, 500);
}

#[tokio::test]
async fn computes_amounts_and_ratios_for_the_month() {
    let state = state().await;
    let mandatory = create(&state, "Obligatoire").await.unwrap();
    let food = create(&state, "Courses").await.unwrap();
    let hobbies = create(&state, "Loisirs").await.unwrap();
    create(&state, "Vide").await.unwrap();

    spend(&state, mandatory.id, 500, "2026-11").await;
    spend(&state, food.id, 300, "2026-11").await;
    spend(&state, hobbies.id, 100, "2026-11").await;
    spend(&state, food.id, 999, "2026-10").await;

    let result: Vec<(i64, f64)> = list(&state, "2026-11")
        .await
        .unwrap()
        .into_iter()
        .map(|category| (category.amount, category.ratio))
        .collect();

    assert_eq!(result, vec![(500, 0.0), (300, 0.75), (100, 0.25), (0, 0.0)]);
}

#[tokio::test]
async fn returns_zero_ratios_when_the_month_has_no_expenses() {
    let state = state().await;
    create(&state, "Obligatoire").await.unwrap();
    let food = create(&state, "Courses").await.unwrap();

    spend(&state, food.id, 300, "2026-10").await;

    let result: Vec<(i64, f64)> = list(&state, "2026-11")
        .await
        .unwrap()
        .into_iter()
        .map(|category| (category.amount, category.ratio))
        .collect();

    assert_eq!(result, vec![(0, 0.0), (0, 0.0)]);
}

#[tokio::test]
async fn lists_a_one_month_category_only_on_its_month() {
    let state = state().await;
    create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();

    let before = list(&state, "2026-11").await.unwrap();
    let during = list(&state, "2026-12").await.unwrap();
    let after = list(&state, "2027-01").await.unwrap();

    assert!(before.is_empty());
    assert_eq!(during.len(), 1);
    assert!(after.is_empty());
}

#[tokio::test]
async fn lists_a_recurring_category_on_every_month() {
    let state = state().await;
    create(&state, "Courses").await.unwrap();

    for month in ["2026-11", "2026-12", "2027-01"] {
        assert_eq!(list(&state, month).await.unwrap().len(), 1);
    }
}

#[tokio::test]
async fn computes_ratios_with_the_one_month_categories_of_the_month_only() {
    let state = state().await;
    let food = create(&state, "Courses").await.unwrap();
    let gifts = create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();

    spend(&state, food.id, 300, "2026-12").await;
    spend(&state, gifts.id, 100, "2026-12").await;
    spend(&state, food.id, 200, "2027-01").await;

    let december: Vec<(String, f64)> = list(&state, "2026-12")
        .await
        .unwrap()
        .into_iter()
        .map(|category| (category.label, category.ratio))
        .collect();
    let january: Vec<(String, f64)> = list(&state, "2027-01")
        .await
        .unwrap()
        .into_iter()
        .map(|category| (category.label, category.ratio))
        .collect();

    assert_eq!(
        december,
        vec![("Courses".to_string(), 0.75), ("Cadeaux".to_string(), 0.25)]
    );
    assert_eq!(january, vec![("Courses".to_string(), 1.0)]);
}

#[tokio::test]
async fn keeps_the_month_of_a_one_month_category() {
    let state = state().await;

    let one_month = create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();
    let recurring = create(&state, "Courses").await.unwrap();

    assert_eq!(one_month.month.as_deref(), Some("2026-12"));
    assert_eq!(recurring.month, None);
}

#[tokio::test]
async fn rejects_an_invalid_month_on_creation() {
    let state = state().await;

    let result = create_in(&state, "Cadeaux", Some("2026-13")).await;

    assert!(matches!(result, Err(AppError::Validation(_))));
}

#[tokio::test]
async fn accepts_the_same_label_on_one_month_categories_of_different_months() {
    let state = state().await;
    create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();

    let result = create_in(&state, "cadeaux", Some("2027-03")).await;

    assert!(result.is_ok());
}

#[tokio::test]
async fn rejects_the_same_label_on_one_month_categories_of_the_same_month() {
    let state = state().await;
    create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();

    let result = create_in(&state, "Cadeaux", Some("2026-12")).await;

    assert!(matches!(result, Err(AppError::Conflict(_))));
}

#[tokio::test]
async fn rejects_a_one_month_category_named_like_a_recurring_one() {
    let state = state().await;
    create(&state, "Courses").await.unwrap();

    let result = create_in(&state, "Courses", Some("2026-12")).await;

    assert!(matches!(result, Err(AppError::Conflict(_))));
}

#[tokio::test]
async fn rejects_a_recurring_category_named_like_a_one_month_one() {
    let state = state().await;
    create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();

    let result = create(&state, "Cadeaux").await;

    assert!(matches!(result, Err(AppError::Conflict(_))));
}

#[tokio::test]
async fn keeps_the_month_when_renaming_a_one_month_category() {
    let state = state().await;
    let gifts = create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();

    let renamed = rename(&state, gifts.id, "Fêtes").await.unwrap();

    assert_eq!(renamed.label, "Fêtes");
    assert_eq!(renamed.month.as_deref(), Some("2026-12"));
}

#[tokio::test]
async fn accepts_renaming_a_one_month_category_like_one_of_another_month() {
    let state = state().await;
    create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();
    let party = create_in(&state, "Fêtes", Some("2027-03")).await.unwrap();

    let result = rename(&state, party.id, "cadeaux").await;

    assert!(result.is_ok());
}

#[tokio::test]
async fn rejects_renaming_a_one_month_category_like_one_of_the_same_month() {
    let state = state().await;
    create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();
    let party = create_in(&state, "Fêtes", Some("2026-12")).await.unwrap();

    let result = rename(&state, party.id, "Cadeaux").await;

    assert!(matches!(result, Err(AppError::Conflict(_))));
}

#[tokio::test]
async fn rejects_renaming_a_one_month_category_like_a_recurring_one() {
    let state = state().await;
    create(&state, "Courses").await.unwrap();
    let gifts = create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();

    let result = rename(&state, gifts.id, "Courses").await;

    assert!(matches!(result, Err(AppError::Conflict(_))));
}

#[tokio::test]
async fn rejects_renaming_a_recurring_category_like_a_one_month_one() {
    let state = state().await;
    create_in(&state, "Cadeaux", Some("2026-12")).await.unwrap();
    let food = create(&state, "Courses").await.unwrap();

    let result = rename(&state, food.id, "Cadeaux").await;

    assert!(matches!(result, Err(AppError::Conflict(_))));
}

#[tokio::test]
async fn returns_not_found_when_renaming_a_missing_category() {
    let state = state().await;

    let result = rename(&state, 9999, "Cadeaux").await;

    assert!(matches!(result, Err(AppError::NotFound)));
}

#[tokio::test]
async fn rejects_a_missing_or_invalid_month() {
    let state = state().await;

    for month in [None, Some("2026-13".to_string())] {
        let query = Query(MonthQuery { month });
        let result = list_category(State(state.clone()), user(), query).await;
        assert!(matches!(result, Err(AppError::Validation(_))));
    }
}

#[tokio::test]
async fn deletes_a_category_and_keeps_the_others() {
    let state = state().await;
    let removed = create(&state, "Courses").await.unwrap();
    create(&state, "Loisirs").await.unwrap();

    let status = remove(&state, removed.id).await.unwrap();

    assert_eq!(status, StatusCode::NO_CONTENT);
    assert_eq!(labels(&state).await, vec!["Loisirs"]);
}

#[tokio::test]
async fn deletes_the_expenses_of_the_removed_category_only() {
    let state = state().await;
    let removed = create(&state, "Courses").await.unwrap();
    let kept = create(&state, "Loisirs").await.unwrap();
    spend(&state, removed.id, 100, "2026-11").await;
    spend(&state, removed.id, 200, "2026-10").await;
    spend(&state, kept.id, 300, "2026-11").await;

    remove(&state, removed.id).await.unwrap();

    assert_eq!(expense_count(&state).await, 1);
    let remaining = list(&state, "2026-11").await.unwrap();
    assert_eq!(remaining.len(), 1);
    assert_eq!(remaining[0].amount, 300);
}

#[tokio::test]
async fn returns_not_found_when_deleting_a_missing_category() {
    let state = state().await;
    let category = create(&state, "Courses").await.unwrap();

    let unknown = remove(&state, category.id + 1).await;
    assert!(matches!(unknown, Err(AppError::NotFound)));
    assert_eq!(labels(&state).await, vec!["Courses"]);

    remove(&state, category.id).await.unwrap();
    let twice = remove(&state, category.id).await;

    assert!(matches!(twice, Err(AppError::NotFound)));
    assert!(labels(&state).await.is_empty());
}
