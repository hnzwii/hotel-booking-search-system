import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { pool } from "./db";
import { HttpError } from "./validation";
export type Role =
  "admin" | "guest" | "reception" | "housekeeping" | "manager" | "steward";
export type Actor = {
  account_id: string;
  email: string;
  role: Role;
  guest_id: string | null;
};
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function currentUser(): Promise<Actor | null> {
  const token = (await cookies()).get("hotel_session")?.value;
  if (!token) return null;
  return (
    (
      await pool.query(
        `SELECT a.account_id,a.email,a.role,a.guest_id FROM sessions s JOIN accounts a USING(account_id) WHERE s.token_hash=$1 AND s.expires_at>now() AND a.is_active`,
        [digest(token)],
      )
    ).rows[0] || null
  );
}
export async function requireUser(roles?: Role[]) {
  const actor = await currentUser();
  if (!actor) throw new HttpError(401, "Please sign in");
  if (roles && !roles.includes(actor.role))
    throw new HttpError(403, "Permission denied");
  return actor;
}
export async function startSession(accountId: string, passwordHash: string) {
  const token = randomBytes(32).toString("hex");
  const result = await pool.query(
    `INSERT INTO sessions SELECT $1,account_id,now()+interval '12 hours' FROM accounts
     WHERE account_id=$2 AND password_hash=$3 AND is_active AND NOT email_pending FOR SHARE`,
    [digest(token), accountId, passwordHash],
  );
  if (!result.rowCount) throw new HttpError(401, "Please sign in again");
  (await cookies()).set("hotel_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 43200,
  });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get("hotel_session")?.value;
  if (token)
    await pool.query("DELETE FROM sessions WHERE token_hash=$1", [
      digest(token),
    ]);
  jar.delete("hotel_session");
}
export function checkOrigin(request: Request) {
  if (
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("origin") !==
      (process.env.APP_ORIGIN || "http://localhost:3000")
  )
    throw new HttpError(403, "Request origin is not allowed");
}
