ALTER TABLE category ADD COLUMN month TEXT
    CHECK (month IS NULL OR month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]');