-- Apply ONLY to a separate D1 bound as PERSONAL_DB; never the community DB.
-- The former single-vault design was never released; no live migration required.
CREATE TABLE IF NOT EXISTS private_vault_parts (
 owner TEXT NOT NULL,
 part TEXT NOT NULL CHECK(part='wallets' OR (length(part)=7 AND part GLOB '20[0-9][0-9]-[0-1][0-9]' AND substr(part,6,2) BETWEEN '01' AND '12')),
 revision INTEGER NOT NULL CHECK(revision>0),
 iv TEXT NOT NULL CHECK(length(iv)=16),
 ciphertext TEXT NOT NULL CHECK(length(ciphertext) BETWEEN 24 AND 256000),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(owner,part)
) STRICT, WITHOUT ROWID;

-- One monotonic owner-wide version; generation survives deletion as a tombstone.
CREATE TABLE IF NOT EXISTS private_vault_state (
 owner TEXT PRIMARY KEY,
 generation INTEGER NOT NULL DEFAULT 0 CHECK(generation>=0),
 version INTEGER NOT NULL DEFAULT 0 CHECK(version>=0),
 operation TEXT NOT NULL DEFAULT '',
 reauth_after INTEGER NOT NULL DEFAULT 0
) STRICT, WITHOUT ROWID;

-- Account-managed keys; wrapped by a dedicated Worker secret.
CREATE TABLE IF NOT EXISTS private_vault_keys (
 owner TEXT PRIMARY KEY,
 generation INTEGER NOT NULL CHECK(generation>=0),
 iv TEXT NOT NULL CHECK(length(iv)=16),
 wrapped TEXT NOT NULL CHECK(length(wrapped)=64)
) STRICT, WITHOUT ROWID;
