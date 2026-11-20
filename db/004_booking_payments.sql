ALTER TABLE bookings
  ALTER COLUMN status SET DEFAULT 'pending',
  DROP CONSTRAINT bookings_status_check,
  ADD CONSTRAINT bookings_status_check
    CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
  DROP CONSTRAINT no_overlapping_bookings,
  ADD CONSTRAINT no_overlapping_bookings
    EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
    WHERE (status IN ('pending', 'confirmed'));

CREATE TABLE payments (
  payment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id varchar(12) NOT NULL REFERENCES bookings(booking_id),
  amount numeric(12, 2) NOT NULL CHECK (amount >= 0),
  method varchar(20) NOT NULL CHECK (method IN ('kaspi_qr', 'card')),
  status varchar(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payments_booking_idx ON payments(booking_id);
CREATE UNIQUE INDEX payments_one_active_per_booking
  ON payments(booking_id) WHERE status IN ('pending', 'paid');
