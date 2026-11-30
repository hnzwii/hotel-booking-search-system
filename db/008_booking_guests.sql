-- DEF-04: store the guest count chosen at booking time.
-- Existing bookings keep NULL because their guest count was never saved.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS guests smallint
  CHECK (guests IS NULL OR guests BETWEEN 1 AND 4);
