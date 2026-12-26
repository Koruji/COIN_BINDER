use std::env;

pub struct Config {
    pub database_url: String,
    pub client_origin: String,
}

impl Config {
    pub fn from_env() -> Self {
        dotenvy::dotenv().ok();
        let database_url = env::var("DATABASE_URL").unwrap_or_else(|_| {
            "postgres://coin_binder:coin_binder@localhost:5432/coin_binder".to_string()
        });
        let client_origin =
            env::var("CLIENT_ORIGIN").unwrap_or_else(|_| "http://localhost:8081".to_string());

        Config {
            database_url,
            client_origin,
        }
    }
}
