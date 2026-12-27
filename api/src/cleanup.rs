use crate::session;
use crate::state::AppState;
use std::time::{Duration, Instant};

const INTERVAL: Duration = Duration::from_secs(10 * 60);

pub async fn run(state: AppState) {
    let mut interval = tokio::time::interval(INTERVAL);

    loop {
        interval.tick().await;
        state.limiter.remove_expired(Instant::now());

        if let Err(error) = session::delete_expired(&state.pool).await {
            tracing::error!("Can't delete the expired sessions: {error:?}");
        }
    }
}
