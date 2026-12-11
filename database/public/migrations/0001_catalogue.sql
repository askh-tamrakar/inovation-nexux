CREATE TABLE exhibits(id TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX exhibits_publication ON exhibits(published_at DESC,id);
