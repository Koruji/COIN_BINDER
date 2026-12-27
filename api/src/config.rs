use std::env;
use std::str::FromStr;

#[derive(Clone)]
pub struct Config {
    pub database_url: String,
    pub client_origin: String,
    pub trust_proxy: bool,
    pub login_limit_per_email: usize,
    pub login_limit_per_ip: usize,
    pub register_limit_per_ip: usize,
}

impl Default for Config {
    fn default() -> Self {
        Config {
            database_url: "postgres://coin_binder:coin_binder@localhost:5432/coin_binder"
                .to_string(),
            client_origin: "http://localhost:8081".to_string(),
            trust_proxy: false,
            login_limit_per_email: 5,
            login_limit_per_ip: 20,
            register_limit_per_ip: 5,
        }
    }
}

impl Config {
    pub fn from_env() -> Self {
        dotenvy::dotenv().ok();
        let default = Config::default();

        Config {
            database_url: read("DATABASE_URL", default.database_url),
            client_origin: read("CLIENT_ORIGIN", default.client_origin),
            trust_proxy: read("TRUST_PROXY", default.trust_proxy),
            login_limit_per_email: read("LOGIN_LIMIT_PER_EMAIL", default.login_limit_per_email),
            login_limit_per_ip: read("LOGIN_LIMIT_PER_IP", default.login_limit_per_ip),
            register_limit_per_ip: read("REGISTER_LIMIT_PER_IP", default.register_limit_per_ip),
        }
    }
}

fn read<T: FromStr>(name: &str, default: T) -> T {
    match env::var(name) {
        Ok(value) => value
            .parse()
            .unwrap_or_else(|_| panic!("Invalid value for {name}")),
        Err(_) => default,
    }
}
