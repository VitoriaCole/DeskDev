CREATE TABLE proposals (
  id INTEGER PRIMARY KEY,
  listing_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  recipient TEXT NOT NULL,
  sender TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  deadline TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aceita','recusada')),
  UNIQUE(listing_id,sender)
);
--> statement-breakpoint
CREATE INDEX proposals_recipient ON proposals(recipient);
--> statement-breakpoint
CREATE INDEX proposals_sender ON proposals(sender);
