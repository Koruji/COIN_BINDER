use crate::csrf;
use axum::extract::Request;
use axum::http::header::{ACCESS_CONTROL_REQUEST_METHOD, CONTENT_TYPE};
use axum::http::{HeaderName, HeaderValue, Method, StatusCode};
use axum::middleware::Next;
use axum::response::Response;
use tower_http::cors::CorsLayer;

pub fn cors(client_origin: &str) -> CorsLayer {
    let origin = client_origin
        .parse::<HeaderValue>()
        .expect("CLIENT_ORIGIN invalide");

    CorsLayer::new()
        .allow_origin(origin)
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE])
        .allow_headers([CONTENT_TYPE, HeaderName::from_static(csrf::HEADER_NAME)])
        .allow_credentials(true)
}

pub async fn preflight_status(request: Request, next: Next) -> Response {
    let is_preflight = request.method() == Method::OPTIONS
        && request
            .headers()
            .contains_key(ACCESS_CONTROL_REQUEST_METHOD);

    let mut response = next.run(request).await;

    if is_preflight {
        *response.status_mut() = StatusCode::NO_CONTENT;
    }

    response
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::Router;
    use axum::body::Body;
    use axum::http::header::{
        ACCESS_CONTROL_ALLOW_CREDENTIALS, ACCESS_CONTROL_ALLOW_HEADERS,
        ACCESS_CONTROL_ALLOW_METHODS, ACCESS_CONTROL_ALLOW_ORIGIN, ACCESS_CONTROL_REQUEST_HEADERS,
        ORIGIN,
    };
    use axum::middleware::from_fn;
    use axum::routing::put;
    use tower::ServiceExt;

    const CLIENT: &str = "http://localhost:8081";

    async fn preflight(origin: &str) -> Response {
        let app = Router::new()
            .route("/", put(|| async { StatusCode::UNAUTHORIZED }))
            .layer(cors(CLIENT))
            .layer(from_fn(preflight_status));

        let request = Request::builder()
            .method(Method::OPTIONS)
            .uri("/")
            .header(ORIGIN, origin)
            .header(ACCESS_CONTROL_REQUEST_METHOD, "PUT")
            .header(ACCESS_CONTROL_REQUEST_HEADERS, "content-type,x-csrf-token")
            .body(Body::empty())
            .unwrap();

        app.oneshot(request).await.unwrap()
    }

    #[tokio::test]
    async fn answers_the_preflight_of_the_client() {
        let response = preflight(CLIENT).await;
        let headers = response.headers();

        assert_eq!(response.status(), StatusCode::NO_CONTENT);
        assert_eq!(headers[ACCESS_CONTROL_ALLOW_ORIGIN], CLIENT);
        assert_eq!(headers[ACCESS_CONTROL_ALLOW_CREDENTIALS], "true");
        assert_eq!(headers[ACCESS_CONTROL_ALLOW_METHODS], "GET,POST,PUT,DELETE");
        assert_eq!(
            headers[ACCESS_CONTROL_ALLOW_HEADERS],
            "content-type,x-csrf-token"
        );
    }

    #[tokio::test]
    async fn never_allows_another_origin() {
        let response = preflight("https://evil.example").await;

        assert_eq!(response.headers()[ACCESS_CONTROL_ALLOW_ORIGIN], CLIENT);
    }
}
