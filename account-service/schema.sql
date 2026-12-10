PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS be_licenses (
 id TEXT PRIMARY KEY, order_no TEXT NOT NULL UNIQUE, buyer_ref TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL CHECK(status IN ('pending','active','frozen','refunded')),
 code_digest TEXT UNIQUE, code_expires INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
 social_enabled INTEGER NOT NULL DEFAULT 1 CHECK(social_enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS be_accounts (
 id TEXT PRIMARY KEY, license_id TEXT NOT NULL UNIQUE REFERENCES be_licenses(id),
 username TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL,
 owner INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, last_login INTEGER,
 reset_digest TEXT UNIQUE, reset_expires INTEGER
);
CREATE TABLE IF NOT EXISTS be_sessions (
 digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES be_accounts(id),
 expires INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS be_sessions_account ON be_sessions(account_id);
CREATE TABLE IF NOT EXISTS be_snapshots (
 account_id TEXT PRIMARY KEY REFERENCES be_accounts(id), revision INTEGER NOT NULL DEFAULT 0,
 object_key TEXT, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS be_auth_limits (
 bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS be_audit (
 id TEXT PRIMARY KEY, license_id TEXT REFERENCES be_licenses(id), action TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS be_audit_license ON be_audit(license_id,created_at);
