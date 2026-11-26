ALTER TABLE bookings
  ADD COLUMN cancellation_status text CHECK (cancellation_status IN ('pending','approved','rejected','closed')),
  ADD COLUMN cancellation_requested_at timestamptz;

CREATE INDEX bookings_cancellation_queue ON bookings(cancellation_requested_at)
  WHERE cancellation_status = 'pending';

-- A staff cancellation, completion or check-in can also resolve a pending request.
CREATE FUNCTION reconcile_cancellation_request() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.cancellation_status = 'pending' THEN
    IF NEW.status = 'cancelled' THEN
      NEW.cancellation_status := 'approved';
    ELSIF NEW.status = 'completed' OR NEW.checked_in_at IS NOT NULL THEN
      NEW.cancellation_status := 'closed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER reconcile_cancellation_request
  BEFORE UPDATE OF status, checked_in_at ON bookings
  FOR EACH ROW EXECUTE FUNCTION reconcile_cancellation_request();
