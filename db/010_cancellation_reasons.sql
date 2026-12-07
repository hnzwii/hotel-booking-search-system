ALTER TABLE bookings
  ADD COLUMN cancellation_reason text CHECK (
    cancellation_reason IN (
      'change_of_plans', 'booked_by_mistake', 'found_another_accommodation', 'other'
    )
  ),
  ADD COLUMN cancellation_details varchar(500),
  ADD CONSTRAINT cancellation_details_valid CHECK (
    (cancellation_details IS NULL OR (
      cancellation_reason IS NOT NULL AND cancellation_details ~ '[^[:space:]]'
    ))
    AND (cancellation_reason IS DISTINCT FROM 'other' OR cancellation_details IS NOT NULL)
  );
