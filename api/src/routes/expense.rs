use crate::auth::AuthUser;
use crate::error::AppError;
use crate::json::AppJson;
use crate::models::expense::{Expense, NewExpenseForCategory, UpdateExpense};
use crate::state::AppState;
use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;

const LABEL_MAX_LENGTH: usize = 50;

// ---------------- VALIDATIONS ---------------- //
fn validate_label(label: &str) -> Result<String, AppError> {
    let label = label.trim();

    if label.is_empty() {
        return Err(AppError::Validation(
            "Le libellé est obligatoire".to_string(),
        ));
    }

    if label.chars().count() > LABEL_MAX_LENGTH {
        return Err(AppError::Validation(format!(
            "Le libellé ne doit pas dépasser {LABEL_MAX_LENGTH} caractères"
        )));
    }

    Ok(label.to_string())
}

fn validate_amount(amount: i64) -> Result<(), AppError> {
    if amount <= 0 {
        return Err(AppError::Validation(
            "Le montant saisi doit être supérieur à 0.".to_string(),
        ));
    }

    Ok(())
}

pub(super) fn validate_month(month: &str) -> Result<(), AppError> {
    let valid = matches!(
        month.split_once('-'),
        Some((year, number))
            if year.len() == 4
                && number.len() == 2
                && year.chars().chain(number.chars()).all(|c| c.is_ascii_digit())
                && matches!(number.parse::<u8>(), Ok(1..=12))
    );

    if !valid {
        return Err(AppError::Validation(
            "Le mois doit être au format YYYY-MM".to_string(),
        ));
    }

    Ok(())
}

// ---------------- ENDPOINTS ---------------- //
pub async fn list_category_expense(
    Path(category_id): Path<i64>,
    auth_user: AuthUser,
    State(state): State<AppState>,
) -> Result<Json<Vec<Expense>>, AppError> {
    sqlx::query_scalar::<_, i64>("SELECT id FROM category WHERE id = $1 AND user_id = $2")
        .bind(category_id)
        .bind(auth_user.user_id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::NotFound)?;

    let expenses = sqlx::query_as::<_, Expense>(
        "SELECT * FROM expense WHERE category_id = $1 AND user_id = $2 ORDER BY id",
    )
    .bind(category_id)
    .bind(auth_user.user_id)
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(expenses))
}

pub async fn get_expense_by_id(
    Path(id): Path<i64>,
    auth_user: AuthUser,
    State(state): State<AppState>,
) -> Result<Json<Expense>, AppError> {
    let expense =
        sqlx::query_as::<_, Expense>("SELECT * FROM expense WHERE id = $1 AND user_id = $2")
            .bind(id)
            .bind(auth_user.user_id)
            .fetch_optional(&state.pool)
            .await?
            .ok_or(AppError::NotFound)?;

    Ok(Json(expense))
}

pub async fn create_category_expense(
    State(state): State<AppState>,
    auth_user: AuthUser,
    AppJson(payload): AppJson<NewExpenseForCategory>,
) -> Result<(StatusCode, Json<Expense>), AppError> {
    let label = validate_label(&payload.label)?;
    validate_amount(payload.amount)?;
    validate_month(&payload.month)?;

    sqlx::query_scalar::<_, i64>("SELECT id FROM category WHERE id = $1 AND user_id = $2")
        .bind(payload.category_id)
        .bind(auth_user.user_id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::Validation("Catégorie inconnue".to_string()))?;

    let expense = sqlx::query_as::<_, Expense>(
        "INSERT INTO expense (user_id, category_id, month, label, amount) VALUES ($1, $2, $3, $4, $5) RETURNING *"
    )
        .bind(auth_user.user_id)
        .bind(payload.category_id)
        .bind(payload.month)
        .bind(label)
        .bind(payload.amount)
        .fetch_one(&state.pool)
        .await?;

    Ok((StatusCode::CREATED, Json(expense)))
}

pub async fn modify_expense(
    Path(id): Path<i64>,
    auth_user: AuthUser,
    State(state): State<AppState>,
    AppJson(payload): AppJson<UpdateExpense>,
) -> Result<Json<Expense>, AppError> {
    let label = validate_label(&payload.label)?;
    validate_amount(payload.amount)?;

    if let Some(category_id) = payload.category_id {
        sqlx::query_scalar::<_, i64>("SELECT id FROM category WHERE id = $1 AND user_id = $2")
            .bind(category_id)
            .bind(auth_user.user_id)
            .fetch_optional(&state.pool)
            .await?
            .ok_or(AppError::Validation("Catégorie inconnue".to_string()))?;
    }

    let expense = sqlx::query_as::<_, Expense>(
        "UPDATE expense SET label = $1, amount = $2, category_id = COALESCE($3, category_id) WHERE id = $4 AND user_id = $5 RETURNING *"
    )
        .bind(label)
        .bind(payload.amount)
        .bind(payload.category_id)
        .bind(id)
        .bind(auth_user.user_id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::NotFound)?;

    Ok(Json(expense))
}

pub async fn delete_expense(
    Path(id): Path<i64>,
    auth_user: AuthUser,
    State(state): State<AppState>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("DELETE FROM expense WHERE id = $1 AND user_id = $2")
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
#[path = "tests/expense.test.rs"]
mod tests;
