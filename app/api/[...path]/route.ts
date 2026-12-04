import { staffRequest } from "@/lib/server/staff";
import { finishAccountLink, sendAccountLink } from "@/lib/server/account-email";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool, transaction } from "@/lib/server/db";
import {
  audit,
  bookingRoles,
  createBooking,
  newId,
} from "@/lib/server/bookings";
import { createPayment, getPayment, getPayments } from "@/lib/server/payments";
import {
  availableRoom,
  availableRoomsByFloor,
} from "@/lib/server/room-availability";
import { isCurrentStay, type StayState } from "@/lib/stays";
import {
  checkOrigin,
  currentUser,
  requireUser,
  startSession,
  endSession,
} from "@/lib/server/auth";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import {
  checkDates,
  dateValue,
  guestFields,
  hotelTimeZone,
  hotelToday,
  HttpError,
  profileUpdateFields,
  roomAvailabilityFields,
  roomFloor,
  stayFields,
} from "@/lib/server/validation";
import { forecastRevenue } from "@/lib/server/finance-forecast";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const credentials = z.object({
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(12).max(128),
});
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const hideAssignedRoom = <T extends object>(booking: T) => ({
  ...booking,
  room_id: null,
  room_number: null,
  floor: null,
});
async function handle(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    checkOrigin(request);
    const path = (await params).path.join("/");
    const method = request.method;
    const url = new URL(request.url);
    const body = async () => {
      try {
        return await request.json();
      } catch {
        throw new HttpError(400, "Invalid JSON body");
      }
    };
    if (path === "health" && method === "GET") {
      await pool.query("SELECT 1");
      return json({ status: "ok" });
    }
    if (path === "session" && method === "GET")
      return json({
        user: await currentUser(),
        today: hotelToday(),
        hotelTimeZone,
      });
    if (path === "login" && method === "POST") {
      const data = credentials.parse(await body());
      const permitted = await transaction(async (db) => {
        await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
          `login:${data.email}`,
        ]);
        await db.query(
          "DELETE FROM login_attempts WHERE attempted_at < now()-interval '15 minutes'",
        );
        if (
          Number(
            (
              await db.query(
                "SELECT count(*) FROM login_attempts WHERE email=$1",
                [data.email],
              )
            ).rows[0].count,
          ) >= 10
        )
          return false;
        await db.query("INSERT INTO login_attempts(email) VALUES($1)", [
          data.email,
        ]);
        return true;
      });
      if (!permitted)
        throw new HttpError(
          429,
          "Too many attempts. Please try again in 15 minutes",
        );
      const account = (
        await pool.query("SELECT * FROM accounts WHERE email=$1", [data.email])
      ).rows[0];
      // Same password work for unknown accounts to avoid timing-based account discovery.
      const fallback = "00000000000000000000000000000000:" + "00".repeat(64);
      const valid = verifyPassword(
        data.password,
        account?.password_hash || fallback,
      );
      if (!account || !account.is_active || !valid)
        throw new HttpError(401, "Incorrect email or password");
      if (account.email_pending)
        throw new HttpError(
          403,
          "Confirm your account using the registration email",
        );
      await startSession(account.account_id, account.password_hash);
      return json({ ok: true });
    }
    if (path === "register" && method === "POST") {
      const data = guestFields.parse(await body());
      await transaction(async (db) => {
        await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
          "register:" + data.email,
        ]);
        if (
          (
            await db.query("SELECT 1 FROM accounts WHERE email=$1", [
              data.email,
            ])
          ).rowCount
        ) {
          await sendAccountLink(db, data.email, "verify");
          return;
        }
        const guestId = newId("GST");
        const id = randomUUID();
        await db.query(
          "INSERT INTO guests(guest_id,full_name,email) VALUES($1,$2,$3)",
          [guestId, data.fullName, data.email],
        );
        await db.query(
          "INSERT INTO accounts(account_id,email,password_hash,role,guest_id,email_pending) VALUES($1,$2,$3,'guest',$4,true)",
          [id, data.email, hashPassword(randomUUID()), guestId],
        );
        await sendAccountLink(db, data.email, "verify");
      });
      return json({ ok: true }, 201);
    }
    if (path === "forgot-password" && method === "POST") {
      const { email } = credentials.pick({ email: true }).parse(await body());
      await transaction((db) => sendAccountLink(db, email, "reset"));
      return json({ ok: true });
    }
    if ((path === "verify" || path === "reset") && method === "POST") {
      const data = credentials
        .pick({ password: true })
        .extend({ token: z.string().regex(/^[a-f0-9]{64}$/) })
        .parse(await body());
      await finishAccountLink(data.token, path, data.password);
      return json({ ok: true });
    }
    if (path === "logout" && method === "POST") {
      await endSession();
      return json({ ok: true });
    }
    if (path === "availability" && method === "GET") {
      const data = stayFields
        .omit({ typeCode: true })
        .parse(Object.fromEntries(url.searchParams));
      checkDates(data.checkIn, data.checkOut);
      return json({
        types: (
          await pool.query(
            `SELECT t.*,count(r.room_id)::int AS available FROM room_types t JOIN rooms r USING(type_code) WHERE t.is_active AND t.capacity >= $3 AND ${availableRoom} GROUP BY t.type_code ORDER BY t.base_rate`,
            [data.checkIn, data.checkOut, data.guests],
          )
        ).rows,
      });
    }
    const actor = await requireUser();
    if (path === "rooms/availability" && method === "GET") {
      await requireUser(["admin", "manager", "reception"]);
      const data = roomAvailabilityFields.parse(
        Object.fromEntries(url.searchParams),
      );
      checkDates(data.checkIn, data.checkOut);
      return json(await availableRoomsByFloor(data));
    }
    if (path === "profile/password" && method === "POST") {
      await transaction((db) => sendAccountLink(db, actor.email, "reset"));
      return json({ ok: true });
    }
    const staffResult = await staffRequest(actor, path, method, body);
    if (staffResult !== undefined) return json(staffResult);
    if (path === "finance" && method === "GET") {
      await requireUser(["admin", "manager"]);
      const today = hotelToday();
      const timezone = process.env.HOTEL_TIMEZONE || "Asia/Almaty";
      const from = dateValue.parse(
        url.searchParams.get("from") ?? shiftDate(today, -29),
      );
      const to = dateValue.parse(url.searchParams.get("to") ?? today);
      if (from > to)
        throw new HttpError(400, "Period start must not be after its end");
      const periodDays =
        (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
          86_400_000 +
        1;
      const granularity = periodDays <= 62 ? "day" : "week";
      const [summary, roomTypes, payments, monthly] = await Promise.all([
        pool.query(
          `SELECT
            (SELECT count(*)::int FROM rooms) AS total_rooms,
            (SELECT count(*)::int FROM rooms WHERE operational_status='ready') AS ready_rooms,
            (SELECT count(*)::int FROM rooms WHERE operational_status='maintenance') AS maintenance_rooms,
            (SELECT count(*)::int FROM rooms r WHERE EXISTS (
              SELECT 1 FROM bookings b
              WHERE b.room_id=r.room_id AND b.status='confirmed' AND b.checked_in_at IS NOT NULL
            )) AS occupied_rooms,
            (SELECT count(*)::int FROM bookings WHERE status IN ('pending','confirmed')) AS active_bookings,
            (SELECT count(*)::int FROM bookings WHERE status='confirmed' AND check_in=$1::date) AS arrivals_today,
            (SELECT count(*)::int FROM bookings WHERE status='confirmed' AND check_out=$1::date) AS departures_today,
            COALESCE((SELECT sum(amount) FROM payments WHERE status='paid'),0)::numeric(14,2)::text AS collected_revenue,
            COALESCE((SELECT sum(amount) FROM payments WHERE status='pending'),0)::numeric(14,2)::text AS pending_payments,
            COALESCE((
              SELECT sum((check_out-check_in)*booked_rate)
              FROM bookings WHERE status IN ('pending','confirmed')
            ),0)::numeric(14,2)::text AS active_booking_value`,
          [today],
        ),
        pool.query(
          `SELECT t.type_code,t.type_name,
            count(DISTINCT r.room_id)::int AS total_rooms,
            count(DISTINCT r.room_id) FILTER (WHERE r.operational_status='ready')::int AS ready_rooms,
            count(DISTINCT r.room_id) FILTER (WHERE r.operational_status='maintenance')::int AS maintenance_rooms,
            count(DISTINCT r.room_id) FILTER (WHERE b.status='confirmed' AND b.checked_in_at IS NOT NULL)::int AS occupied_rooms,
            count(b.booking_id)::int AS active_bookings,
            COALESCE(sum(b.check_out-b.check_in),0)::int AS booked_nights,
            COALESCE(
              sum((b.check_out-b.check_in)*b.booked_rate)
                / NULLIF(sum(b.check_out-b.check_in),0),
              0
            )::numeric(14,2)::text AS average_nightly_rate,
            COALESCE(sum((b.check_out-b.check_in)*b.booked_rate),0)::numeric(14,2)::text AS active_booking_value
          FROM room_types t
          LEFT JOIN rooms r USING (type_code)
          LEFT JOIN bookings b ON b.room_id=r.room_id AND b.status IN ('pending','confirmed')
          GROUP BY t.type_code,t.type_name
          ORDER BY t.type_name`,
        ),
        pool.query(
          `SELECT p.payment_id,p.booking_id,g.full_name,r.room_number,
            p.amount::text,p.method,p.status,p.created_at
          FROM payments p
          JOIN bookings b USING (booking_id)
          JOIN guests g USING (guest_id)
          JOIN rooms r USING (room_id)
          ORDER BY p.created_at DESC
          LIMIT 25`,
        ),
        pool.query(
          `WITH months AS (
            SELECT (
              date_trunc('month',$1::date::timestamp)
              - interval '11 months'
              + series.n * interval '1 month'
            )::date AS month
            FROM generate_series(0,11) AS series(n)
          ),
          booking_totals AS (
            SELECT date_trunc('month',b.created_at AT TIME ZONE $2)::date AS month,
              count(*)::int AS booking_count,
              count(*) FILTER (WHERE b.status='cancelled')::int AS cancelled_bookings,
              COALESCE(sum(b.check_out-b.check_in)
                FILTER (WHERE b.status<>'cancelled'),0)::int AS booked_nights,
              COALESCE(sum((b.check_out-b.check_in)*b.booked_rate)
                FILTER (WHERE b.status<>'cancelled'),0)::numeric(14,2)::text AS booked_value
            FROM bookings b
            WHERE b.created_at >= (
              (date_trunc('month',$1::date::timestamp)-interval '11 months')
              AT TIME ZONE $2
            )
              AND b.created_at < (
                (date_trunc('month',$1::date::timestamp)+interval '1 month')
                AT TIME ZONE $2
              )
            GROUP BY 1
          ),
          payment_totals AS (
            SELECT date_trunc('month',p.created_at AT TIME ZONE $2)::date AS month,
              COALESCE(sum(p.amount) FILTER (WHERE p.status='paid'),0)::numeric(14,2)::text AS paid_amount,
              COALESCE(sum(p.amount) FILTER (WHERE p.status='pending'),0)::numeric(14,2)::text AS pending_amount
            FROM payments p
            WHERE p.created_at >= (
              (date_trunc('month',$1::date::timestamp)-interval '11 months')
              AT TIME ZONE $2
            )
              AND p.created_at < (
                (date_trunc('month',$1::date::timestamp)+interval '1 month')
                AT TIME ZONE $2
              )
            GROUP BY 1
          )
          SELECT to_char(m.month,'YYYY-MM') AS month,
            COALESCE(b.booking_count,0)::int AS booking_count,
            COALESCE(b.cancelled_bookings,0)::int AS cancelled_bookings,
            COALESCE(b.booked_nights,0)::int AS booked_nights,
            COALESCE(b.booked_value,'0.00') AS booked_value,
            COALESCE(p.paid_amount,'0.00') AS paid_amount,
            COALESCE(p.pending_amount,'0.00') AS pending_amount
          FROM months m
          LEFT JOIN booking_totals b USING (month)
          LEFT JOIN payment_totals p USING (month)
          ORDER BY m.month`,
          [today, timezone],
        ),
      ]);
      const [periodSummary, revenueSeries, revenueByRoomType, bookingStatuses] =
        await Promise.all([
          pool.query(
            `SELECT
              (SELECT count(*)::int FROM bookings
                WHERE created_at >= ($1::date::timestamp AT TIME ZONE $3)
                  AND created_at < (($2::date + 1)::timestamp AT TIME ZONE $3)
              ) AS booking_count,
              (SELECT count(*)::int FROM bookings
                WHERE status='cancelled'
                  AND created_at >= ($1::date::timestamp AT TIME ZONE $3)
                  AND created_at < (($2::date + 1)::timestamp AT TIME ZONE $3)
              ) AS cancelled_count,
              COALESCE((SELECT sum(amount) FROM payments
                WHERE status='paid'
                  AND created_at >= ($1::date::timestamp AT TIME ZONE $3)
                  AND created_at < (($2::date + 1)::timestamp AT TIME ZONE $3)
              ),0)::numeric(14,2)::text AS collected_revenue,
              COALESCE((SELECT sum(amount) FROM payments
                WHERE status='pending'
                  AND created_at >= ($1::date::timestamp AT TIME ZONE $3)
                  AND created_at < (($2::date + 1)::timestamp AT TIME ZONE $3)
              ),0)::numeric(14,2)::text AS pending_payments`,
            [from, to, timezone],
          ),
          pool.query(
            `WITH buckets AS (
              SELECT generate_series(
                date_trunc($4, $1::date::timestamp),
                date_trunc($4, $2::date::timestamp),
                CASE WHEN $4='day' THEN interval '1 day' ELSE interval '1 week' END
              )::date AS bucket
            ),
            totals AS (
              SELECT date_trunc($4, p.created_at AT TIME ZONE $3)::date AS bucket,
                COALESCE(sum(p.amount) FILTER (WHERE p.status='paid'),0)
                  ::numeric(14,2)::text AS paid_amount,
                count(*) FILTER (WHERE p.status='paid')::int AS paid_transactions
              FROM payments p
              WHERE p.created_at >= ($1::date::timestamp AT TIME ZONE $3)
                AND p.created_at < (($2::date + 1)::timestamp AT TIME ZONE $3)
              GROUP BY 1
            )
            SELECT to_char(b.bucket,'YYYY-MM-DD') AS bucket,
              COALESCE(t.paid_amount,'0.00') AS paid_amount,
              COALESCE(t.paid_transactions,0)::int AS paid_transactions
            FROM buckets b LEFT JOIN totals t USING (bucket)
            ORDER BY b.bucket`,
            [from, to, timezone, granularity],
          ),
          pool.query(
            `SELECT rt.type_code,rt.type_name,
              COALESCE(sum(p.amount),0)::numeric(14,2)::text AS paid_amount
            FROM room_types rt
            LEFT JOIN rooms r USING (type_code)
            LEFT JOIN bookings b ON b.room_id=r.room_id
            LEFT JOIN payments p ON p.booking_id=b.booking_id AND p.status='paid'
              AND p.created_at >= ($1::date::timestamp AT TIME ZONE $3)
              AND p.created_at < (($2::date + 1)::timestamp AT TIME ZONE $3)
            GROUP BY rt.type_code,rt.type_name
            ORDER BY rt.type_name`,
            [from, to, timezone],
          ),
          pool.query(
            `WITH statuses(status) AS (
              VALUES ('pending'),('confirmed'),('cancelled'),('completed')
            ),
            totals AS (
              SELECT status,count(*)::int AS booking_count
              FROM bookings
              WHERE created_at >= ($1::date::timestamp AT TIME ZONE $3)
                AND created_at < (($2::date + 1)::timestamp AT TIME ZONE $3)
              GROUP BY status
            )
            SELECT statuses.status,COALESCE(totals.booking_count,0)::int AS booking_count
            FROM statuses LEFT JOIN totals USING (status)
            ORDER BY statuses.status`,
            [from, to, timezone],
          ),
        ]);
      const forecast = forecastRevenue(revenueSeries.rows, granularity);
      return json({
        summary: summary.rows[0],
        roomTypes: roomTypes.rows,
        payments: payments.rows,
        monthly: monthly.rows,
        analytics: {
          from,
          to,
          granularity,
          metrics: periodSummary.rows[0],
          revenueSeries: revenueSeries.rows,
          revenueByRoomType: revenueByRoomType.rows,
          bookingStatuses: bookingStatuses.rows,
          forecast,
        },
      });
    }
    if (path === "profile" && method === "GET")
      return json({
        profile: actor.guest_id
          ? (
              await pool.query("SELECT * FROM guests WHERE guest_id=$1", [
                actor.guest_id,
              ])
            ).rows[0]
          : null,
      });
    if (path === "profile" && method === "PATCH") {
      await requireUser(["guest"]);
      const data = profileUpdateFields.parse(await body());
      const names = "firstName" in data ? data : null;
      const legacyName = "fullName" in data ? data.fullName : null;
      const profile = await transaction(async (db) => {
        const updated = await db.query(
          `UPDATE guests SET full_name=COALESCE($1, full_name),
             first_name=COALESCE($2, first_name), last_name=COALESCE($3, last_name),
             country=CASE WHEN $4::boolean THEN $5 ELSE country END,
             phone=CASE WHEN $6::boolean THEN $7 ELSE phone END
           WHERE guest_id=$8
           RETURNING full_name, first_name, last_name, email, country, phone`,
          [
            names ? `${names.firstName} ${names.lastName}` : legacyName,
            names?.firstName ?? null,
            names?.lastName ?? null,
            data.country !== undefined,
            data.country ?? null,
            data.phone !== undefined,
            data.phone ?? null,
            actor.guest_id,
          ],
        );
        if (!updated.rowCount) throw new HttpError(404, "Guest not found");
        await audit(db, actor, "guest.profile", actor.guest_id!);
        return updated.rows[0];
      });
      return json({ ok: true, profile });
    }
    if (path === "cancellations" && method === "GET") {
      await requireUser(["reception"]);
      return json({
        requests: (
          await pool.query(
            `SELECT b.booking_id, b.check_in::text, b.check_out::text, g.full_name, r.room_number
         FROM bookings b JOIN guests g USING(guest_id) JOIN rooms r USING(room_id)
         WHERE b.cancellation_status='pending' ORDER BY b.cancellation_requested_at, b.booking_id`,
          )
        ).rows,
      });
    }
    if (
      /^cancellations\/[^/]+$/.test(path) &&
      (method === "POST" || method === "PATCH")
    ) {
      await requireUser(method === "POST" ? ["guest"] : ["reception"]);
      const id = z.string().max(12).parse(path.split("/")[1]);
      const status =
        method === "POST"
          ? "pending"
          : z
              .object({
                decision: z.enum(["approved", "rejected"]),
              })
              .parse(await body()).decision;
      await transaction(async (db) => {
        const booking = (
          await db.query(
            "SELECT guest_id,status,checked_in_at,cancellation_status FROM bookings WHERE booking_id=$1 FOR UPDATE",
            [id],
          )
        ).rows[0];
        if (
          !booking ||
          (actor.role === "guest" && booking.guest_id !== actor.guest_id)
        )
          throw new HttpError(404, "Booking not found");
        if (booking.cancellation_status === status) return;
        if (
          !["confirmed", "pending"].includes(booking.status) ||
          booking.checked_in_at
        )
          throw new HttpError(409, "This stay can no longer be cancelled");
        if (status === "pending") {
          if (booking.cancellation_status)
            throw new HttpError(409, "This request has already been reviewed");
          await db.query(
            "UPDATE bookings SET cancellation_status='pending', cancellation_requested_at=now() WHERE booking_id=$1",
            [id],
          );
        } else {
          if (booking.cancellation_status !== "pending")
            throw new HttpError(409, "No pending request for this booking");
          await db.query(
            `UPDATE bookings SET cancellation_status=$2,
            status=CASE WHEN $2='approved' THEN 'cancelled' ELSE status END WHERE booking_id=$1`,
            [id, status],
          );
        }
        await audit(db, actor, "cancellation." + status, id);
      });
      return json({ ok: true });
    }
    if (path === "bookings" && method === "POST") {
      await requireUser(bookingRoles);
      const result = await createBooking(
        actor,
        await body(),
        request.headers.get("idempotency-key"),
      );
      return json(
        actor.role === "guest"
          ? { ...result, booking: hideAssignedRoom(result.booking) }
          : result,
        201,
      );
    }
    if (path === "bookings" && method === "GET") {
      await requireUser([
        "admin",
        "guest",
        "reception",
        "manager",
        "housekeeping",
      ]);
      if (actor.role === "guest" && !actor.guest_id)
        return json({ bookings: [] });
      const arrival = url.searchParams.get("arrival");
      if (arrival) dateValue.parse(arrival);
      if (actor.role === "housekeeping")
        return json({
          bookings: (
            await pool.query(
              `SELECT b.booking_id,r.room_number,r.floor,b.check_in::text,b.check_out::text,b.special_request,b.status FROM bookings b JOIN rooms r USING(room_id) WHERE b.status='confirmed' AND ($1::date IS NULL OR b.check_in=$1) ORDER BY b.check_in,r.room_number`,
              [arrival],
            )
          ).rows,
        });
      const { rows: bookings } = await pool.query<StayState>(
        `SELECT b.*,b.check_in::text,b.check_out::text,g.full_name,g.email,r.room_number,r.floor,r.type_code,t.type_name,(b.check_out-b.check_in)*b.booked_rate AS total FROM bookings b JOIN guests g USING(guest_id) JOIN rooms r USING(room_id) JOIN room_types t USING(type_code) WHERE ($1::text IS NULL OR b.guest_id=$1) AND ($2::date IS NULL OR (b.check_in=$2 AND b.status IN ('pending','confirmed'))) ORDER BY b.check_in DESC,b.created_at DESC`,
        [actor.role === "guest" ? actor.guest_id : null, arrival],
      );
      if (actor.role !== "guest") return json({ bookings });
      const today = hotelToday();
      return json({
        bookings: bookings.map((booking) =>
          isCurrentStay(booking, today) ? booking : hideAssignedRoom(booking),
        ),
      });
    }
    if (/^bookings\/[^/]+$/.test(path) && method === "PATCH") {
      await requireUser(["admin", "manager"]);
      const id = z.string().max(12).parse(path.split("/")[1]);
      const data = z
        .object({
          status: z.enum(["confirmed", "cancelled", "completed"]),
          checkIn: dateValue.optional(),
          checkOut: dateValue.optional(),
          roomId: z.number().int().positive().optional(),
          specialRequest: z.string().max(500).optional(),
        })
        .parse(await body());
      await transaction(async (db) => {
        const old = (
          await db.query(
            "SELECT *,check_in::text,check_out::text FROM bookings WHERE booking_id=$1 FOR UPDATE",
            [id],
          )
        ).rows[0];
        if (!old) throw new HttpError(404, "Booking not found");
        if (old.status === "pending") {
          if (data.status !== "cancelled")
            throw new HttpError(
              409,
              "Awaiting-payment bookings can only be cancelled",
            );
          await db.query(
            "UPDATE bookings SET status='cancelled' WHERE booking_id=$1",
            [id],
          );
          await audit(db, actor, "booking.update", id);
          return;
        }
        if (old.status !== "confirmed")
          throw new HttpError(409, "Only confirmed bookings can be changed");
        if (old.checked_in_at)
          throw new HttpError(409, "Use check-out for an occupied stay");
        const checkIn = data.checkIn || old.check_in,
          checkOut = data.checkOut || old.check_out;
        checkDates(
          checkIn,
          checkOut,
          data.checkIn !== undefined && data.checkIn !== old.check_in,
        );
        if (data.status === "completed" && checkOut > hotelToday())
          throw new HttpError(
            400,
            "A stay can be completed on or after the check-out date",
          );
        const room = (
          await db.query("SELECT * FROM rooms WHERE room_id=$1 FOR UPDATE", [
            data.roomId || old.room_id,
          ])
        ).rows[0];
        if (!room) throw new HttpError(404, "Room not found");
        if (data.status === "confirmed" && room.operational_status !== "ready")
          throw new HttpError(409, "Room is under maintenance");
        if (
          room.type_code !==
          (
            await db.query("SELECT type_code FROM rooms WHERE room_id=$1", [
              old.room_id,
            ])
          ).rows[0].type_code
        )
          throw new HttpError(
            400,
            "You can only move a booking within the same room type",
          );
        await db.query(
          "UPDATE bookings SET status=$1,check_in=$2,check_out=$3,room_id=$4,special_request=$5 WHERE booking_id=$6",
          [
            data.status,
            checkIn,
            checkOut,
            room.room_id,
            data.specialRequest ?? old.special_request,
            id,
          ],
        );
        await audit(db, actor, "booking.update", id);
      });
      return json({ ok: true });
    }
    if (path === "payments" && method === "POST") {
      await requireUser(bookingRoles);
      const result = await createPayment(actor, await body());
      return json(result, result.existing ? 200 : 201);
    }
    if (path === "payments" && method === "GET") {
      await requireUser(bookingRoles);
      return json(await getPayments(actor, url.searchParams.get("bookingId")));
    }
    if (/^payments\/[^/]+$/.test(path) && method === "GET") {
      await requireUser(bookingRoles);
      return json(await getPayment(actor, path.split("/")[1]));
    }
    if (path === "guests" && method === "GET") {
      await requireUser(["admin", "reception", "manager", "steward"]);
      return json({
        guests: (
          await pool.query(
            `SELECT g.guest_id,g.full_name,g.email,g.created_at,g.first_name,g.last_name,EXISTS(SELECT 1 FROM correction_permissions p WHERE p.guest_id=g.guest_id AND p.expires_at>now()) AS correction_allowed FROM guests g ORDER BY g.full_name`,
          )
        ).rows,
      });
    }
    if (path.startsWith("guests/") && method === "PATCH") {
      await requireUser(["admin", "manager", "steward"]);
      const id = path.split("/")[1];
      const data = guestFields.parse(await body());
      await transaction(async (db) => {
        if (
          actor.role === "steward" &&
          !(
            await db.query(
              "SELECT 1 FROM correction_permissions WHERE guest_id=$1 AND expires_at>now() FOR UPDATE",
              [id],
            )
          ).rowCount
        )
          throw new HttpError(
            403,
            "Manager authorization is required to correct this guest",
          );
        if (
          !(
            await db.query(
              "UPDATE guests SET full_name=$1,email=$2 WHERE guest_id=$3",
              [data.fullName, data.email, id],
            )
          ).rowCount
        )
          throw new HttpError(404, "Guest not found");
        await audit(db, actor, "guest.correct", id);
      });
      return json({ ok: true });
    }
    if (path === "correction-permissions" && method === "POST") {
      await requireUser(["admin", "manager"]);
      const { guestId } = z
        .object({ guestId: z.string().max(12) })
        .parse(await body());
      await transaction(async (db) => {
        await db.query(
          "INSERT INTO correction_permissions VALUES($1,$2,now()+interval '1 day') ON CONFLICT(guest_id) DO UPDATE SET authorized_by=$2,expires_at=now()+interval '1 day'",
          [guestId, actor.account_id],
        );
        await audit(db, actor, "guest.authorize_correction", guestId);
      });
      return json({ ok: true });
    }
    if (path === "inventory" && method === "GET") {
      await requireUser(["admin", "manager", "reception"]);
      return json({
        rooms: (await pool.query("SELECT * FROM rooms ORDER BY room_number"))
          .rows,
        types: (await pool.query("SELECT * FROM room_types ORDER BY base_rate"))
          .rows,
      });
    }
    if (path === "rooms" && method === "POST") {
      await requireUser(["admin", "manager"]);
      const data = z
        .object({
          roomNumber: z.string().trim().min(1).max(10),
          typeCode: z.enum(["STD", "DLX", "STE"]),
          floor: roomFloor.nullish(),
        })
        .parse(await body());
      await transaction(async (db) => {
        const r = (
          await db.query(
            "INSERT INTO rooms(room_number,type_code,floor) VALUES($1,$2,$3) RETURNING room_id",
            [data.roomNumber, data.typeCode, data.floor ?? null],
          )
        ).rows[0];
        await audit(db, actor, "room.create", String(r.room_id));
      });
      return json({ ok: true }, 201);
    }
    if (path.startsWith("rooms/") && method === "PATCH") {
      await requireUser(["admin", "manager"]);
      const id = z.coerce.number().int().positive().parse(path.split("/")[1]);
      const data = z
        .object({
          operationalStatus: z.enum(["ready", "maintenance"]).optional(),
          floor: roomFloor.nullish(),
        })
        .refine(
          (room) =>
            room.operationalStatus !== undefined || room.floor !== undefined,
        )
        .parse(await body());
      await transaction(async (db) => {
        if (
          !(
            await db.query("SELECT 1 FROM rooms WHERE room_id=$1 FOR UPDATE", [
              id,
            ])
          ).rowCount
        )
          throw new HttpError(404, "Room not found");
        if (
          data.operationalStatus === "maintenance" &&
          (
            await db.query(
              "SELECT 1 FROM bookings WHERE room_id=$1 AND status IN ('pending','confirmed') AND (check_out>$2 OR checked_in_at IS NOT NULL)",
              [id, hotelToday()],
            )
          ).rowCount
        )
          throw new HttpError(
            409,
            "Move or cancel the room bookings before setting maintenance",
          );
        await db.query(
          `UPDATE rooms SET operational_status=COALESCE($1,operational_status),
             floor=CASE WHEN $2::boolean THEN $3 ELSE floor END WHERE room_id=$4`,
          [
            data.operationalStatus ?? null,
            data.floor !== undefined,
            data.floor ?? null,
            id,
          ],
        );
        await audit(db, actor, "room.update", String(id));
      });
      return json({ ok: true });
    }
    if (path.startsWith("room-types/") && method === "PATCH") {
      await requireUser(["admin", "manager"]);
      const code = z.enum(["STD", "DLX", "STE"]).parse(path.split("/")[1]);
      const data = z
        .object({
          baseRate: z
            .number()
            .min(0)
            .max(99999999.99)
            .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 0.00001),
          isActive: z.boolean(),
        })
        .parse(await body());
      await transaction(async (db) => {
        await db.query(
          "UPDATE room_types SET base_rate=$1,is_active=$2 WHERE type_code=$3",
          [data.baseRate, data.isActive, code],
        );
        await audit(db, actor, "room_type.update", code);
      });
      return json({ ok: true });
    }
    if (path === "quality" && method === "GET") {
      await requireUser(["admin", "manager", "steward"]);
      return json({
        duplicates: (
          await pool.query(
            "SELECT lower(email) AS email,count(*)::int AS count FROM guests GROUP BY lower(email) HAVING count(*)>1",
          )
        ).rows,
        audit: (
          await pool.query(
            "SELECT l.*,a.role FROM audit_log l LEFT JOIN accounts a USING(account_id) ORDER BY l.id DESC LIMIT 100",
          )
        ).rows,
      });
    }
    throw new HttpError(404, "Not found");
  } catch (error) {
    if (error instanceof HttpError)
      return json({ error: error.message }, error.status);
    if (error instanceof z.ZodError)
      return json(
        { error: "Please check the form fields", fields: error.flatten() },
        400,
      );
    const code = (error as { code?: string }).code;
    if (code === "23P01")
      return json(
        { error: "This room is already booked for these dates" },
        409,
      );
    if (code === "23505")
      return json({ error: "A record with these details already exists" }, 409);
    if (code === "23503")
      return json(
        { error: "A related record is missing or still in use" },
        409,
      );
    if (code === "40P01" || code === "40001")
      return json(
        { error: "The data changed during this request. Please try again" },
        409,
      );
    console.error("Hotel API error", error);
    return json({ error: "Service temporarily unavailable" }, 500);
  }
}
export { handle as GET, handle as POST, handle as PATCH };
