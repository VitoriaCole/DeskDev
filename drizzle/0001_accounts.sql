CREATE TABLE accounts (
  username TEXT PRIMARY KEY,
  owner_key TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  failures INTEGER NOT NULL DEFAULT 0,
  retry_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE account_sessions (
  digest TEXT PRIMARY KEY,
  username TEXT NOT NULL REFERENCES accounts(username),
  expires INTEGER NOT NULL
);
