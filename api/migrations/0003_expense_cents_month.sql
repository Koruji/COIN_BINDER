CREATE TABLE category_new (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label      TEXT NOT NULL CHECK (length(trim(label)) > 0),
    amount     INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE expense_new (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id)        ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES category_new(id) ON DELETE CASCADE,
    month       TEXT NOT NULL CHECK (month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
    label       TEXT NOT NULL CHECK (length(trim(label)) > 0),
    amount      INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount > 0),
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

INSERT INTO category_new (id, user_id, label, amount, created_at)
SELECT id, user_id, label,
       (SELECT COALESCE(SUM(CAST(ROUND(expense.amount * 100) AS INTEGER)), 0)
          FROM expense WHERE expense.category_id = category.id),
       created_at
FROM category;

INSERT INTO expense_new (id, user_id, category_id, month, label, amount, created_at)
SELECT id, user_id, category_id, substr(month, 1, 7), label,
       CAST(ROUND(amount * 100) AS INTEGER), created_at
FROM expense;

DROP TABLE expense;
DROP TABLE category;

ALTER TABLE category_new RENAME TO category;
ALTER TABLE expense_new RENAME TO expense;

CREATE INDEX idx_category_user          ON category(user_id);
CREATE INDEX idx_expense_category_month ON expense(category_id, month);
CREATE INDEX idx_expense_user           ON expense(user_id);

-- Maintien du total (category.amount) quand les dépenses changent
CREATE TRIGGER expense_insert AFTER INSERT ON expense
BEGIN
    UPDATE category SET amount = amount + NEW.amount WHERE id = NEW.category_id;
END;

CREATE TRIGGER expense_update AFTER UPDATE ON expense
BEGIN
    UPDATE category SET amount = amount - OLD.amount WHERE id = OLD.category_id;
    UPDATE category SET amount = amount + NEW.amount WHERE id = NEW.category_id;
END;

CREATE TRIGGER expense_delete AFTER DELETE ON expense
BEGIN
    UPDATE category SET amount = amount - OLD.amount WHERE id = OLD.category_id;
END;