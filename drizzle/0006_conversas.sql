CREATE TABLE proposal_events (
  id INTEGER PRIMARY KEY,
  proposal_id INTEGER NOT NULL REFERENCES proposals(id),
  recipient TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('nova','mensagem','aceita','recusada')),
  body TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()*1000),
  seen_at INTEGER,
  submission TEXT,
  UNIQUE(proposal_id,submission)
);
--> statement-breakpoint
CREATE INDEX proposal_events_thread ON proposal_events(proposal_id,id);
--> statement-breakpoint
CREATE INDEX proposal_events_unread ON proposal_events(recipient) WHERE seen_at IS NULL;
--> statement-breakpoint
CREATE TRIGGER proposal_received AFTER INSERT ON proposals BEGIN
  INSERT INTO proposal_events(proposal_id,recipient,kind) VALUES(new.id,new.recipient,'nova');
END;
--> statement-breakpoint
CREATE TRIGGER proposal_decided AFTER UPDATE OF status ON proposals
WHEN old.status<>new.status AND new.status IN ('aceita','recusada') BEGIN
  INSERT INTO proposal_events(proposal_id,recipient,kind)
    SELECT new.id,owner_key,new.status FROM accounts WHERE username=new.sender;
END;
