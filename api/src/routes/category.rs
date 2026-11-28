use crate::auth::AuthUser;
use crate::error::AppError;
use crate::json::AppJson;
use crate::models::category::{Category, NewCategory, UpdateCategory};
use crate::state::AppState;
use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;

const LABEL_MAX_LENGTH: usize = 30;

fn validate_label(label: &str) -> Result<String, AppError> {
    let label = label.trim();

    if label.is_empty() {
        return Err(AppError::Validation(
            "Le nom de la catégorie est obligatoire".to_string(),
        ));
    }

    if label.chars().count() > LABEL_MAX_LENGTH {
        return Err(AppError::Validation(format!(
            "Le nom de la catégorie ne doit pas dépasser {LABEL_MAX_LENGTH} caractères"
        )));
    }

    Ok(label.to_string())
}

pub async fn list_category(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<Json<Vec<Category>>, AppError> {
    let categories = sqlx::query_as::<_, Category>("SELECT * FROM category WHERE user_id = ?")
        .bind(auth_user.user_id)
        .fetch_all(&state.pool)
        .await?;

    Ok(Json(categories))
}

pub async fn create_category(
    State(state): State<AppState>,
    auth_user: AuthUser,
    AppJson(payload): AppJson<NewCategory>,
) -> Result<(StatusCode, Json<Category>), AppError> {
    let label = validate_label(&payload.label)?;

    let labels = sqlx::query_scalar::<_, String>("SELECT label FROM category WHERE user_id = ?")
        .bind(auth_user.user_id)
        .fetch_all(&state.pool)
        .await?;

    if labels
        .iter()
        .any(|existing| existing.trim().to_lowercase() == label.to_lowercase())
    {
        return Err(AppError::Conflict(
            "Une catégorie porte déjà ce nom".to_string(),
        ));
    }

    let category = sqlx::query_as::<_, Category>(
        "INSERT INTO category (user_id, label) VALUES (?, ?) RETURNING *",
    )
    .bind(auth_user.user_id)
    .bind(label)
    .fetch_one(&state.pool)
    .await?;

    Ok((StatusCode::CREATED, Json(category)))
}

pub async fn get_category_by_id(
    Path(id): Path<i64>,
    auth_user: AuthUser,
    State(state): State<AppState>,
) -> Result<Json<Category>, AppError> {
    let category =
        sqlx::query_as::<_, Category>("SELECT * FROM category WHERE id = ? AND user_id = ?")
            .bind(id)
            .bind(auth_user.user_id)
            .fetch_optional(&state.pool)
            .await?
            .ok_or(AppError::NotFound)?;

    Ok(Json(category))
}

pub async fn modify_category(
    Path(id): Path<i64>,
    auth_user: AuthUser,
    State(state): State<AppState>,
    AppJson(payload): AppJson<UpdateCategory>,
) -> Result<Json<Category>, AppError> {
    let label = validate_label(&payload.label)?;

    let labels =
        sqlx::query_scalar::<_, String>("SELECT label FROM category WHERE user_id = ? AND id != ?")
            .bind(auth_user.user_id)
            .bind(id)
            .fetch_all(&state.pool)
            .await?;

    if labels
        .iter()
        .any(|existing| existing.trim().to_lowercase() == label.to_lowercase())
    {
        return Err(AppError::Conflict(
            "Une catégorie porte déjà ce nom".to_string(),
        ));
    }

    let category = sqlx::query_as::<_, Category>(
        "UPDATE category SET label = ? WHERE id = ? AND user_id = ? RETURNING *",
    )
    .bind(label)
    .bind(id)
    .bind(auth_user.user_id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AppError::NotFound)?;

    Ok(Json(category))
}

pub async fn delete_category(
    Path(id): Path<i64>,
    auth_user: AuthUser,
    State(state): State<AppState>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("DELETE FROM category WHERE id = ? AND user_id = ?")
        .bind(id)
        .bind(auth_user.user_id)
        .execute(&state.pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }

    Ok(StatusCode::NO_CONTENT)
}

#[cfg(test)]
mod tests {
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
}
