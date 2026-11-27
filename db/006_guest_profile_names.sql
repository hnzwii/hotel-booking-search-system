ALTER TABLE guests
  ADD COLUMN first_name varchar(100),
  ADD COLUMN last_name varchar(100),
  ADD CONSTRAINT guests_name_parts_match_full_name CHECK (
    (first_name IS NULL AND last_name IS NULL)
    OR (first_name IS NOT NULL AND last_name IS NOT NULL
        AND first_name <> '' AND last_name <> ''
        AND full_name = first_name || ' ' || last_name)
  );

-- Existing guest corrections can still replace only the display name.
CREATE FUNCTION clear_guest_name_parts_on_full_name_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.full_name IS DISTINCT FROM OLD.full_name
    AND NEW.first_name IS NOT DISTINCT FROM OLD.first_name
    AND NEW.last_name IS NOT DISTINCT FROM OLD.last_name THEN
    NEW.first_name := NULL;
    NEW.last_name := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER clear_guest_name_parts_on_full_name_change
  BEFORE UPDATE OF full_name ON guests
  FOR EACH ROW EXECUTE FUNCTION clear_guest_name_parts_on_full_name_change();
