CREATE TABLE wall_slots (
  number INTEGER PRIMARY KEY AUTOINCREMENT CHECK(number > 0),
  project_id TEXT REFERENCES exhibits(id),
  version INTEGER NOT NULL DEFAULT 1,
  creation_key TEXT UNIQUE
);
WITH RECURSIVE initial(number) AS (
  SELECT 1 UNION ALL SELECT number + 1 FROM initial WHERE number < 20
)
INSERT INTO wall_slots(number) SELECT number FROM initial;
CREATE TRIGGER wall_slots_keep_number BEFORE UPDATE OF number ON wall_slots
BEGIN SELECT RAISE(ABORT,'Permanent slot number'); END;
CREATE TRIGGER wall_slots_keep_row BEFORE DELETE ON wall_slots
BEGIN SELECT RAISE(ABORT,'Clear the assignment to retire a slot'); END;
