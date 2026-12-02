-- Optional card details for card payments. Only the last four digits are kept;
-- the full card number and CVV are never stored. Existing rows stay NULL.
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS card_holder varchar(100),
  ADD COLUMN IF NOT EXISTS card_last4 char(4)
    CHECK (card_last4 IS NULL OR card_last4 ~ '^[0-9]{4}$'),
  ADD COLUMN IF NOT EXISTS card_expiry varchar(5)
    CHECK (card_expiry IS NULL OR card_expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$');
