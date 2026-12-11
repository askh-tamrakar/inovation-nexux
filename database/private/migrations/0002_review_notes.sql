ALTER TABLE projects ADD COLUMN review_note TEXT;
CREATE TABLE review_notes(
  project_id TEXT NOT NULL REFERENCES projects(id),
  version INTEGER NOT NULL,
  author TEXT NOT NULL REFERENCES admins(email),
  message TEXT NOT NULL,
  decision TEXT NOT NULL,
  PRIMARY KEY(project_id,version)
);
CREATE TRIGGER record_review_note AFTER UPDATE ON projects
WHEN OLD.stage='Review' AND NEW.review_note IS NOT NULL
BEGIN
  INSERT INTO review_notes VALUES(NEW.id,OLD.version,NEW.actor,NEW.review_note,
    CASE NEW.stage WHEN 'Approved' THEN 'Approved' WHEN 'Draft' THEN 'Changes requested' ELSE 'Comment' END);
END;
