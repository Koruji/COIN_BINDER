use crate::auth::AuthUser;
use crate::error::AppError;
use crate::json::AppJson;
use crate::models::category::{Category, MonthlyCategory, NewCategory, UpdateCategory};
use crate::models::summary::MonthQuery;
use crate::routes::expense::validate_month;
use crate::state::AppState;
use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;

const LABEL_MAX_LENGTH: usize = 30;
const MANDATORY_LABEL: &str = "obligatoire";

// ---------------- VALIDATIONS ---------------- //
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

fn is_mandatory(label: &str) -> bool {
    label.trim().to_lowercase() == MANDATORY_LABEL
}

fn has_name_conflict(
    existing: &[(String, Option<String>)],
    label: &str,
    month: Option<&str>,
) -> Result<(), AppError> {
    if existing.iter().any(|(existing_label, existing_month)| {
        existing_label.trim().to_lowercase() == label.to_lowercase()
            && (existing_month.is_none() || month.is_none() || existing_month.as_deref() == month)
    }) {
        return Err(AppError::Conflict(
            "Une catégorie porte déjà ce nom".to_string(),
        ));
    }

    Ok(())
}

// ---------------- ENDPOINTS ---------------- //
pub async fn list_category(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(query): Query<MonthQuery>,
) -> Result<Json<Vec<MonthlyCategory>>, AppError> {
    let month = query.month.unwrap_or_default();
    validate_month(&month)?;

    let categories = sqlx::query_as::<_, Category>(
        "SELECT c.id, c.user_id, c.label, COALESCE(SUM(e.amount), 0)::BIGINT AS amount, c.month, c.created_at 
            FROM category c LEFT JOIN expense e ON e.category_id = c.id AND e.month = $1 
            WHERE c.user_id = $2 AND (c.month IS NULL OR c.month = $3) GROUP BY c.id ORDER BY c.id",
        )
        .bind(&month)
        .bind(auth_user.user_id)
        .bind(&month)
        .fetch_all(&state.pool)
        .await?;

    let categories_total: i64 = categories
        .iter()
        .filter(|category| !is_mandatory(&category.label))
        .map(|category| category.amount)
        .sum();

    let categories = categories
        .into_iter()
        .map(|category| {
            let ratio = if is_mandatory(&category.label) || categories_total == 0 {
                0.0
            } else {
                category.amount as f64 / categories_total as f64
            };

            MonthlyCategory {
                id: category.id,
                user_id: category.user_id,
                label: category.label,
                amount: category.amount,
                ratio,
                month: category.month,
                created_at: category.created_at,
            }
        })
        .collect();

    Ok(Json(categories))
}

pub async fn create_category(
    State(state): State<AppState>,
    auth_user: AuthUser,
    AppJson(payload): AppJson<NewCategory>,
) -> Result<(StatusCode, Json<Category>), AppError> {
    let label = validate_label(&payload.label)?;

    if let Some(month) = &payload.month {
        validate_month(month)?;
    }

    let existing = sqlx::query_as::<_, (String, Option<String>)>(
        "SELECT label, month FROM category WHERE user_id = $1",
    )
    .bind(auth_user.user_id)
    .fetch_all(&state.pool)
    .await?;

    has_name_conflict(&existing, &label, payload.month.as_deref())?;

    let category = sqlx::query_as::<_, Category>(
        "INSERT INTO category (user_id, label, month) VALUES ($1, $2, $3) RETURNING *",
    )
    .bind(auth_user.user_id)
    .bind(label)
    .bind(payload.month)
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
        sqlx::query_as::<_, Category>("SELECT * FROM category WHERE id = $1 AND user_id = $2")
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
    let own_month = sqlx::query_scalar::<_, Option<String>>(
        "SELECT month FROM category WHERE id = $1 AND user_id = $2",
    )
    .bind(id)
    .bind(auth_user.user_id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AppError::NotFound)?;

    let existing = sqlx::query_as::<_, (String, Option<String>)>(
        "SELECT label, month FROM category WHERE user_id = $1 AND id != $2",
    )
    .bind(auth_user.user_id)
    .bind(id)
    .fetch_all(&state.pool)
    .await?;

    has_name_conflict(&existing, &label, own_month.as_deref())?;

    let category = sqlx::query_as::<_, Category>(
        "UPDATE category SET label = $1 WHERE id = $2 AND user_id = $3 RETURNING *",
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
    let result = sqlx::query("DELETE FROM category WHERE id = $1 AND user_id = $2")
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
#[path = "tests/category.test.rs"]
mod tests;
