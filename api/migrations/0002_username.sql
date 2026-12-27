ALTER TABLE users ADD COLUMN username TEXT CHECK (length(trim(username)) > 0);
UPDATE users SET username = left(split_part(email, '@', 1), 30);
ALTER TABLE users ALTER COLUMN username SET NOT NULL;
