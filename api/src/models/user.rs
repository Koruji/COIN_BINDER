use chrono::{DateTime, Utc};

#[derive(serde::Deserialize)]
pub struct Credentials {
    pub email: String,
    pub password: String,
}

#[derive(serde::Serialize, sqlx::FromRow)]
pub struct User {
    pub id: i64,
    pub email: String,
    pub created_at: DateTime<Utc>,
}

#[derive(serde::Serialize)]
pub struct SessionUser {
    #[serde(flatten)]
    pub user: User,
    pub csrf_token: String,
}
