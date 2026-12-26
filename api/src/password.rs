use argon2::Argon2;
use argon2::password_hash::{
    Error, PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng,
};

pub fn hash_password(password: &str) -> Result<String, Error> {
    let salt = SaltString::generate(&mut OsRng);
    let hash = Argon2::default().hash_password(password.as_bytes(), &salt)?;

    Ok(hash.to_string())
}

pub fn verify_password(password: &str, hash: &str) -> bool {
    let Ok(hash) = PasswordHash::new(hash) else {
        return false;
    };

    Argon2::default()
        .verify_password(password.as_bytes(), &hash)
        .is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_never_contains_the_password() {
        let hash = hash_password("im-a-password").unwrap();

        assert!(hash.starts_with("$argon2id$"));
        assert!(!hash.contains("im-a-password"));
    }

    #[test]
    fn verifies_only_the_right_password() {
        let hash = hash_password("im-a-password").unwrap();

        assert!(verify_password("im-a-password", &hash));
        assert!(!verify_password("wrong", &hash));
    }

    #[test]
    fn rejects_the_mock_hash() {
        assert!(!verify_password("mock", "mock"));
    }
}
