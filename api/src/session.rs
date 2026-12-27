use crate::db::Db;
use argon2::password_hash::rand_core::{OsRng, RngCore};
use axum::http::HeaderMap;
use axum::http::header::COOKIE;
use sha2::{Digest, Sha256};

pub const COOKIE_NAME: &str = "session";
pub const DURATION_SECONDS: i64 = 7 * 24 * 60 * 60;

pub fn generate_token() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);

    to_hex(&bytes)
}

pub fn hash_token(token: &str) -> String {
    to_hex(&Sha256::digest(token.as_bytes()))
}

pub fn csrf_token(token: &str) -> String {
    hash_token(&format!("csrf:{token}"))
}

pub fn cookie(token: &str) -> String {
    format!(
        "{COOKIE_NAME}={token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age={DURATION_SECONDS}"
    )
}

pub fn expired_cookie() -> String {
    format!("{COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0")
}

pub async fn delete_expired(pool: &Db) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM session WHERE expires_at <= now()")
        .execute(pool)
        .await?;

    Ok(())
}

pub fn token_from_headers(headers: &HeaderMap) -> Option<&str> {
    headers
        .get_all(COOKIE)
        .iter()
        .filter_map(|header| header.to_str().ok())
        .flat_map(|header| header.split(';'))
        .filter_map(|pair| pair.trim().split_once('='))
        .find(|(name, _)| *name == COOKIE_NAME)
        .map(|(_, token)| token)
}

fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::create_mock_user;

    #[sqlx::test]
    async fn deletes_only_the_expired_sessions(pool: Db) {
        create_mock_user(&pool).await;
        sqlx::query(
            "INSERT INTO session (token_hash, user_id, expires_at)
                VALUES ('expired', 1, now() - INTERVAL '1 second'),
                    ('valid', 1, now() + INTERVAL '1 day')",
        )
        .execute(&pool)
        .await
        .unwrap();

        delete_expired(&pool).await.unwrap();

        let sessions: Vec<String> = sqlx::query_scalar("SELECT token_hash FROM session")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(sessions, ["valid"]);
    }
}
