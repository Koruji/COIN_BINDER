use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const LOGIN_WINDOW: Duration = Duration::from_secs(15 * 60);
pub const PASSWORD_WINDOW: Duration = Duration::from_secs(15 * 60);
pub const REGISTER_WINDOW: Duration = Duration::from_secs(60 * 60);

#[derive(Clone, PartialEq, Eq, Hash)]
pub enum Key {
    LoginEmail(IpAddr, String),
    LoginIp(IpAddr),
    RegisterIp(IpAddr),
    PasswordUser(i64),
}

pub struct Rule {
    pub key: Key,
    pub limit: usize,
    pub window: Duration,
}

#[derive(Default)]
pub struct RateLimiter {
    expirations: Mutex<HashMap<Key, Vec<Instant>>>,
}

impl RateLimiter {
    pub fn attempt(&self, rules: &[Rule], now: Instant) -> Result<(), Duration> {
        self.remove_expired(now);
        let mut expirations = self.expirations.lock().unwrap();

        let wait = rules
            .iter()
            .filter_map(|rule| {
                let attempts = expirations.get(&rule.key)?;
                let blocking = attempts.len().checked_sub(rule.limit)?;
                attempts.get(blocking).map(|expiration| *expiration - now)
            })
            .max();

        if let Some(wait) = wait {
            return Err(wait);
        }

        for rule in rules {
            expirations
                .entry(rule.key.clone())
                .or_default()
                .push(now + rule.window);
        }

        Ok(())
    }

    pub fn remove_expired(&self, now: Instant) {
        self.expirations.lock().unwrap().retain(|_, attempts| {
            attempts.retain(|expiration| *expiration > now);
            !attempts.is_empty()
        });
    }

    pub fn cancel(&self, rules: &[Rule]) {
        let mut expirations = self.expirations.lock().unwrap();

        for rule in rules {
            if let Some(attempts) = expirations.get_mut(&rule.key) {
                attempts.pop();
            }
        }
    }

    pub fn reset(&self, key: &Key) {
        self.expirations.lock().unwrap().remove(key);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::Ipv4Addr;

    const WINDOW: Duration = Duration::from_secs(60);
    const IP: IpAddr = IpAddr::V4(Ipv4Addr::LOCALHOST);

    fn rule(email: &str, limit: usize) -> Rule {
        Rule {
            key: Key::LoginEmail(IP, email.to_string()),
            limit,
            window: WINDOW,
        }
    }

    #[test]
    fn blocks_after_the_limit_until_the_oldest_attempt_expires() {
        let limiter = RateLimiter::default();
        let rules = [rule("john", 2)];
        let start = Instant::now();
        let later = start + Duration::from_secs(20);

        assert!(limiter.attempt(&rules, start).is_ok());
        assert!(limiter.attempt(&rules, later).is_ok());
        assert_eq!(limiter.attempt(&rules, later), Err(Duration::from_secs(40)));

        assert!(limiter.attempt(&rules, start + WINDOW).is_ok());
        assert!(limiter.attempt(&rules, start + WINDOW).is_err());
    }

    #[test]
    fn does_not_count_a_blocked_attempt_on_the_other_rules() {
        let limiter = RateLimiter::default();
        let now = Instant::now();
        let shared = || rule("shared", 2);

        assert!(limiter.attempt(&[rule("john", 1), shared()], now).is_ok());
        assert!(limiter.attempt(&[rule("john", 1), shared()], now).is_err());

        assert!(limiter.attempt(&[rule("jane", 1), shared()], now).is_ok());
        assert!(limiter.attempt(&[rule("jack", 1), shared()], now).is_err());
    }

    #[test]
    fn forgets_canceled_and_reset_attempts() {
        let limiter = RateLimiter::default();
        let rules = [rule("john", 1)];
        let now = Instant::now();

        assert!(limiter.attempt(&rules, now).is_ok());
        limiter.cancel(&rules);
        assert!(limiter.attempt(&rules, now).is_ok());
        limiter.reset(&rules[0].key);
        assert!(limiter.attempt(&rules, now).is_ok());
        assert!(limiter.attempt(&rules, now).is_err());
    }

    #[test]
    fn removes_the_expired_counters() {
        let limiter = RateLimiter::default();
        let now = Instant::now();

        limiter.attempt(&[rule("john", 1)], now).unwrap();
        limiter
            .attempt(&[rule("jane", 1)], now + Duration::from_secs(1))
            .unwrap();
        limiter.remove_expired(now + WINDOW);

        assert_eq!(limiter.expirations.lock().unwrap().len(), 1);
    }
}
