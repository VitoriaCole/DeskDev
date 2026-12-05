CREATE TABLE listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('pedidos', 'servicos')),
  owner_key TEXT NOT NULL,
  details TEXT NOT NULL,
  contact TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  submission TEXT NOT NULL,
  UNIQUE (owner_key, kind, submission)
);
