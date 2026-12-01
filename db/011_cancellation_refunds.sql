ALTER TABLE payments ADD COLUMN cancellation_refund_status text
  CHECK (
    cancellation_refund_status IS NULL OR (
      cancellation_refund_status IN ('pending', 'failed', 'demo_completed')
      AND status IN ('paid', 'refunded')
    )
  );
