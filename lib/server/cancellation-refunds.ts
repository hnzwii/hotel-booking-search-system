import type { PoolClient } from "pg";
import { z } from "zod";
import type { Actor } from "./auth";
import { audit } from "./bookings";
import { transaction } from "./db";
import { HttpError } from "./validation";

export const cancellationPaymentJoin = (demoMode: "$1" | "$3") => `
  LEFT JOIN LATERAL (
    SELECT jsonb_build_object(
      'status', p.status,
      'method', p.method,
      'amount', p.amount::text,
      'refund_status', CASE
        WHEN p.status='refunded' THEN 'issued'
        WHEN b.status='cancelled' AND b.cancellation_status='approved' THEN
          CASE WHEN ${demoMode}::boolean THEN COALESCE(p.cancellation_refund_status, 'pending')
               ELSE 'pending' END
        ELSE NULL
      END
    ) AS cancellation_payment
    FROM payments p
    WHERE b.cancellation_status IS NOT NULL
      AND p.booking_id=b.booking_id AND p.status IN ('paid','refunded')
    ORDER BY (p.status='paid') DESC, p.created_at DESC, p.payment_id
    LIMIT 1
  ) cp ON true`;

// Call while holding the booking lock used by both payment and cancellation.
export async function markCancellationRefundPending(
  db: PoolClient,
  bookingId: string,
) {
  await db.query(
    `UPDATE payments SET cancellation_refund_status='pending'
     WHERE booking_id=$1 AND status='paid' AND cancellation_refund_status IS NULL`,
    [bookingId],
  );
}

export async function simulateCancellationRefund(
  actor: Actor,
  bookingId: string,
  input: unknown,
) {
  const { outcome } = z
    .object({ outcome: z.enum(["complete", "fail"]) })
    .parse(input);
  const nextStatus = outcome === "complete" ? "demo_completed" : "failed";
  return transaction(async (db) => {
    const {
      rows: [booking],
    } = await db.query(
      "SELECT status,cancellation_status FROM bookings WHERE booking_id=$1 FOR UPDATE",
      [bookingId],
    );
    if (!booking) throw new HttpError(404, "Booking not found");
    if (
      booking.status !== "cancelled" ||
      booking.cancellation_status !== "approved"
    )
      throw new HttpError(
        409,
        "Approve the cancellation before processing a refund",
      );

    const {
      rows: [payment],
    } = await db.query(
      "SELECT payment_id,cancellation_refund_status FROM payments WHERE booking_id=$1 AND status='paid' FOR UPDATE",
      [bookingId],
    );
    if (!payment)
      throw new HttpError(409, "No cancellation refund is pending");
    if (
      payment.cancellation_refund_status === "demo_completed" ||
      payment.cancellation_refund_status === nextStatus
    )
      return { refundStatus: payment.cancellation_refund_status };

    await db.query(
      "UPDATE payments SET cancellation_refund_status=$2 WHERE payment_id=$1",
      [payment.payment_id, nextStatus],
    );
    await audit(db, actor, "refund.demo_" + outcome, payment.payment_id);
    return { refundStatus: nextStatus };
  });
}
