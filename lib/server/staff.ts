import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool, transaction } from "./db";
import { type Actor, requireUser } from "./auth";
import { audit } from "./bookings";
import { hashPassword } from "./password";
import { checkInRooms } from "./room-availability";
import { hotelToday, HttpError, roomFloor } from "./validation";

const staffRole = z.enum(["manager", "reception", "housekeeping", "steward"]);
export async function staffRequest(
  actor: Actor,
  path: string,
  method: string,
  body: () => Promise<unknown>,
): Promise<unknown | undefined> {
  if (path === "staff" && method === "GET") {
    await requireUser(["admin"]);
    return {
      accounts: (
        await pool.query(
          "SELECT account_id,email,role,is_active FROM accounts WHERE role<>'guest' ORDER BY email",
        )
      ).rows,
    };
  }
  if (path === "staff" && method === "POST") {
    await requireUser(["admin"]);
    const data = z
      .object({
        email: z
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
        password: z.string().min(12).max(128),
        role: staffRole,
      })
      .parse(await body());
    await transaction(async (db) => {
      const id = randomUUID();
      await db.query(
        "INSERT INTO accounts(account_id,email,password_hash,role) VALUES($1,$2,$3,$4)",
        [id, data.email, hashPassword(data.password), data.role],
      );
      await audit(db, actor, "staff.create", id);
    });
    return { ok: true };
  }
  if (/^staff\/[^/]+$/.test(path) && method === "PATCH") {
    await requireUser(["admin"]);
    const id = z.uuid().parse(path.split("/")[1]);
    const data = z
      .object({ role: staffRole, isActive: z.boolean() })
      .parse(await body());
    await transaction(async (db) => {
      const account = (
        await db.query(
          "SELECT role FROM accounts WHERE account_id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!account) throw new HttpError(404, "Account not found");
      if (["admin", "guest"].includes(account.role))
        throw new HttpError(403, "Only staff accounts can be changed here");
      await db.query(
        "UPDATE accounts SET role=$1,is_active=$2 WHERE account_id=$3",
        [data.role, data.isActive, id],
      );
      await db.query("DELETE FROM sessions WHERE account_id=$1", [id]);
      await audit(db, actor, "staff.update", id);
    });
    return { ok: true };
  }
  if (path === "housekeeping" && method === "GET") {
    await requireUser(["admin", "manager", "reception", "housekeeping"]);
    return {
      rooms: (
        await pool.query(`
          SELECT r.room_id,r.room_number,r.floor,r.operational_status,r.cleaning_status,
            stay.booking_id IS NOT NULL AS occupied, stay.booking_id AS active_booking_id
          FROM rooms r
          LEFT JOIN LATERAL (
            SELECT b.booking_id FROM bookings b
            WHERE b.room_id=r.room_id AND b.status='confirmed' AND b.checked_in_at IS NOT NULL
            ORDER BY b.checked_in_at DESC,b.booking_id
            LIMIT 1
          ) stay ON true
          ORDER BY r.room_number`)
      ).rows,
    };
  }
  if (/^housekeeping\/\d+$/.test(path) && method === "PATCH") {
    await requireUser(["admin", "manager", "housekeeping"]);
    const id = Number(path.split("/")[1]);
    const data = z
      .object({ status: z.enum(["dirty", "cleaning", "clean"]) })
      .parse(await body());
    await transaction(async (db) => {
      const room = (
        await db.query("SELECT * FROM rooms WHERE room_id=$1 FOR UPDATE", [id])
      ).rows[0];
      if (!room) throw new HttpError(404, "Room not found");
      if (room.operational_status === "maintenance")
        throw new HttpError(409, "Room is under maintenance");
      const next: Record<string, string> = {
        dirty: "cleaning",
        cleaning: "clean",
        clean: "dirty",
      };
      if (next[room.cleaning_status] !== data.status)
        throw new HttpError(409, "Room status changed. Refresh and try again");
      await db.query("UPDATE rooms SET cleaning_status=$1 WHERE room_id=$2", [
        data.status,
        id,
      ]);
      await audit(db, actor, `room.cleaning.${data.status}`, String(id));
    });
    return { ok: true };
  }
  if (/^bookings\/[^/]+\/check-in$/.test(path) && method === "GET") {
    await requireUser(["admin", "manager", "reception"]);
    const { rows } = await pool.query(
      `SELECT b.booking_id,b.check_in::text,b.check_out::text,b.status,b.checked_in_at,
              g.first_name,g.last_name,g.full_name,g.email,g.phone,g.country,t.type_name,
              ARRAY(SELECT DISTINCT unit.floor FROM rooms unit
                    WHERE unit.type_code=r.type_code ORDER BY unit.floor) AS floors
       FROM bookings b JOIN guests g USING(guest_id)
       JOIN rooms r USING(room_id) JOIN room_types t USING(type_code)
       WHERE b.booking_id=$1`,
      [path.split("/")[1]],
    );
    const booking = rows[0];
    if (!booking) throw new HttpError(404, "Booking not found");
    if (booking.status !== "confirmed" || booking.checked_in_at)
      throw new HttpError(409, "This booking is no longer awaiting check-in");
    return { booking, rooms: await checkInRooms(pool, booking.booking_id) };
  }
  if (
    /^bookings\/[^/]+\/(check-in|check-out)$/.test(path) &&
    method === "POST"
  ) {
    await requireUser(["admin", "manager", "reception"]);
    const [, id, operation] = path.split("/");
    // Older clients confirm the room already held by the booking with an empty POST.
    const selection =
      operation === "check-in"
        ? z
            .object({
              roomId: z.number().int().positive().max(2147483647),
              floor: roomFloor.nullable(),
            })
            .optional()
            .parse(await body())
        : undefined;
    await transaction(async (db) => {
      const booking = (
        await db.query(
          "SELECT *,check_in::text,check_out::text FROM bookings WHERE booking_id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!booking) throw new HttpError(404, "Booking not found");
      if (booking.status !== "confirmed")
        throw new HttpError(409, "Booking is no longer active");
      if (operation === "check-in") {
        if (booking.checked_in_at)
          throw new HttpError(409, "Guest is already checked in");
        if (
          hotelToday() < booking.check_in ||
          hotelToday() >= booking.check_out
        )
          throw new HttpError(
            400,
            "Check-in is only available during the booked stay",
          );
        const roomId = selection?.roomId ?? booking.room_id;
        // Take the lock first. The availability query then sees bookings and
        // cleaning changes committed while this transaction was waiting.
        await db.query(
          "SELECT room_id FROM rooms WHERE room_id=$1 FOR UPDATE",
          [roomId],
        );
        const [room] = await checkInRooms(db, id, roomId);
        if (!room || (selection && room.floor !== selection.floor))
          throw new HttpError(
            409,
            "This room is no longer available on the selected floor",
          );
        await db.query(
          "UPDATE bookings SET room_id=$2,checked_in_at=now() WHERE booking_id=$1",
          [id, roomId],
        );
      } else {
        if (!booking.checked_in_at)
          throw new HttpError(409, "Guest has not checked in");
        await db.query(
          "UPDATE bookings SET status='completed',checked_out_at=now() WHERE booking_id=$1",
          [id],
        );
        await db.query(
          "UPDATE rooms SET cleaning_status='dirty' WHERE room_id=$1",
          [booking.room_id],
        );
      }
      await audit(db, actor, `booking.${operation}`, id);
    });
    return { ok: true };
  }
}
