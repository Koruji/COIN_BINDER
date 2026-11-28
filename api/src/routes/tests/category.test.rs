use super::*;
use crate::auth::MOCK_USER_ID;
use crate::db::create_pool;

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

async fn create(state: &AppState, label: &str) -> Result<Category, AppError> {
    let payload = NewCategory {
        label: label.to_string(),
    };
    create_category(State(state.clone()), user(), AppJson(payload))
        .await
        .map(|(_, Json(category))| category)
}

async fn rename(state: &AppState, id: i64, label: &str) -> Result<Category, AppError> {
    let payload = UpdateCategory {
        label: label.to_string(),
    };
    modify_category(Path(id), user(), State(state.clone()), AppJson(payload))
        .await
        .map(|Json(category)| category)
}

async fn labels(state: &AppState) -> Vec<String> {
    let Json(categories) = list_category(State(state.clone()), user()).await.unwrap();
    categories
        .into_iter()
        .map(|category| category.label)
        .collect()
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
