-- Private household census; separate from payer/member/account tables.
CREATE TABLE IF NOT EXISTS resident_family_profiles (
 household_id TEXT PRIMARY KEY REFERENCES households(id),
 profile_json TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
