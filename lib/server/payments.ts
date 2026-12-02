import type { PoolClient } from "pg";
import { z } from "zod";
import { paymentCancellationBlock } from "../payment-availability";
import type { Actor } from "./auth";
import { audit } from "./bookings";
import { pool, transaction } from "./db";
import { HttpError } from "./validation";

const cardFields = z.object({
  holder: z.string().trim().min(2).max(100),
  number: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .pipe(z.string().regex(/^[0-9]{16}$/, "Enter a 16-digit card number")),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/[0-9]{2}$/),
});

const paymentFields = z.object({
  bookingId: z.string().min(1).max(12),
  method: z.enum(["kaspi_qr", "card"]),
  changeMethod: z.boolean().default(false),
  card: cardFields.optional(),
  savedCardId: z.uuid().optional(),
});

type StoredCard = {
  holder: string | null;
  last4: string;
  expiry: string | null;
};

// Card details are optional; only the holder, last four digits and expiry are kept.
// Kaspi QR payments have their card details cleared.
async function saveCardDetails(
  db: PoolClient,
  payment: { payment_id: string; method: string; status: string },
  card: StoredCard | undefined,
) {
  if (payment.status !== "pending") return payment;
  if (payment.method === "card" && !card) return payment;
  const keep = payment.method === "card" ? card : undefined;
  return (
    await db.query(
      `UPDATE payments SET card_holder=$2, card_last4=$3, card_expiry=$4
       WHERE payment_id=$1 RETURNING *`,
      [
        payment.payment_id,
        keep?.holder ?? null,
        keep?.last4 ?? null,
        keep?.expiry ?? null,
      ],
    )
  ).rows[0];
}

const savedCardLimit = 3;

// A saved card is a distinct holder/last4/expiry from the guest's paid card
// payments. Cards are ordered by first use, so paying with a card again does
// not move it in the list; card_id is the payment where it was first used.
function savedCardsQuery(db: PoolClient | typeof pool, guestId: string) {
  return db.query<{
    card_id: string;
    card_holder: string | null;
    card_last4: string;
    card_expiry: string | null;
    last_used_at: string;
  }>(
    `SELECT card_id, card_holder, card_last4, card_expiry, last_used_at FROM (
       SELECT p.card_holder, p.card_last4, p.card_expiry,
         (array_agg(p.payment_id ORDER BY p.created_at, p.payment_id))[1] AS card_id,
         min(p.created_at) AS first_used_at,
         max(p.updated_at) AS last_used_at
       FROM payments p JOIN bookings b USING (booking_id)
       WHERE b.guest_id = $1 AND p.method = 'card'
         AND p.status IN ('paid', 'refunded') AND p.card_last4 IS NOT NULL
       GROUP BY p.card_holder, p.card_last4, p.card_expiry
     ) cards
     ORDER BY first_used_at DESC, card_id
     LIMIT $2`,
    [guestId, savedCardLimit],
  );
}

export async function getSavedCards(actor: Actor) {
  if (!actor.guest_id) return [];
  return (await savedCardsQuery(pool, actor.guest_id)).rows;
}

export function demoPaymentConfirmationEnabled(requestUrl: URL) {
  if (process.env.DEMO_PAYMENT_CONFIRMATION !== "true") return false;
  const loopback = ["localhost", "127.0.0.1", "[::1]"];
  return [
    requestUrl.href,
    process.env.APP_ORIGIN,
    process.env.DATABASE_URL,
  ].every(
    (value) =>
      value !== undefined &&
      URL.canParse(value) &&
      loopback.includes(new URL(value).hostname),
  );
}

export async function createPayment(actor: Actor, input: unknown) {
  const data = paymentFields.parse(input);
  return transaction(async (db) => {
    // Serialize payment requests and cancellation for the same booking.
    const booking = (
      await db.query(
        `SELECT guest_id, status, cancellation_status, (check_out - check_in) * booked_rate AS total
         FROM bookings WHERE booking_id = $1 FOR UPDATE`,
        [data.bookingId],
      )
    ).rows[0];
    if (!booking) throw new HttpError(404, "Booking not found");
    if (actor.role === "guest" && booking.guest_id !== actor.guest_id)
      throw new HttpError(403, "Permission denied");
    const paymentBlock = paymentCancellationBlock(booking.cancellation_status);
    if (paymentBlock) throw new HttpError(409, paymentBlock);
    if (booking.status !== "pending")
      throw new HttpError(409, "Booking is not awaiting payment");

    let card: StoredCard | undefined = data.card && {
      holder: data.card.holder,
      last4: data.card.number.slice(-4),
      expiry: data.card.expiry,
    };
    if (data.savedCardId) {
      if (data.method !== "card" || data.card)
        throw new HttpError(400, "Choose either a new card or a saved card");
      // Saved cards belong to the booking's guest, so staff paying for a guest see the same list.
      const saved = (await savedCardsQuery(db, booking.guest_id)).rows.find(
        (item) => item.card_id === data.savedCardId,
      );
      if (!saved) throw new HttpError(404, "Saved card not found");
      card = {
        holder: saved.card_holder,
        last4: saved.card_last4,
        expiry: saved.card_expiry,
      };
    }

    const existing = (
      await db.query(
        "SELECT * FROM payments WHERE booking_id = $1 AND status IN ('pending', 'paid')",
        [data.bookingId],
      )
    ).rows[0];
    if (existing) {
      if (data.changeMethod && existing.method !== data.method) {
        if (existing.status !== "pending")
          throw new HttpError(409, "Only a pending payment can change method");
        const payment = (
          await db.query(
            "UPDATE payments SET method=$2, updated_at=now() WHERE payment_id=$1 RETURNING *",
            [existing.payment_id, data.method],
          )
        ).rows[0];
        await audit(db, actor, "payment.change_method", payment.payment_id);
        return {
          payment: await saveCardDetails(db, payment, card),
          existing: true,
        };
      }
      return {
        payment:
          existing.method === data.method
            ? await saveCardDetails(db, existing, card)
            : existing,
        existing: true,
      };
    }

    const payment = (
      await db.query(
        "INSERT INTO payments (booking_id, amount, method) VALUES ($1, $2, $3) RETURNING *",
        [data.bookingId, booking.total, data.method],
      )
    ).rows[0];
    await audit(db, actor, "payment.create", payment.payment_id);
    return {
      payment: await saveCardDetails(db, payment, card),
      existing: false,
    };
  });
}

export async function confirmDemoPayment(
  actor: Actor,
  paymentId: string,
  input: unknown,
) {
  const id = z.uuid().parse(paymentId);
  const { method } = paymentFields.pick({ method: true }).parse(input);
  return transaction(async (db) => {
    // Take the booking lock first, as in createPayment and cancellation.
    const booking = (
      await db.query(
        `SELECT booking_id, guest_id, status, cancellation_status, (check_out - check_in) * booked_rate AS total
         FROM bookings
         WHERE booking_id = (SELECT booking_id FROM payments WHERE payment_id=$1)
         FOR UPDATE`,
        [id],
      )
    ).rows[0];
    if (!booking || booking.guest_id !== actor.guest_id)
      throw new HttpError(404, "Payment not found");
    const paymentBlock = paymentCancellationBlock(booking.cancellation_status);
    if (paymentBlock) throw new HttpError(409, paymentBlock);

    const payment = (
      await db.query(
        "SELECT status, method, amount = $2::numeric AS amount_matches FROM payments WHERE payment_id=$1",
        [id, booking.total],
      )
    ).rows[0];
    if (!payment.amount_matches)
      throw new HttpError(409, "Payment amount no longer matches the booking");
    if (payment.method !== method)
      throw new HttpError(
        409,
        "Payment method changed. Reopen Pay and try again.",
      );
    if (payment.status === "paid" && booking.status === "confirmed")
      return { status: "confirmed" };
    if (payment.status !== "pending" || booking.status !== "pending")
      throw new HttpError(409, "Booking is no longer awaiting payment");

    await db.query(
      "UPDATE payments SET status='paid', updated_at=now() WHERE payment_id=$1",
      [id],
    );
    await db.query(
      "UPDATE bookings SET status='confirmed' WHERE booking_id=$1",
      [booking.booking_id],
    );
    await audit(db, actor, "payment.demo_confirm", id);
    return { status: "confirmed" };
  });
}

export async function getPayments(actor: Actor, bookingId: string | null) {
  const id = paymentFields.shape.bookingId.nullable().parse(bookingId);
  const [payments, booking, savedCards] = await Promise.all([
    pool.query(
      `SELECT p.payment_id,p.booking_id,p.amount,p.method,p.status,p.created_at,p.updated_at
       FROM payments p JOIN bookings b USING (booking_id)
       WHERE ($1::text <> 'guest' OR b.guest_id = $2)
         AND ($3::text IS NULL OR p.booking_id = $3)
       ORDER BY p.created_at DESC`,
      [actor.role, actor.guest_id, id],
    ),
    id && actor.role === "guest"
      ? pool.query<{ cancellation_status: string | null }>(
          "SELECT cancellation_status FROM bookings WHERE booking_id=$1 AND guest_id=$2",
          [id, actor.guest_id],
        )
      : null,
    id && actor.guest_id ? savedCardsQuery(pool, actor.guest_id) : null,
  ]);
  return {
    payments: payments.rows,
    savedCards: savedCards?.rows ?? [],
    paymentBlock: paymentCancellationBlock(
      booking?.rows[0]?.cancellation_status ?? null,
    ),
  };
}

export async function getPayment(actor: Actor, paymentId: string) {
  const payment = (
    await pool.query(
      `SELECT p.payment_id,p.booking_id,p.amount,p.method,p.status,p.created_at,p.updated_at
       FROM payments p JOIN bookings b USING (booking_id)
       WHERE p.payment_id = $1 AND ($2::text <> 'guest' OR b.guest_id = $3)`,
      [z.uuid().parse(paymentId), actor.role, actor.guest_id],
    )
  ).rows[0];
  if (!payment) throw new HttpError(404, "Payment not found");
  return { payment };
}
