use crate::auth::AuthUser;
use crate::error::AppError;
use crate::models::summary::{MonthQuery, MonthSummary};
use crate::routes::expense::validate_month;
use crate::state::AppState;
use axum::Json;
use axum::extract::{Query, State};

pub async fn get_summary(
    State(state): State<AppState>,
    auth_user: AuthUser,
    Query(query): Query<MonthQuery>,
) -> Result<Json<MonthSummary>, AppError> {
    let month = query.month.unwrap_or_default();
    validate_month(&month)?;

    let expenses = sqlx::query_scalar::<_, i64>(
        "SELECT COALESCE(SUM(amount), 0)::BIGINT FROM expense WHERE user_id = $1 AND month = $2",
    )
    .bind(auth_user.user_id)
    .bind(&month)
    .fetch_one(&state.pool)
    .await?;

    let categories_expenses = sqlx::query_scalar::<_, i64>(
        "SELECT COALESCE(SUM(e.amount), 0)::BIGINT FROM expense e JOIN category c ON c.id = e.category_id
            WHERE e.user_id = $1 AND e.month = $2 AND lower(trim(c.label)) != 'obligatoire'",
    )
    .bind(auth_user.user_id)
    .bind(&month)
    .fetch_one(&state.pool)
    .await?;

    Ok(Json(MonthSummary {
        month,
        expenses,
        categories_expenses,
    }))
}

#[cfg(test)]
#[path = "tests/summary.test.rs"]
mod tests;
