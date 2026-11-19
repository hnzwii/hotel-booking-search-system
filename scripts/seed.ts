import { randomUUID } from "node:crypto";
import { pool, transaction } from "../lib/server/db";
import { hashPassword } from "../lib/server/password";
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 12)
  throw new Error("Set DEMO_PASSWORD with at least 12 characters");
await transaction(async (db) => {
  for (const [code, name, capacity, rate] of [
    ["STD", "Standard", 2, 25000],
    ["DLX", "Deluxe", 3, 40000],
    ["STE", "Suite", 4, 65000],
  ]) {
    await db.query(
      "INSERT INTO room_types VALUES($1,$2,$3,$4,true) ON CONFLICT DO NOTHING",
      [code, name, capacity, rate],
    );
  }
  for (const [number, type] of [
    ["101", "STD"],
    ["102", "STD"],
    ["103", "STD"],
    ["201", "DLX"],
    ["202", "DLX"],
    ["301", "STE"],
  ]) {
    await db.query(
      "INSERT INTO rooms(room_number,type_code) VALUES($1,$2) ON CONFLICT DO NOTHING",
      [number, type],
    );
  }
  await db.query(
    "INSERT INTO guests(guest_id,full_name,email) VALUES('GST-DEMO','Anna Kim','guest@hotel.local') ON CONFLICT DO NOTHING",
  );
  for (const role of [
    "admin",
    "guest",
    "reception",
    "housekeeping",
    "manager",
    "steward",
  ]) {
    await db.query(
      "INSERT INTO accounts(account_id,email,password_hash,role,guest_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
      [
        randomUUID(),
        `${role}@hotel.local`,
        hashPassword(password),
        role,
        role === "guest" ? "GST-DEMO" : null,
      ],
    );
  }
});
await pool.end();
console.log("Demo rooms and six accounts ready (existing accounts unchanged)");
