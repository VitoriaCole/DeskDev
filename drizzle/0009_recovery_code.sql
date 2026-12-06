ALTER TABLE accounts ADD COLUMN recovery_digest TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX accounts_recovery_digest ON accounts(recovery_digest) WHERE recovery_digest IS NOT NULL;
