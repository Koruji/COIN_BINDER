#[derive(serde::Deserialize)]
pub struct MonthQuery {
    pub month: Option<String>,
}

#[derive(serde::Serialize)]
pub struct MonthSummary {
    pub month: String,
    pub expenses: i64,
    pub categories_expenses: i64,
}
