CREATE TABLE admins(email TEXT PRIMARY KEY COLLATE NOCASE, role TEXT NOT NULL CHECK(role IN ('SUPER_ADMIN','FACULTY_ADMIN','STUDENT_EDITOR','REVIEWER')), enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)));
CREATE TABLE projects(id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES admins(email), data TEXT NOT NULL CHECK(json_valid(data)), version INTEGER NOT NULL DEFAULT 1, stage TEXT NOT NULL DEFAULT 'Draft' CHECK(stage IN ('Draft','Review','Approved','Published')), actor TEXT NOT NULL REFERENCES admins(email));
CREATE TABLE assignments(project_id TEXT REFERENCES projects(id), email TEXT REFERENCES admins(email), PRIMARY KEY(project_id,email));
CREATE TABLE history(project_id TEXT NOT NULL,version INTEGER NOT NULL,data TEXT NOT NULL,stage TEXT NOT NULL,actor TEXT NOT NULL,at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(project_id,version));
CREATE TRIGGER created AFTER INSERT ON projects BEGIN INSERT INTO history(project_id,version,data,stage,actor) VALUES(NEW.id,NEW.version,NEW.data,NEW.stage,NEW.actor); END;
CREATE TRIGGER changed AFTER UPDATE ON projects BEGIN INSERT INTO history(project_id,version,data,stage,actor) VALUES(NEW.id,NEW.version,NEW.data,NEW.stage,NEW.actor); END;
CREATE TRIGGER permanent BEFORE UPDATE OF id ON projects BEGIN SELECT RAISE(ABORT,'immutable identifier'); END;
CREATE TRIGGER preserve BEFORE DELETE ON projects BEGIN SELECT RAISE(ABORT,'retain project'); END;
