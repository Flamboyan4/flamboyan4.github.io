-- Apply ONLY to a new D1 database bound as PERSONAL_DB, never env.DB.
CREATE TABLE IF NOT EXISTS private_vaults (
  owner TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  iv TEXT NOT NULL CHECK(length(iv)=16),
  ciphertext TEXT NOT NULL CHECK(length(ciphertext) BETWEEN 24 AND 700000),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
