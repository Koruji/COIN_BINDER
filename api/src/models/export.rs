use crate::models::user::User;
use chrono::{DateTime, Utc};

#[derive(serde::Serialize)]
pub struct DataExport {
    pub exported_at: DateTime<Utc>,
    pub user: User,
    pub categories: Vec<ExportedCategory>,
}

#[derive(sqlx::FromRow, serde::Serialize)]
pub struct ExportedCategory {
    #[serde(skip_serializing)]
    pub id: i64,
    pub label: String,
    pub month: Option<String>,
    pub created_at: DateTime<Utc>,
    #[sqlx(skip)]
    pub expenses: Vec<ExportedExpense>,
}

#[derive(sqlx::FromRow, serde::Serialize)]
pub struct ExportedExpense {
    #[serde(skip_serializing)]
    pub category_id: i64,
    pub label: String,
    pub month: String,
    #[sqlx(rename = "amount")]
    pub amount_cents: i64,
    pub created_at: DateTime<Utc>,
}
