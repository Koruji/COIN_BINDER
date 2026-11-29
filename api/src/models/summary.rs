#[derive(serde::Deserialize)]
pub struct MonthQuery {
    pub month: Option<String>,
}
