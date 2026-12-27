use axum::Json;
use axum::extract::rejection::JsonRejection;
use axum::http::StatusCode;
use axum::http::header::RETRY_AFTER;
use axum::response::{IntoResponse, Response};
use serde::Serialize;
use std::time::Duration;

#[derive(Debug, thiserror::Error)]
#[allow(dead_code)]
pub enum AppError {
    #[error("ressource introuvable")]
    NotFound,

    #[error("non autorisé")]
    Unauthorized,

    #[error("{0}")]
    Conflict(String),

    #[error("{0}")]
    Validation(String),

    #[error("erreur base de données : {0}")]
    Database(#[from] sqlx::Error),

    #[error("Adresse e-mail ou mot de passe incorrect")]
    InvalidCredentials,

    #[error("requête refusée")]
    Forbidden,

    #[error("Trop de tentatives. Réessaie dans {}.", minutes(.0))]
    TooManyRequests(Duration),
}

fn seconds(wait: &Duration) -> u64 {
    wait.as_millis().div_ceil(1000) as u64
}

fn minutes(wait: &Duration) -> String {
    match seconds(wait).div_ceil(60) {
        0 | 1 => "1 minute".to_string(),
        minutes => format!("{minutes} minutes"),
    }
}

impl From<JsonRejection> for AppError {
    fn from(rejection: JsonRejection) -> Self {
        AppError::Validation(rejection.body_text())
    }
}

#[derive(Serialize)]
struct ErrorBody {
    message: String,
}

#[allow(dead_code)]
impl AppError {
    pub fn is_retryable(&self) -> bool {
        matches!(self, AppError::Database(sqlx::Error::PoolTimedOut))
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let status = match &self {
            AppError::NotFound => StatusCode::NOT_FOUND,
            AppError::Unauthorized | AppError::InvalidCredentials => StatusCode::UNAUTHORIZED,
            AppError::Conflict(_) => StatusCode::CONFLICT,
            AppError::Validation(_) => StatusCode::BAD_REQUEST,
            AppError::Database(_) => StatusCode::INTERNAL_SERVER_ERROR,
            AppError::Forbidden => StatusCode::FORBIDDEN,
            AppError::TooManyRequests(_) => StatusCode::TOO_MANY_REQUESTS,
        };

        if let AppError::Database(e) = &self {
            tracing::error!("Erreur base de données : {:?}", e);
        }

        let message = match &self {
            AppError::Database(_) => "Une erreur interne est survenue".to_string(),
            _ => self.to_string(),
        };

        let mut response = (status, Json(ErrorBody { message })).into_response();

        if let AppError::TooManyRequests(wait) = &self {
            response
                .headers_mut()
                .insert(RETRY_AFTER, seconds(wait).into());
        }

        response
    }
}
