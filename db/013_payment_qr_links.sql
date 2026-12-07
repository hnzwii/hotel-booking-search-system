-- Optional one-time QR payment links for Kaspi QR payments. Only a SHA-256
-- hash of the link token is stored. Existing rows stay NULL.
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS qr_token_hash char(64),
  ADD COLUMN IF NOT EXISTS qr_expires_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS payments_qr_token_hash_idx
  ON payments(qr_token_hash) WHERE qr_token_hash IS NOT NULL;
