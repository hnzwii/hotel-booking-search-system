-- Existing and staff-provisioned accounts retain access.
ALTER TABLE accounts ADD COLUMN email_pending boolean NOT NULL DEFAULT false;

CREATE TABLE account_email_links (
  account_id uuid PRIMARY KEY REFERENCES accounts ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  purpose text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
