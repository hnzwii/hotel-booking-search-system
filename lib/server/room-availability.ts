import type { Pool, PoolClient } from "pg";
import { pool } from "./db";

// Queries using this predicate bind check-in and check-out as $1 and $2.
export const availableRoom = `
  r.operational_status='ready' AND NOT EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.room_id=r.room_id AND b.status IN ('pending','confirmed')
      AND b.check_in<$2 AND b.check_out>$1
  )`;

type AvailableRoom = {
  room_id: number;
  room_number: string;
  floor: number | null;
  type_code: string;
};

export async function availableRoomsByFloor({
  checkIn,
  checkOut,
  typeCode,
  guests,
  floor,
}: {
  checkIn: string;
  checkOut: string;
  typeCode: string;
  guests: number;
  floor?: number | null;
}) {
  const { rows } = await pool.query<AvailableRoom>(
    `SELECT r.room_id,r.room_number,r.floor,r.type_code
     FROM rooms r JOIN room_types t USING(type_code)
     WHERE t.type_code=$3 AND t.is_active AND t.capacity >= $4 AND ${availableRoom}
     ORDER BY r.floor NULLS LAST,r.room_number`,
    [checkIn, checkOut, typeCode, guests],
  );
  const counts = new Map<number | null, number>();
  for (const room of rows) {
    counts.set(room.floor, (counts.get(room.floor) ?? 0) + 1);
  }
  return {
    floors: Array.from(counts, ([floor, available]) => ({ floor, available })),
    rooms:
      floor === undefined ? rows : rows.filter((room) => room.floor === floor),
  };
}

export async function checkInRooms(
  db: Pool | PoolClient,
  bookingId: string,
  roomId?: number,
) {
  const { rows } = await db.query<
    Pick<AvailableRoom, "room_id" | "room_number" | "floor">
  >(
    `SELECT r.room_id,r.room_number,r.floor
     FROM bookings stay
     JOIN rooms reserved ON reserved.room_id=stay.room_id
     JOIN rooms r ON r.type_code=reserved.type_code
     JOIN room_types t ON t.type_code=r.type_code
     WHERE stay.booking_id=$1 AND ($2::int IS NULL OR r.room_id=$2)
       AND r.operational_status='ready' AND r.cleaning_status='clean'
       AND t.capacity >= COALESCE(stay.guests,1)
       AND NOT EXISTS (
         SELECT 1 FROM bookings other
         WHERE other.room_id=r.room_id AND other.booking_id<>stay.booking_id
           AND other.status IN ('pending','confirmed')
           AND (other.checked_in_at IS NOT NULL
             OR (other.check_in<stay.check_out AND other.check_out>stay.check_in))
       )
     ORDER BY r.floor NULLS LAST,r.room_number`,
    [bookingId, roomId ?? null],
  );
  return rows;
}
