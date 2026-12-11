use std::env;

pub struct Config {
    pub database_url: String,
    pub account_email: Option<String>,
    pub account_password: Option<String>,
}

impl Config {
    pub fn from_env() -> Self {
        dotenvy::dotenv().ok();
        let database_url =
            env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite://coin_binder.db".to_string());
        let account_email = env::var("ACCOUNT_EMAIL").ok();
        let account_password = env::var("ACCOUNT_PASSWORD").ok();

        Config {
            database_url,
            account_email,
            account_password,
        }
    }
}
