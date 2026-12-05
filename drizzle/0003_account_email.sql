ALTER TABLE accounts ADD COLUMN email TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX accounts_email ON accounts(email);
