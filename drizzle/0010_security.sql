ALTER TABLE accounts ADD COLUMN password_scheme INTEGER NOT NULL DEFAULT 1 CHECK (password_scheme IN (1,2));
--> statement-breakpoint
CREATE INDEX account_sessions_expires ON account_sessions(expires);
--> statement-breakpoint
CREATE TABLE security_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX security_limits_expires ON security_limits(expires);
