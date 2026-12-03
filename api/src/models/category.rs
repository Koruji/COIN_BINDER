#[derive(sqlx::FromRow, serde::Serialize)]
pub struct Category {
    pub id: i64,
    pub user_id: i64,
    pub label: String,
    pub amount: i64,
    pub month: Option<String>,
    pub created_at: String,
}

#[derive(serde::Serialize)]
pub struct MonthlyCategory {
    pub id: i64,
    pub user_id: i64,
    pub label: String,
    pub amount: i64,
    pub ratio: f64,
    pub month: Option<String>,
    pub created_at: String,
}

#[derive(serde::Deserialize)]
pub struct NewCategory {
    pub label: String,
    pub month: Option<String>,
}

#[derive(serde::Deserialize)]
pub struct UpdateCategory {
    pub label: String,
}
