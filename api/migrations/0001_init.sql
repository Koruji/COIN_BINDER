CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT date_trunc('second', now())
);

CREATE TABLE session (
    token_hash TEXT PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('second', now())
);

CREATE TABLE category (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label      TEXT NOT NULL CHECK (length(trim(label)) > 0),
    amount     BIGINT NOT NULL DEFAULT 0,
    month      TEXT CHECK (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('second', now())
);

CREATE TABLE expense (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES category(id) ON DELETE CASCADE,
    month       TEXT NOT NULL CHECK (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    label       TEXT NOT NULL CHECK (length(trim(label)) > 0),
    amount      BIGINT NOT NULL CHECK (amount > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT date_trunc('second', now())
);

CREATE INDEX idx_session_user           ON session(user_id);
CREATE INDEX idx_category_user          ON category(user_id);
CREATE INDEX idx_expense_category_month ON expense(category_id, month);
CREATE INDEX idx_expense_user           ON expense(user_id);

CREATE FUNCTION update_category_amount() RETURNS trigger AS $$
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        UPDATE category SET amount = amount - OLD.amount WHERE id = OLD.category_id;
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        UPDATE category SET amount = amount + NEW.amount WHERE id = NEW.category_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER expense_amount
    AFTER INSERT OR UPDATE OR DELETE ON expense
    FOR EACH ROW EXECUTE FUNCTION update_category_amount();