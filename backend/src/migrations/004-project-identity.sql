CREATE TABLE ufeedback_app (id TEXT PRIMARY KEY CHECK(id='ufeedback'));
INSERT INTO ufeedback_app(id) VALUES ('ufeedback');
ALTER TABLE ufeedback_app ENABLE ROW LEVEL SECURITY;
