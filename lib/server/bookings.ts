import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { z } from "zod";
import { transaction } from "./db";
import { type Actor, type Role, digest } from "./auth";
import { bookingFields, checkDates, HttpError } from "./validation";
export const newId = (prefix: string) =>
  prefix + randomBytes(7).toString("base64url").slice(0, 9);
export const bookingRoles: Role[] = ["admin", "guest", "reception", "manager"];
export async function audit(
  db: PoolClient,
  actor: Actor,
  action: string,
  id: string,
) {
  await db.query(
    "INSERT INTO audit_log(account_id,action,entity_id) VALUES($1,$2,$3)",
    [actor.account_id, action, id],
  );
}
export async function createBooking(
  actor: Actor,
  input: unknown,
  key: unknown,
) {
  if (!bookingRoles.includes(actor.role))
    throw new HttpError(403, "Permission denied: cannot create bookings");
  if (actor.role === "guest" && !actor.guest_id)
    throw new HttpError(403, "Guest profile is required");

  const data = bookingFields.parse(input);
  const requestKey = z.uuid().parse(key);
  const payloadHash = digest(JSON.stringify(data));
  return transaction(async (db) => {
    // Serialize retries and duplicate submissions by the same account.
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      actor.account_id,
    ]);
    const prior = (
      await db.query(
        "SELECT * FROM booking_requests WHERE account_id=$1 AND request_key=$2",
        [actor.account_id, requestKey],
      )
    ).rows[0];
    if (prior) {
      if (prior.payload_hash !== payloadHash)
        throw new HttpError(
          409,
          "This request key was already used with different details",
        );
      return {
        booking: (
          await db.query("SELECT * FROM bookings WHERE booking_id=$1", [
            prior.booking_id,
          ])
        ).rows[0],
        existing: true,
      };
    }
    checkDates(data.checkIn, data.checkOut);
    const type = (
      await db.query("SELECT * FROM room_types WHERE type_code=$1 FOR SHARE", [
        data.typeCode,
      ])
    ).rows[0];
    if (!type?.is_active || type.capacity < data.guests)
      throw new HttpError(
        400,
        "Room type is inactive or has insufficient capacity",
      );
    let guestId = actor.role === "guest" ? actor.guest_id : data.guestId;
    if (guestId) {
      if (
        !(
          await db.query("SELECT 1 FROM guests WHERE guest_id=$1 FOR UPDATE", [
            guestId,
          ])
        ).rowCount
      )
        throw new HttpError(404, "Guest not found");
    } else {
      if (!data.fullName || !data.email)
        throw new HttpError(400, "Enter the guest name and email");
      // Contact details are not a primary key. Match only an exact existing contact.
      const contact = (
        await db.query(
          "SELECT guest_id FROM guests WHERE full_name=$1 AND lower(email)=lower($2) ORDER BY created_at LIMIT 1 FOR UPDATE",
          [data.fullName, data.email],
        )
      ).rows[0];
      guestId = contact?.guest_id;
    }
    if (guestId) {
      const duplicate = (
        await db.query(
          `SELECT b.* FROM bookings b JOIN rooms r USING(room_id) WHERE b.guest_id=$1 AND r.type_code=$2 AND b.check_in=$3 AND b.check_out=$4 AND b.status IN ('pending','confirmed') LIMIT 1`,
          [guestId, data.typeCode, data.checkIn, data.checkOut],
        )
      ).rows[0];
      if (duplicate) {
        await db.query("INSERT INTO booking_requests VALUES($1,$2,$3,$4)", [
          actor.account_id,
          requestKey,
          payloadHash,
          duplicate.booking_id,
        ]);
        return { booking: duplicate, existing: true };
      }
    }
    const room = (
      await db.query(
        `SELECT r.* FROM rooms r WHERE type_code=$1 AND operational_status='ready' AND NOT EXISTS(SELECT 1 FROM bookings b WHERE b.room_id=r.room_id AND b.status IN ('pending','confirmed') AND b.check_in<$3 AND b.check_out>$2) ORDER BY room_number FOR UPDATE OF r SKIP LOCKED LIMIT 1`,
        [data.typeCode, data.checkIn, data.checkOut],
      )
    ).rows[0];
    if (!room)
      throw new HttpError(
        409,
        "No rooms available. Refresh the search or choose different dates",
      );
    if (!guestId) {
      guestId = newId("GST");
      await db.query(
        "INSERT INTO guests(guest_id,full_name,email) VALUES($1,$2,$3)",
        [guestId, data.fullName, data.email!.toLowerCase()],
      );
    }
    const booking = (
      await db.query(
        `INSERT INTO bookings(booking_id,guest_id,room_id,check_in,check_out,booked_rate,special_request,status,guests) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [
          newId("BK-"),
          guestId,
          room.room_id,
          data.checkIn,
          data.checkOut,
          type.base_rate,
          data.specialRequest || null,
          actor.role === "guest" ? "pending" : "confirmed",
          data.guests,
        ],
      )
    ).rows[0];
    await db.query("INSERT INTO booking_requests VALUES($1,$2,$3,$4)", [
      actor.account_id,
      requestKey,
      payloadHash,
      booking.booking_id,
    ]);
    await audit(db, actor, "booking.create", booking.booking_id);
    return { booking, existing: false };
  });
}
