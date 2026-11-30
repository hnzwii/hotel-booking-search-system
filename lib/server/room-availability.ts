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
