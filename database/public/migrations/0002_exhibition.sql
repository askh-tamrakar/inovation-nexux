ALTER TABLE exhibits ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
CREATE TABLE daily_views(day TEXT NOT NULL, project_id TEXT NOT NULL REFERENCES exhibits(id), views INTEGER NOT NULL, qr INTEGER NOT NULL, PRIMARY KEY(day,project_id));
