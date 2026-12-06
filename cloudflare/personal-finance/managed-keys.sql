-- Account-managed keys; wrapped by a dedicated Worker secret.
CREATE TABLE IF NOT EXISTS private_vault_keys (
 owner TEXT PRIMARY KEY,
 generation INTEGER NOT NULL CHECK(generation>=0),
 iv TEXT NOT NULL CHECK(length(iv)=16),
 wrapped TEXT NOT NULL CHECK(length(wrapped)=64)
) STRICT, WITHOUT ROWID;
