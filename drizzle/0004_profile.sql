ALTER TABLE accounts ADD COLUMN profile TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN profile_version INTEGER NOT NULL DEFAULT 0;
