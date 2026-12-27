use crate::state::AppState;
use axum::extract::{ConnectInfo, FromRequestParts};
use axum::http::request::Parts;
use std::convert::Infallible;
use std::net::{IpAddr, Ipv6Addr, SocketAddr};

const HEADER_NAME: &str = "x-real-ip";

pub struct ClientIp(pub IpAddr);

impl FromRequestParts<AppState> for ClientIp {
    type Rejection = Infallible;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let proxy_ip = state
            .config
            .trust_proxy
            .then(|| parts.headers.get(HEADER_NAME)?.to_str().ok()?.parse().ok())
            .flatten();

        let ip = proxy_ip.unwrap_or_else(|| {
            parts
                .extensions
                .get::<ConnectInfo<SocketAddr>>()
                .expect("The server must provide the connection address")
                .0
                .ip()
        });

        Ok(ClientIp(network(ip)))
    }
}

fn network(ip: IpAddr) -> IpAddr {
    match ip.to_canonical() {
        IpAddr::V6(ip) => {
            let [a, b, c, d, ..] = ip.segments();
            Ipv6Addr::new(a, b, c, d, 0, 0, 0, 0).into()
        }
        ip => ip,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::Config;
    use crate::db::Db;
    use axum::http::Request;

    async fn client_ip(pool: &Db, trust_proxy: bool, header: Option<&str>) -> String {
        let config = Config {
            trust_proxy,
            ..Config::default()
        };
        let state = AppState::new(pool.clone(), config);
        let mut request =
            Request::builder().extension(ConnectInfo(SocketAddr::from(([10, 0, 0, 1], 1234))));
        if let Some(header) = header {
            request = request.header(HEADER_NAME, header);
        }
        let (mut parts, _) = request.body(()).unwrap().into_parts();

        let Ok(ClientIp(ip)) = ClientIp::from_request_parts(&mut parts, &state).await;
        ip.to_string()
    }

    #[sqlx::test]
    async fn reads_the_header_only_behind_the_proxy(pool: Db) {
        assert_eq!(client_ip(&pool, true, Some("1.2.3.4")).await, "1.2.3.4");
        assert_eq!(client_ip(&pool, false, Some("1.2.3.4")).await, "10.0.0.1");
        assert_eq!(client_ip(&pool, true, Some("wrong")).await, "10.0.0.1");
        assert_eq!(client_ip(&pool, true, None).await, "10.0.0.1");
    }

    #[test]
    fn groups_the_ipv6_addresses_of_a_network() {
        for (ip, expected) in [
            ("2001:db8:1:2:3:4:5:6", "2001:db8:1:2::"),
            ("::ffff:1.2.3.4", "1.2.3.4"),
        ] {
            assert_eq!(network(ip.parse().unwrap()).to_string(), expected);
        }
    }
}
