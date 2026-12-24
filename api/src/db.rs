use crate::error::AppError;
use crate::password::hash_password;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePool};
use std::str::FromStr;

// Seul endroit (avec Cargo.toml) à changer pour passer sur un autre SGBD.
pub type Db = SqlitePool;

pub async fn create_pool(database_url: &str) -> Db {
    let options = SqliteConnectOptions::from_str(database_url)
        .expect("DATABASE_URL invalide")
        .create_if_missing(true)
        .foreign_keys(true);

    let pool = Db::connect_with(options)
        .await
        .expect("Can't connect to the database");

    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .expect("Can't run migrations");

    pool
}

pub async fn init_account(pool: &Db, email: &str, password: &str) {
    let hash = hash_password(password).expect("Can't hash the password");

    sqlx::query(
        "UPDATE users SET email = ?, password_hash = ? WHERE id = 1 AND password_hash = 'mock'",
    )
    .bind(email.trim().to_lowercase())
    .bind(hash)
    .execute(pool)
    .await
    .expect("Can't initialize the account");
}

pub async fn create_user(pool: &Db, email: &str, password: &str) -> Result<i64, AppError> {
    let hash = hash_password(password).expect("Can't hash the password");

    sqlx::query_scalar::<_, i64>(
        "INSERT INTO users (email, password_hash) VALUES (?, ?) RETURNING id",
    )
    .bind(email.trim().to_lowercase())
    .bind(hash)
    .fetch_one(pool)
    .await
    .map_err(|error| match error {
        sqlx::Error::Database(e) if e.is_unique_violation() => {
            AppError::Conflict("Un compte existe déjà avec cet identifiant".to_string())
        }
        error => AppError::Database(error),
    })
}
