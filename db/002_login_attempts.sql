CREATE TABLE login_attempts(email text NOT NULL, attempted_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX login_attempts_recent ON login_attempts(email,attempted_at);
