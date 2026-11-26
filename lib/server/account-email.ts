import { randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import type { PoolClient } from "pg";
import { digest } from "./auth";
import { transaction } from "./db";
import { hashPassword } from "./password";
import { HttpError } from "./validation";

type Purpose = "verify" | "reset";

export async function sendAccountLink(
  db: PoolClient,
  email: string,
  purpose: Purpose,
) {
  const account = (
    await db.query(
      "SELECT account_id FROM accounts WHERE email=$1 AND is_active AND email_pending=$2 FOR UPDATE",
      [email, purpose === "verify"],
    )
  ).rows[0];
  if (!account) return;
  const token = randomBytes(32).toString("hex");
  const result = await db.query(
    `INSERT INTO account_email_links(account_id,token_hash,purpose,expires_at)
     VALUES($1,$2,$3,now()+$4::interval)
     ON CONFLICT(account_id) DO UPDATE SET token_hash=excluded.token_hash,
       purpose=excluded.purpose, issued_at=now(), expires_at=excluded.expires_at
     WHERE account_email_links.issued_at < now()-interval '1 minute'`,
    [
      account.account_id,
      digest(token),
      purpose,
      purpose === "verify" ? "24 hours" : "30 minutes",
    ],
  );
  if (!result.rowCount) return;
  const url = new URL("/", process.env.APP_ORIGIN || "http://localhost:3000");
  url.hash = new URLSearchParams({ action: purpose, token }).toString();
  const subject =
    purpose === "verify"
      ? "Confirm your hotel account"
      : "Change your hotel account password";
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  try {
    if (!process.env.SMTP_HOST || !process.env.MAIL_FROM)
      throw new Error("Missing mail settings");
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: smtpPort,
      secure: smtpPort === 465,
      requireTLS: process.env.SMTP_REQUIRE_TLS !== "false" && smtpPort !== 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM,
      to: email,
      subject,
      text:
        subject +
        " and set your password using this link:\n\n" +
        url.href +
        "\n\nThis link expires in " +
        (purpose === "verify" ? "24 hours" : "30 minutes") +
        ". If you did not request it, you can ignore this message.",
    });
  } catch {
    throw new HttpError(
      503,
      "Email delivery is temporarily unavailable. Please try again later.",
    );
  }
}

export async function finishAccountLink(
  token: string,
  purpose: Purpose,
  password: string,
) {
  await transaction(async (db) => {
    const hash = digest(token);
    const account = (
      await db.query(
        `SELECT a.account_id FROM accounts a JOIN account_email_links l USING(account_id)
       WHERE l.token_hash=$1 AND l.purpose=$2 AND a.is_active AND a.email_pending=$3 FOR UPDATE OF a`,
        [hash, purpose, purpose === "verify"],
      )
    ).rows[0];
    if (
      !account ||
      !(
        await db.query(
          "DELETE FROM account_email_links WHERE account_id=$1 AND token_hash=$2 AND purpose=$3 AND expires_at>clock_timestamp()",
          [account.account_id, hash, purpose],
        )
      ).rowCount
    )
      throw new HttpError(
        400,
        "This link is invalid or expired. Please request a new email.",
      );
    await db.query(
      "UPDATE accounts SET password_hash=$1,email_pending=false WHERE account_id=$2",
      [hashPassword(password), account.account_id],
    );
    await db.query("DELETE FROM sessions WHERE account_id=$1", [
      account.account_id,
    ]);
  });
}
