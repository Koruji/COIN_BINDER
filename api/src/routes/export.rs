use crate::auth::AuthUser;
use crate::error::AppError;
use crate::models::export::{DataExport, ExportedCategory, ExportedExpense};
use crate::models::user::User;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::header::{CACHE_CONTROL, CONTENT_DISPOSITION};
use axum::response::IntoResponse;
use chrono::{SubsecRound, Utc};
use std::collections::HashMap;

pub async fn export_data(
    State(state): State<AppState>,
    auth_user: AuthUser,
) -> Result<impl IntoResponse, AppError> {
    let user = sqlx::query_as::<_, User>(
        "SELECT id, email, username, created_at, password_changed_at FROM users WHERE id = $1",
    )
    .bind(auth_user.user_id)
    .fetch_one(&state.pool)
    .await?;

    let mut categories = sqlx::query_as::<_, ExportedCategory>(
        "SELECT id, label, month, created_at FROM category WHERE user_id = $1 ORDER BY id",
    )
    .bind(auth_user.user_id)
    .fetch_all(&state.pool)
    .await?;

    let expenses = sqlx::query_as::<_, ExportedExpense>(
        "SELECT category_id, label, month, amount, created_at
            FROM expense WHERE user_id = $1 ORDER BY month, id",
    )
    .bind(auth_user.user_id)
    .fetch_all(&state.pool)
    .await?;

    let mut expenses_by_category: HashMap<i64, Vec<ExportedExpense>> = HashMap::new();
    for expense in expenses {
        expenses_by_category
            .entry(expense.category_id)
            .or_default()
            .push(expense);
    }

    for category in &mut categories {
        category.expenses = expenses_by_category
            .remove(&category.id)
            .unwrap_or_default();
    }

    Ok((
        [
            (
                CONTENT_DISPOSITION,
                "attachment; filename=\"coin-binder-donnees.json\"",
            ),
            (CACHE_CONTROL, "no-store"),
        ],
        Json(DataExport {
            exported_at: Utc::now().trunc_subsecs(0),
            user,
            categories,
        }),
    ))
}

#[cfg(test)]
#[path = "tests/export.test.rs"]
mod tests;
