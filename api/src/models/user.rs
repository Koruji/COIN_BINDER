use chrono::{DateTime, Utc};

#[derive(serde::Deserialize)]
pub struct Credentials {
    pub email: String,
    pub password: String,
}

#[derive(serde::Deserialize)]
pub struct Registration {
    pub email: String,
    pub username: String,
    pub password: String,
}

#[derive(serde::Deserialize)]
pub struct ProfileUpdate {
    pub username: String,
}

#[derive(serde::Deserialize)]
pub struct PasswordChange {
    pub current_password: String,
    pub new_password: String,
    pub logout_others: bool,
}

#[derive(serde::Deserialize)]
pub struct AccountDeletion {
    pub password: String,
}

#[derive(serde::Serialize, sqlx::FromRow)]
pub struct User {
    pub id: i64,
    pub email: String,
    pub username: String,
    pub created_at: DateTime<Utc>,
    pub password_changed_at: Option<DateTime<Utc>>,
}

#[derive(serde::Serialize)]
pub struct SessionUser {
    #[serde(flatten)]
    pub user: User,
    pub csrf_token: String,
}
