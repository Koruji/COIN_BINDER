use crate::error::AppError;
use crate::password::hash_password;
use sqlx::PgPool;

pub type Db = PgPool;

pub async fn create_pool(database_url: &str) -> Db {
    let pool = Db::connect(database_url)
        .await
        .expect("Can't connect to the database");

    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .expect("Can't run migrations");

    pool
}

pub async fn create_user(
    pool: &Db,
    email: &str,
    username: &str,
    password: &str,
) -> Result<i64, AppError> {
    let hash = hash_password(password).expect("Can't hash the password");

    sqlx::query_scalar::<_, i64>(
        "INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(email.trim().to_lowercase())
    .bind(username.trim())
    .bind(hash)
    .fetch_one(pool)
    .await
    .map_err(|error| match error {
        sqlx::Error::Database(e) if e.is_unique_violation() => {
            AppError::Conflict("Un compte existe déjà avec cette adresse e-mail".to_string())
        }
        error => AppError::Database(error),
    })
}

#[cfg(test)]
pub async fn create_mock_user(pool: &Db) {
    sqlx::query(
        "INSERT INTO users (email, username, password_hash) VALUES ('mock@coinbinder.local', 'mock', 'mock')",
    )
    .execute(pool)
    .await
    .unwrap();
}
