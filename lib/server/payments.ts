import { z } from "zod";
import type { Actor } from "./auth";
import { audit } from "./bookings";
import { pool, transaction } from "./db";
import { HttpError } from "./validation";

const paymentFields = z.object({
  bookingId: z.string().min(1).max(12),
  method: z.enum(["kaspi_qr", "card"]),
});

export async function createPayment(actor: Actor, input: unknown) {
  const data = paymentFields.parse(input);
  return transaction(async (db) => {
    // Serialize payment requests and cancellation for the same booking.
    const booking = (
      await db.query(
        `SELECT guest_id, status, (check_out - check_in) * booked_rate AS total
         FROM bookings WHERE booking_id = $1 FOR UPDATE`,
        [data.bookingId],
      )
    ).rows[0];
    if (!booking) throw new HttpError(404, "Booking not found");
    if (actor.role === "guest" && booking.guest_id !== actor.guest_id)
      throw new HttpError(403, "Permission denied");
    if (booking.status !== "pending")
      throw new HttpError(409, "Booking is not awaiting payment");

    const existing = (
      await db.query(
        "SELECT * FROM payments WHERE booking_id = $1 AND status IN ('pending', 'paid')",
        [data.bookingId],
      )
    ).rows[0];
    if (existing) return { payment: existing, existing: true };

    const payment = (
      await db.query(
        "INSERT INTO payments (booking_id, amount, method) VALUES ($1, $2, $3) RETURNING *",
        [data.bookingId, booking.total, data.method],
      )
    ).rows[0];
    await audit(db, actor, "payment.create", payment.payment_id);
    return { payment, existing: false };
  });
}

export async function getPayments(actor: Actor, bookingId: string | null) {
  const { rows } = await pool.query(
    `SELECT p.* FROM payments p JOIN bookings b USING (booking_id)
     WHERE ($1::text <> 'guest' OR b.guest_id = $2)
       AND ($3::text IS NULL OR p.booking_id = $3)
     ORDER BY p.created_at DESC`,
    [
      actor.role,
      actor.guest_id,
      paymentFields.shape.bookingId.nullable().parse(bookingId),
    ],
  );
  return { payments: rows };
}

export async function getPayment(actor: Actor, paymentId: string) {
  const payment = (
    await pool.query(
      `SELECT p.* FROM payments p JOIN bookings b USING (booking_id)
       WHERE p.payment_id = $1 AND ($2::text <> 'guest' OR b.guest_id = $3)`,
      [z.uuid().parse(paymentId), actor.role, actor.guest_id],
    )
  ).rows[0];
  if (!payment) throw new HttpError(404, "Payment not found");
  return { payment };
}
