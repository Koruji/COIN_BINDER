use crate::config::Config;
use crate::db::Db;
use crate::rate_limit::RateLimiter;
use std::sync::Arc;

#[derive(Clone)]
pub struct AppState {
    pub pool: Db,
    pub config: Arc<Config>,
    pub limiter: Arc<RateLimiter>,
}

impl AppState {
    pub fn new(pool: Db, config: Config) -> Self {
        AppState {
            pool,
            config: Arc::new(config),
            limiter: Arc::default(),
        }
    }
}
