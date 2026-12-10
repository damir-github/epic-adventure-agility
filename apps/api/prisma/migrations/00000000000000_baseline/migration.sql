-- Baseline migration (M0-03): extensions the schema relies on.
-- citext: case-insensitive email columns (TS §4.1).
CREATE EXTENSION IF NOT EXISTS citext;
