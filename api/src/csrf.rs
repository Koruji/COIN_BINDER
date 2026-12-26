use crate::error::AppError;
use crate::session;
use axum::extract::{Request, State};
use axum::http::header::ORIGIN;
use axum::http::{HeaderMap, Method};
use axum::middleware::Next;
use axum::response::Response;

pub const HEADER_NAME: &str = "x-csrf-token";

fn check_origin(method: &Method, headers: &HeaderMap, client_origin: &str) -> Result<(), AppError> {
    if method.is_safe() {
        return Ok(());
    }

    match headers.get(ORIGIN) {
        Some(origin) if origin.as_bytes() != client_origin.as_bytes() => Err(AppError::Forbidden),
        _ => Ok(()),
    }
}

pub async fn verify_origin(
    State(client_origin): State<String>,
    request: Request,
    next: Next,
) -> Result<Response, AppError> {
    check_origin(request.method(), request.headers(), &client_origin)?;

    Ok(next.run(request).await)
}

pub fn check_token(
    method: &Method,
    headers: &HeaderMap,
    session_token: &str,
) -> Result<(), AppError> {
    if method.is_safe() {
        return Ok(());
    }

    match headers.get(HEADER_NAME) {
        Some(token) if token.as_bytes() == session::csrf_token(session_token).as_bytes() => Ok(()),
        _ => Err(AppError::Forbidden),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const CLIENT: &str = "http://localhost:8081";

    fn check(method: Method, origin: Option<&str>) -> Result<(), AppError> {
        let mut headers = HeaderMap::new();
        if let Some(origin) = origin {
            headers.insert(ORIGIN, origin.parse().unwrap());
        }

        check_origin(&method, &headers, CLIENT)
    }

    #[test]
    fn rejects_writes_from_another_origin() {
        for method in [Method::POST, Method::PUT, Method::DELETE] {
            for origin in [
                "https://evil.example",
                "http://localhost:8081.evil.example",
                "null",
            ] {
                let result = check(method.clone(), Some(origin));

                assert!(matches!(result, Err(AppError::Forbidden)));
            }
        }
    }

    #[test]
    fn accepts_writes_from_the_client_or_without_origin() {
        assert!(check(Method::POST, Some(CLIENT)).is_ok());
        assert!(check(Method::POST, None).is_ok());
    }

    #[test]
    fn accepts_reads_from_any_origin() {
        assert!(check(Method::GET, Some("https://evil.example")).is_ok());
    }
}
