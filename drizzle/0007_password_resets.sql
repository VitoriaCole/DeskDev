CREATE TABLE account_password_resets (
  digest TEXT PRIMARY KEY,
  username TEXT NOT NULL REFERENCES accounts(username) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX account_password_resets_account ON account_password_resets(username, expires);
--> statement-breakpoint
CREATE INDEX account_password_resets_expiry ON account_password_resets(expires);
--> statement-breakpoint
CREATE TRIGGER account_password_changed AFTER UPDATE OF salt ON accounts
WHEN old.salt <> new.salt
BEGIN
  DELETE FROM account_password_resets WHERE username=new.username;
  DELETE FROM account_sessions WHERE username=new.username;
END;
