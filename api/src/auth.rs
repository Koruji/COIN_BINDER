use crate::csrf;
use crate::error::AppError;
use crate::session;
use crate::state::AppState;
use axum::extract::FromRequestParts;
use axum::http::request::Parts;

/// Utilisateur créé par migrations/0002_mock_user.sql, utilisé par les tests.
#[cfg(test)]
pub const MOCK_USER_ID: i64 = 1;

pub struct AuthUser {
    pub user_id: i64,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = session::token_from_headers(&parts.headers).ok_or(AppError::Unauthorized)?;

        let user_id = sqlx::query_scalar::<_, i64>(
            "SELECT user_id FROM session
                WHERE token_hash = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now')",
        )
        .bind(session::hash_token(token))
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::Unauthorized)?;

        csrf::check_token(&parts.method, &parts.headers, token)?;

        Ok(AuthUser { user_id })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::create_pool;
    use axum::http::Request;
    use axum::http::header::COOKIE;

    async fn state_with_session(token: &str, expires_in: &str) -> AppState {
        let pool = create_pool("sqlite::memory:").await;

        sqlx::query(
            "INSERT INTO session (token_hash, user_id, expires_at)
                VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?))",
        )
        .bind(session::hash_token(token))
        .bind(MOCK_USER_ID)
        .bind(expires_in)
        .execute(&pool)
        .await
        .unwrap();

        AppState { pool }
    }

    async fn authenticate(state: &AppState, cookie: Option<&str>) -> Result<i64, AppError> {
        let mut request = Request::builder();
        if let Some(cookie) = cookie {
            request = request.header(COOKIE, cookie);
        }
        let (mut parts, _) = request.body(()).unwrap().into_parts();

        AuthUser::from_request_parts(&mut parts, state)
            .await
            .map(|user| user.user_id)
    }

    #[tokio::test]
    async fn accepts_a_valid_session_among_other_cookies() {
        let state = state_with_session("abc", "+1 day").await;

        let user_id = authenticate(&state, Some("theme=dark; session=abc")).await;

        assert_eq!(user_id.unwrap(), MOCK_USER_ID);
    }

    #[tokio::test]
    async fn rejects_a_missing_or_unknown_session() {
        let state = state_with_session("abc", "+1 day").await;

        for cookie in [None, Some("theme=dark"), Some("session=wrong")] {
            let result = authenticate(&state, cookie).await;

            assert!(matches!(result, Err(AppError::Unauthorized)));
        }
    }

    #[tokio::test]
    async fn rejects_an_expired_session() {
        let state = state_with_session("abc", "-1 second").await;

        let result = authenticate(&state, Some("session=abc")).await;

        assert!(matches!(result, Err(AppError::Unauthorized)));
    }

    async fn write(state: &AppState, csrf_token: Option<&str>) -> Result<AuthUser, AppError> {
        let mut request = Request::post("/").header(COOKIE, "session=abc");
        if let Some(csrf_token) = csrf_token {
            request = request.header(csrf::HEADER_NAME, csrf_token);
        }
        let (mut parts, _) = request.body(()).unwrap().into_parts();

        AuthUser::from_request_parts(&mut parts, state).await
    }

    #[tokio::test]
    async fn accepts_a_write_with_the_token_of_the_session() {
        let state = state_with_session("abc", "+1 day").await;

        assert!(
            write(&state, Some(&session::csrf_token("abc")))
                .await
                .is_ok()
        );
    }

    #[tokio::test]
    async fn rejects_a_write_with_a_missing_or_wrong_token() {
        let state = state_with_session("abc", "+1 day").await;
        let other_session = session::csrf_token("other");

        for csrf_token in [None, Some(""), Some("abc"), Some(other_session.as_str())] {
            let result = write(&state, csrf_token).await;

            assert!(matches!(result, Err(AppError::Forbidden)));
        }
    }
}
