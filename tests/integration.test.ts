import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { overlapsStayDates } from "../lib/stays";
import pg from "pg";
import type { RoomType } from "../components/hotel/types";
import { SMTPServer } from "smtp-server";
import { forecastRevenue } from "../lib/server/finance-forecast";
const base = process.env.TEST_BASE_URL!;
if (!base)
  throw new Error(
    "Run npm test to start the isolated test database and server",
  );
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const inbox = new Map<string, string>();
const smtp = new SMTPServer({
  disabledCommands: ["AUTH", "STARTTLS"],
  onData(stream, session, callback) {
    let raw = "";
    stream.on("data", (chunk) => {
      raw += chunk.toString();
    });
    stream.on("end", () => {
      inbox.set(session.envelope.rcptTo[0].address, raw);
      callback();
    });
  },
});
await new Promise<void>((resolve) =>
  smtp.listen(Number(process.env.SMTP_PORT), "127.0.0.1", resolve),
);

function mailToken(email: string, purpose: string) {
  const message = inbox.get(email.toLowerCase()) || "";
  const text = message.replace(/=\r?\n/g, "").replace(/=3D/gi, "=");
  const match = text.match(
    new RegExp(base + "/#action=" + purpose + "&token=([a-f0-9]{64})"),
  );
  assert.ok(match, "Expected a confirmation link in the delivered email");
  return match[1];
}

class Browser {
  cookie = "";
  async call(path: string, method = "GET", body?: unknown, key?: string) {
    const response = await fetch(`${base}/api/${path}`, {
      method,
      headers: {
        origin: base,
        "content-type": "application/json",
        cookie: this.cookie,
        ...(key ? { "idempotency-key": key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const cookie = response.headers.get("set-cookie");
    if (cookie) this.cookie = cookie.split(";")[0];
    return { status: response.status, data: await response.json() };
  }
  async login(role: string) {
    const r = await this.call("login", "POST", {
      email: `${role}@hotel.local`,
      password: process.env.DEMO_PASSWORD,
    });
    assert.equal(r.status, 200);
  }
  async register(name: string) {
    const r = await this.call("register", "POST", {
      email: `${name.replaceAll(" ", "-")}@example.test`,
      password: "TestingHotel2026!",
      fullName: name,
    });
    assert.equal(r.status, 201);
    const email = name.replaceAll(" ", "-") + "@example.test";
    const password = "TestingHotel2026!";
    assert.equal((await this.call("session")).data.user, null);
    assert.equal(
      (await this.call("login", "POST", { email, password })).status,
      401,
    );
    const token = mailToken(email, "verify");
    assert.equal(
      (await this.call("reset", "POST", { token, password })).status,
      400,
    );
    assert.equal(
      (await this.call("verify", "POST", { token, password })).status,
      200,
    );
    assert.equal(
      (await this.call("verify", "POST", { token, password })).status,
      400,
    );
    assert.equal(
      (await this.call("login", "POST", { email, password })).status,
      200,
    );
  }
}
const guest = new Browser(),
  manager = new Browser(),
  reception = new Browser(),
  housekeeping = new Browser(),
  steward = new Browser(),
  other = new Browser();
let today = "",
  bookingId = "",
  staffBookingId = "",
  guestId = "";
const date = (offset: number) => {
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const stay = (offset = 10, typeCode = "STD") => ({
  checkIn: date(offset),
  checkOut: date(offset + 2),
  typeCode,
  guests: 2,
  specialRequest: "Quiet room",
});
await test("database setup, login and server-local date", async () => {
  for (const [browser, role] of [
    [guest, "guest"],
    [manager, "manager"],
    [reception, "reception"],
    [housekeeping, "housekeeping"],
    [steward, "steward"],
  ] as const)
    await browser.login(role);
  await other.register("Other Guest");
  const r = await guest.call("session");
  today = r.data.today;
  guestId = r.data.user.guest_id;
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(
    (await pool.query("SELECT count(*) FROM rooms")).rows[0].count,
    "6",
  );
});
await test("financial dashboard is restricted to managers and admins", async () => {
  const dashboard = await manager.call("finance");
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.data.summary.total_rooms, 6);
  assert.equal(dashboard.data.summary.active_bookings, 0);
  assert.equal(dashboard.data.roomTypes.length, 3);
  assert.equal(dashboard.data.monthly.length, 12);
  assert.equal(dashboard.data.payments.length, 0);
  assert.equal(dashboard.data.analytics.metrics.booking_count, 0);
  assert.equal(dashboard.data.analytics.metrics.cancelled_count, 0);
  assert.equal(dashboard.data.analytics.metrics.collected_revenue, "0.00");
  assert.equal(dashboard.data.analytics.metrics.pending_payments, "0.00");
  assert.equal(dashboard.data.analytics.revenueSeries.length, 30);
  assert.equal(dashboard.data.analytics.granularity, "day");
  assert.equal(dashboard.data.analytics.forecast.available, false);
  const weekly = await manager.call(`finance?from=${date(-90)}&to=${today}`);
  assert.equal(weekly.data.analytics.granularity, "week");
  assert.ok(weekly.data.analytics.revenueSeries.length >= 13);
  assert.equal(
    (await manager.call(`finance?from=${date(1)}&to=${today}`)).status,
    400,
  );
  assert.equal(
    (await manager.call(`finance?from=2027-02-30&to=${today}`)).status,
    400,
  );
  assert.equal((await guest.call("finance")).status, 403);
  assert.equal((await reception.call("finance")).status, 403);
});
await test("revenue forecast requires history and averages the last four periods", () => {
  const sparse = forecastRevenue(
    [
      { bucket: "2026-03-01", paid_amount: "100.00", paid_transactions: 1 },
      { bucket: "2026-03-02", paid_amount: "200.00", paid_transactions: 1 },
      { bucket: "2026-03-03", paid_amount: "0.00", paid_transactions: 0 },
    ],
    "day",
  );
  assert.equal(sparse.available, false);
  assert.equal(sparse.bucket, "2026-03-04");
  const forecast = forecastRevenue(
    [
      { bucket: "2026-03-01", paid_amount: "100.00", paid_transactions: 1 },
      { bucket: "2026-03-02", paid_amount: "200.00", paid_transactions: 1 },
      { bucket: "2026-03-03", paid_amount: "300.00", paid_transactions: 1 },
      { bucket: "2026-03-04", paid_amount: "0.00", paid_transactions: 0 },
    ],
    "day",
  );
  assert.deepEqual(forecast, {
    available: true,
    amount: "150.00",
    bucket: "2026-03-05",
    historyPeriods: 3,
    samplePeriods: 4,
  });
  assert.equal(
    forecastRevenue(
      [
        { bucket: "2026-03-02", paid_amount: "120.00", paid_transactions: 1 },
        { bucket: "2026-03-09", paid_amount: "180.00", paid_transactions: 1 },
        { bucket: "2026-03-16", paid_amount: "240.00", paid_transactions: 1 },
      ],
      "week",
    ).bucket,
    "2026-03-23",
  );
});
await test("public search rejects past and invalid dates", async () => {
  const b = new Browser();
  assert.equal(
    (
      await b.call(
        `availability?checkIn=${date(10)}&checkOut=${date(12)}&guests=2`,
      )
    ).data.types.length,
    3,
  );
  for (const [start, end] of [
    [date(-1), date(2)],
    ["2027-02-30", "2027-03-05"],
    [date(2), date(2)],
  ])
    assert.equal(
      (await b.call(`availability?checkIn=${start}&checkOut=${end}&guests=2`))
        .status,
      400,
    );
});
await test("booking, idempotent replay and exact-duplicate detection", async () => {
  const key = randomUUID();
  const r = await guest.call("bookings", "POST", stay(), key);
  assert.equal(r.status, 201);
  assert.equal(r.data.booking.status, "pending");
  assert.equal(r.data.booking.room_id, null);
  bookingId = r.data.booking.booking_id;
  const retry = await guest.call("bookings", "POST", stay(), key);
  assert.equal(retry.data.booking.booking_id, bookingId);
  assert.equal(retry.data.existing, true);
  assert.equal(retry.data.booking.room_id, null);
  assert.equal(
    (await guest.call("bookings", "POST", stay(11), key)).status,
    409,
  );
  const duplicate = await guest.call("bookings", "POST", stay(), randomUUID());
  assert.equal(duplicate.data.booking.booking_id, bookingId);
  assert.equal(
    (await pool.query("SELECT count(*) FROM bookings")).rows[0].count,
    "1",
  );
});
await test("guest ownership and all server-side role boundaries", async () => {
  assert.equal((await other.call("bookings")).data.bookings.length, 0);
  for (const path of ["guests", "inventory", "quality"])
    assert.equal((await guest.call(path)).status, 403);
  assert.equal(
    (
      await guest.call(`bookings/${bookingId}`, "PATCH", {
        status: "cancelled",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await reception.call("rooms", "POST", {
        roomNumber: "777",
        typeCode: "STD",
      })
    ).status,
    403,
  );
  assert.equal(
    (await housekeeping.call("bookings", "POST", stay(20), randomUUID()))
      .status,
    403,
  );
  const anonymous = new Browser();
  assert.equal((await anonymous.call("bookings")).status, 401);
});
await test("the public catalog lists active rooms and a guest can read the type of their own booked room", async () => {
  const publicCatalog = await new Browser().call("room-catalog");
  assert.equal(publicCatalog.status, 200);
  assert.deepEqual(publicCatalog.data.types.map((r: RoomType) => r.type_code), ["STD", "DLX", "STE"]);
  assert.ok(publicCatalog.data.types.every((r: RoomType) => r.is_active && !Object.hasOwn(r, "room_numbers")));
  const owner = await guest.call("room-catalog?bookingId=" + bookingId);
  assert.equal(owner.status, 200);
  assert.equal(owner.data.types.length, 1);
  const code = owner.data.types[0].type_code;
  assert.equal((await other.call("room-catalog?bookingId=" + bookingId)).status, 404);
  assert.equal((await new Browser().call("room-catalog?bookingId=" + bookingId)).status, 401);
  await pool.query("UPDATE room_types SET is_active=false WHERE type_code=$1", [code]);
  try {
    assert.ok(!(await guest.call("room-catalog")).data.types.some((r: RoomType) => r.type_code === code));
    const archived = await guest.call("room-catalog?bookingId=" + bookingId);
    assert.equal(archived.status, 200);
    assert.equal(archived.data.types[0].type_code, code);
    assert.equal(archived.data.types[0].is_active, false);
  } finally {
    await pool.query("UPDATE room_types SET is_active=true WHERE type_code=$1", [code]);
  }
});
await test("stay date filters include the last occupied night and exclude checkout", () => {
  const booking = { check_in: "2026-11-10", check_out: "2026-11-14" };
  assert.equal(overlapsStayDates(booking, { from: "2026-11-12", to: "2026-11-13" }), true);
  assert.equal(overlapsStayDates(booking, { from: "2026-11-14", to: "2026-11-15" }), false);
  assert.equal(overlapsStayDates(booking, { from: "", to: "2026-11-10" }), true);
  assert.equal(overlapsStayDates(booking, { from: "2026-11-13", to: "" }), true);
  assert.equal(overlapsStayDates(booking, { from: "2026-11-13", to: "2026-11-11" }), false);
});
await test("housekeeping response excludes guest and financial information", async () => {
  const created = await reception.call(
    "bookings",
    "POST",
    {
      ...stay(8),
      fullName: "Reception Test Guest",
      email: "reception-guest@example.test",
    },
    randomUUID(),
  );
  assert.equal(created.status, 201);
  assert.equal(created.data.booking.status, "confirmed");
  staffBookingId = created.data.booking.booking_id;
  const rows = (await housekeeping.call("bookings")).data.bookings;
  assert.equal(rows.length, 1);
  for (const key of ["email", "full_name", "guest_id", "booked_rate", "total"])
    assert.equal(key in rows[0], false);
  assert.equal(rows[0].special_request, "Quiet room");
});
await test("booked price is preserved when the base rate changes", async () => {
  assert.equal(
    (
      await manager.call("room-types/STD", "PATCH", {
        baseRate: 30000,
        isActive: true,
      })
    ).status,
    200,
  );
  assert.equal(
    Number((await guest.call("bookings")).data.bookings[0].booked_rate),
    25000,
  );
});
await test("payment is owned, priced from the booking and safe to retry", async () => {
  const payload = { bookingId, method: "kaspi_qr", amount: 1 };
  assert.equal((await other.call("payments", "POST", payload)).status, 403);
  const created = await Promise.all([
    guest.call("payments", "POST", payload),
    guest.call("payments", "POST", payload),
  ]);
  assert.deepEqual(created.map(({ status }) => status).sort(), [200, 201]);
  const payment = created[0].data.payment;
  assert.equal(payment.payment_id, created[1].data.payment.payment_id);
  assert.equal(Number(payment.amount), 50000);
  assert.equal(payment.status, "pending");
  const retry = await guest.call("payments", "POST", {
    bookingId,
    method: "card",
  });
  assert.equal(retry.data.payment.payment_id, payment.payment_id);
  assert.equal(retry.data.payment.method, "kaspi_qr");
  assert.equal(
    (await other.call(`payments/${payment.payment_id}`)).status,
    404,
  );
  assert.deepEqual(
    (await other.call(`payments?bookingId=${bookingId}`)).data.payments,
    [],
  );
  assert.equal(
    (await guest.call(`payments?bookingId=${bookingId}`)).data.payments.length,
    1,
  );
  assert.equal(
    (await guest.call("bookings")).data.bookings[0].status,
    "pending",
  );
  const dashboard = await manager.call("finance");
  assert.ok(
    dashboard.data.payments.some(
      (row: { booking_id: string; status: string }) =>
        row.booking_id === bookingId && row.status === "pending",
    ),
  );
  const period = await manager.call(`finance?from=${today}&to=${today}`);
  assert.equal(period.data.analytics.metrics.booking_count, 2);
  assert.equal(period.data.analytics.metrics.cancelled_count, 0);
  assert.equal(period.data.analytics.metrics.collected_revenue, "0.00");
  assert.equal(period.data.analytics.metrics.pending_payments, "50000.00");
  assert.equal(
    period.data.analytics.bookingStatuses.find(
      (row: { status: string }) => row.status === "pending",
    ).booking_count,
    1,
  );
  assert.equal(
    period.data.analytics.revenueSeries[0].paid_amount,
    "0.00",
  );
  const outsidePeriod = await manager.call(
    `finance?from=${date(1)}&to=${date(1)}`,
  );
  assert.equal(outsidePeriod.data.analytics.metrics.booking_count, 0);
  assert.equal(outsidePeriod.data.analytics.metrics.pending_payments, "0.00");
  const currentMonth = dashboard.data.monthly.find(
    (row: { month: string }) => row.month === today.slice(0, 7),
  );
  assert.ok(currentMonth);
  assert.ok(currentMonth.booking_count > 0);
  assert.ok(Number(currentMonth.pending_amount) > 0);
});
await test("finance totals and forecast use filtered test-database payments", async () => {
  const ids = Array.from(
    { length: 3 },
    () => `F${randomUUID().replaceAll("-", "").slice(0, 11)}`,
  );
  const roomNumbers = ["102", "103", "202"];
  const amounts = [10000, 20000, 30000];
  try {
    for (let index = 0; index < ids.length; index++) {
      const room = (
        await pool.query("SELECT room_id FROM rooms WHERE room_number=$1", [
          roomNumbers[index],
        ])
      ).rows[0];
      assert.ok(room);
      await pool.query(
        `INSERT INTO bookings(
          booking_id,guest_id,room_id,check_in,check_out,status,booked_rate
        ) VALUES($1,$2,$3,$4::date,$5::date,'confirmed',25000)`,
        [ids[index], guestId, room.room_id, date(100 + index), date(101 + index)],
      );
      await pool.query(
        `INSERT INTO payments(booking_id,amount,method,status,created_at)
        VALUES($1,$2,'card','paid',
          ($3::date::timestamp + interval '12 hours') AT TIME ZONE $4)`,
        [
          ids[index],
          amounts[index],
          date(index - 3),
          process.env.HOTEL_TIMEZONE,
        ],
      );
    }

    const result = await manager.call(
      `finance?from=${date(-3)}&to=${today}`,
    );
    const analytics = result.data.analytics;
    assert.equal(analytics.metrics.collected_revenue, "60000.00");
    assert.equal(analytics.metrics.pending_payments, "50000.00");
    assert.equal(
      analytics.revenueSeries.reduce(
        (sum: number, row: { paid_amount: string }) =>
          sum + Number(row.paid_amount),
        0,
      ),
      60000,
    );
    assert.equal(
      analytics.revenueByRoomType.find(
        (row: { type_code: string }) => row.type_code === "STD",
      ).paid_amount,
      "30000.00",
    );
    assert.equal(analytics.forecast.available, true);
    assert.equal(analytics.forecast.amount, "15000.00");
    assert.equal(analytics.forecast.bucket, date(1));
  } finally {
    await pool.query("DELETE FROM payments WHERE booking_id=ANY($1::varchar[])", [
      ids,
    ]);
    await pool.query("DELETE FROM bookings WHERE booking_id=ANY($1::varchar[])", [
      ids,
    ]);
  }
});
await test("simultaneous bookings cannot occupy the same Suite", async () => {
  const people = await Promise.all(
    ["Race One", "Race Two", "Race Three"].map(async (name) => {
      const b = new Browser();
      await b.register(name.replaceAll(" ", "-"));
      return b;
    }),
  );
  const results = await Promise.all(
    people.map((b) =>
      b.call("bookings", "POST", stay(30, "STE"), randomUUID()),
    ),
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(results.filter((r) => r.status === 409).length, 2);
  const adjacent = await other.call(
    "bookings",
    "POST",
    stay(32, "STE"),
    randomUUID(),
  );
  assert.equal(adjacent.status, 201);
});
await test("failed booking rolls back new guest and booking", async () => {
  const before = (await pool.query("SELECT count(*) FROM guests")).rows[0]
    .count;
  const r = await reception.call(
    "bookings",
    "POST",
    {
      ...stay(30, "STE"),
      fullName: "No Room Guest",
      email: "no-room@example.test",
    },
    randomUUID(),
  );
  assert.equal(r.status, 409);
  assert.equal(
    (await pool.query("SELECT count(*) FROM guests")).rows[0].count,
    before,
  );
});
await test("database constraints reject overlap and orphan references", async () => {
  const row = (
    await pool.query("SELECT * FROM bookings WHERE booking_id=$1", [bookingId])
  ).rows[0];
  await assert.rejects(
    pool.query(
      "INSERT INTO bookings(booking_id,guest_id,room_id,check_in,check_out,booked_rate) VALUES('BK-BAD', $1,$2,$3,$4,1)",
      [row.guest_id, row.room_id, row.check_in, row.check_out],
    ),
    (error: unknown) => (error as { code: string }).code === "23P01",
  );
  await assert.rejects(
    pool.query(
      "INSERT INTO bookings(booking_id,guest_id,room_id,check_in,check_out,booked_rate) VALUES('BK-ORPHAN','MISSING',$1,$2,$3,1)",
      [row.room_id, date(90), date(92)],
    ),
    (error: unknown) => (error as { code: string }).code === "23503",
  );
  await assert.rejects(
    pool.query("DELETE FROM guests WHERE guest_id=$1", [guestId]),
    (error: unknown) =>
      ["23503", "23001"].includes((error as { code: string }).code),
  );
});
await test("maintenance cannot hide an actively booked room", async () => {
  const row = (
    await pool.query("SELECT room_id FROM bookings WHERE booking_id=$1", [
      bookingId,
    ])
  ).rows[0];
  assert.equal(
    (
      await manager.call(`rooms/${row.room_id}`, "PATCH", {
        operationalStatus: "maintenance",
      })
    ).status,
    409,
  );
});
await test("manager can edit, cancel and cancellation frees availability", async () => {
  const availability = async () =>
    (
      await guest.call(
        `availability?checkIn=${date(10)}&checkOut=${date(12)}&guests=2`,
      )
    ).data.types.find((t: { type_code: string }) => t.type_code === "STD")
      .available;
  assert.equal(await availability(), 2);
  assert.equal(
    (
      await manager.call(`bookings/${bookingId}`, "PATCH", {
        status: "confirmed",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await manager.call(`bookings/${bookingId}`, "PATCH", {
        status: "cancelled",
      })
    ).status,
    200,
  );
  assert.equal(await availability(), 3);
  assert.equal(
    (await guest.call("payments", "POST", { bookingId, method: "card" }))
      .status,
    409,
  );
  assert.equal(
    (
      await manager.call(`bookings/${staffBookingId}`, "PATCH", {
        status: "confirmed",
        checkIn: date(11),
        checkOut: date(13),
        specialRequest: "Updated",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await manager.call(`bookings/${staffBookingId}`, "PATCH", {
        status: "completed",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await manager.call(`bookings/${staffBookingId}`, "PATCH", {
        status: "cancelled",
      })
    ).status,
    200,
  );
  const available = (
    await guest.call(
      `availability?checkIn=${date(11)}&checkOut=${date(13)}&guests=2`,
    )
  ).data.types.find((t: { type_code: string }) => t.type_code === "STD");
  assert.equal(available.available, 3);
  assert.equal(
    (
      await manager.call(`bookings/${staffBookingId}`, "PATCH", {
        status: "confirmed",
      })
    ).status,
    409,
  );
  const finance = await manager.call(`finance?from=${today}&to=${today}`);
  assert.equal(finance.data.analytics.metrics.cancelled_count, 2);
  assert.equal(
    finance.data.analytics.bookingStatuses.find(
      (row: { status: string }) => row.status === "cancelled",
    ).booking_count,
    2,
  );
});
await test("a saved guest change enables one correction grant without changing its existing expiry", async () => {
  const admin = new Browser();
  await admin.login("admin");
  const endpoint = `guests/${guestId}`;
  const findGuest = async (viewer: Browser) =>
    (await viewer.call("guests")).data.guests.find(
      (entry: { guest_id: string }) => entry.guest_id === guestId,
    );
  const authorize = (viewer: Browser) =>
    viewer.call("correction-permissions", "POST", { guestId });
  const expiresAt = async () =>
    (await pool.query(
      "SELECT expires_at::text FROM correction_permissions WHERE guest_id=$1",
      [guestId],
    )).rows[0]?.expires_at;
  const original = await findGuest(manager);
  const changes = {
    fullName: "Anna Kim Updated",
    email: "anna.updated@example.test",
  };
  assert.equal(original.correction_authorizable, false);
  assert.equal((await authorize(manager)).status, 409);
  assert.equal(
    (await steward.call(endpoint, "PATCH", changes)).status,
    403,
  );
  assert.equal((await authorize(reception)).status, 403);
  assert.equal((await manager.call(endpoint, "PATCH", {
    fullName: original.full_name,
    email: original.email,
  })).data.changed, false);
  assert.equal((await manager.call(endpoint, "PATCH", { ...changes, fullName: " " })).status, 400);
  assert.equal((await findGuest(admin)).correction_authorizable, false);

  const saved = await manager.call(endpoint, "PATCH", { ...changes, fullName: "Anna Kim Reviewed" });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.changed, true);
  assert.equal((await findGuest(manager)).correction_authorizable, true);
  assert.equal(await expiresAt(), undefined);
  assert.equal((await authorize(manager)).status, 200);
  const granted = await expiresAt();
  assert.equal((await findGuest(manager)).correction_allowed, true);
  assert.equal((await findGuest(manager)).correction_authorizable, false);
  assert.equal((await authorize(manager)).status, 409);
  const { rows: [permission] } = await pool.query(
    `SELECT expires_at BETWEEN now()+interval '23 hours 59 minutes'
                          AND now()+interval '24 hours' AS valid_window
     FROM correction_permissions WHERE guest_id=$1`,
    [guestId],
  );
  assert.equal(permission.valid_window, true);
  assert.equal((await steward.call(endpoint, "PATCH", changes)).status, 200);
  assert.equal((await findGuest(manager)).correction_authorizable, false);
  assert.equal((await admin.call(endpoint, "PATCH", { ...changes, fullName: "Anna Kim Reviewed Again" })).data.changed, true);
  assert.equal(await expiresAt(), granted);
  assert.equal((await findGuest(admin)).correction_authorizable, true);
  assert.equal((await findGuest(admin)).correction_allowed, true);
  const grants = await Promise.all([authorize(admin), authorize(manager)]);
  assert.deepEqual(grants.map((grant) => grant.status).sort(), [200, 409]);
  assert.equal((await findGuest(manager)).correction_authorizable, false);
  await pool.query(
    "UPDATE correction_permissions SET expires_at=now()-interval '1 second' WHERE guest_id=$1",
    [guestId],
  );
  assert.equal(
    (await steward.call(endpoint, "PATCH", changes)).status,
    403,
  );
  const quality = (await steward.call("quality")).data;
  assert.ok(
    quality.audit.some(
      (event: { action: string }) => event.action === "guest.correct",
    ),
  );
});
await test("origin protection and logout invalidate the session", async () => {
  const attack = await fetch(`${base}/api/rooms`, {
    method: "POST",
    headers: {
      origin: "https://other.example",
      cookie: manager.cookie,
      "content-type": "application/json",
    },
    body: JSON.stringify({ roomNumber: "999", typeCode: "STD" }),
  });
  assert.equal(attack.status, 403);
  const oldCookie = other.cookie;
  assert.equal((await other.call("logout", "POST")).status, 200);
  other.cookie = oldCookie;
  assert.equal((await other.call("bookings")).status, 401);
});

await test("admin staff access, role changes and revoked sessions", async () => {
  const admin = new Browser();
  await admin.login("admin");
  for (const browser of [guest, manager, reception, housekeeping, steward]) {
    assert.equal((await browser.call("staff")).status, 403);
    assert.equal((await browser.call("staff", "POST", {})).status, 403);
  }
  const email = "new-staff@example.test";
  assert.equal(
    (
      await admin.call("staff", "POST", {
        email,
        password: "TestingStaff2026!",
        role: "admin",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await admin.call("staff", "POST", {
        email,
        password: "TestingStaff2026!",
        role: "reception",
      })
    ).status,
    200,
  );
  const employee = new Browser();
  assert.equal(
    (
      await employee.call("login", "POST", {
        email,
        password: "TestingStaff2026!",
      })
    ).status,
    200,
  );
  const accounts = (await admin.call("staff")).data.accounts;
  assert.ok(
    accounts.every(
      (a: Record<string, unknown>) => !Object.hasOwn(a, "password_hash"),
    ),
  );
  const id = accounts.find(
    (a: { email: string }) => a.email === email,
  ).account_id;
  assert.equal(
    (
      await admin.call(`staff/${id}`, "PATCH", {
        role: "housekeeping",
        isActive: true,
      })
    ).status,
    200,
  );
  assert.equal((await employee.call("guests")).status, 401);
  assert.equal(
    (
      await employee.call("login", "POST", {
        email,
        password: "TestingStaff2026!",
      })
    ).status,
    200,
  );
  assert.equal((await employee.call("guests")).status, 403);
  assert.equal(
    (
      await admin.call(`staff/${id}`, "PATCH", {
        role: "housekeeping",
        isActive: false,
      })
    ).status,
    200,
  );
  assert.equal((await employee.call("housekeeping")).status, 401);
  assert.equal(
    (
      await employee.call("login", "POST", {
        email,
        password: "TestingStaff2026!",
      })
    ).status,
    401,
  );
  assert.equal((await admin.call("inventory")).status, 200);
});
await test("reception stay lifecycle and housekeeping readiness", async () => {
  await manager.call("rooms", "POST", {
    roomNumber: "OPS",
    typeCode: "STD",
    floor: 2,
  });
  const room = (
    await pool.query("SELECT room_id FROM rooms WHERE room_number='OPS'")
  ).rows[0];
  await pool.query(
    "INSERT INTO bookings(booking_id,guest_id,room_id,check_in,check_out,booked_rate,status) VALUES('BK-OPS',$1,$2,$3,$4,25000,'confirmed')",
    [guestId, room.room_id, today, date(1)],
  );
  const endpoint = "bookings/BK-OPS";
  const stranger = new Browser();
  await stranger.register("Stay Stranger");
  const readStay = async (browser = guest) => {
    const response = await browser.call("bookings");
    assert.equal(response.status, 200);
    return response.data.bookings.find(
      (row: { booking_id: string }) => row.booking_id === "BK-OPS",
    );
  };
  const assertRoomHidden = async () => {
    const { room_id, room_number, floor } = await readStay();
    assert.deepEqual(
      { room_id, room_number, floor },
      { room_id: null, room_number: null, floor: null },
    );
  };
  await assertRoomHidden();
  assert.equal((await readStay(reception)).room_number, "OPS");
  assert.equal((await readStay(reception)).floor, 2);
  for (const browser of [guest, housekeeping, steward])
    assert.equal(
      (await browser.call(`${endpoint}/check-in`, "POST")).status,
      403,
    );
  assert.equal(
    (await reception.call(`${endpoint}/check-out`, "POST")).status,
    409,
  );
  assert.equal(
    (
      await reception.call(`housekeeping/${room.room_id}`, "PATCH", {
        status: "dirty",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await housekeeping.call(`housekeeping/${room.room_id}`, "PATCH", {
        status: "dirty",
      })
    ).status,
    200,
  );
  assert.equal(
    (await reception.call(`${endpoint}/check-in`, "POST")).status,
    409,
  );
  assert.equal(
    (
      await housekeeping.call(`housekeeping/${room.room_id}`, "PATCH", {
        status: "clean",
      })
    ).status,
    409,
  );
  for (const status of ["cleaning", "clean"])
    assert.equal(
      (
        await housekeeping.call(`housekeeping/${room.room_id}`, "PATCH", {
          status,
        })
      ).status,
      200,
    );
  assert.equal(
    (await reception.call(`${endpoint}/check-in`, "POST")).status,
    200,
  );
  assert.equal((await readStay()).room_number, "OPS");
  assert.equal((await readStay()).floor, 2);
  assert.equal(await readStay(stranger), undefined);
  assert.equal((await readStay(housekeeping)).floor, 2);

  // Exercise records that isolate each visibility condition.
  await pool.query(
    "UPDATE bookings SET cancellation_status='pending' WHERE booking_id='BK-OPS'",
  );
  assert.equal((await readStay()).cancellation_status, "pending");
  assert.equal((await readStay()).room_number, "OPS");
  await pool.query(
    "UPDATE bookings SET cancellation_status='approved' WHERE booking_id='BK-OPS'",
  );
  await assertRoomHidden();
  await pool.query(
    "UPDATE bookings SET cancellation_status=NULL,check_in=$1,check_out=$2 WHERE booking_id='BK-OPS'",
    [date(-1), today],
  );
  await assertRoomHidden();
  await pool.query(
    "UPDATE bookings SET check_in=$1,check_out=$2 WHERE booking_id='BK-OPS'",
    [today, date(1)],
  );

  assert.equal(
    (await manager.call(`rooms/${room.room_id}`, "PATCH", { floor: null }))
      .status,
    200,
  );
  assert.equal((await readStay()).room_number, "OPS");
  assert.equal((await readStay()).floor, null);
  assert.equal(
    (await manager.call(`rooms/${room.room_id}`, "PATCH", { floor: 2 })).status,
    200,
  );
  assert.equal(
    (await reception.call(`${endpoint}/check-in`, "POST")).status,
    409,
  );
  assert.equal(
    (await manager.call(endpoint, "PATCH", { status: "cancelled" })).status,
    409,
  );
  assert.equal(
    (
      await manager.call(`rooms/${room.room_id}`, "PATCH", {
        operationalStatus: "maintenance",
      })
    ).status,
    409,
  );
  const board = (await housekeeping.call("housekeeping")).data.rooms;
  assert.ok(
    board.find(
      (r: { room_id: number; occupied: boolean }) => r.room_id === room.room_id,
    ).occupied,
  );
  assert.ok(
    board.every((r: Record<string, unknown>) =>
      Object.keys(r).every((k) =>
        [
          "room_id",
          "room_number",
          "floor",
          "operational_status",
          "cleaning_status",
          "occupied",
          "active_booking_id",
        ].includes(k),
      ),
    ),
  );
  assert.equal(
    (await reception.call(`${endpoint}/check-out`, "POST")).status,
    200,
  );
  await assertRoomHidden();
  assert.equal((await readStay()).status, "completed");
  assert.equal((await readStay(reception)).room_number, "OPS");
  assert.equal((await readStay(reception)).floor, 2);
  assert.equal(
    (await reception.call(`${endpoint}/check-out`, "POST")).status,
    409,
  );
  assert.equal(
    (
      await pool.query("SELECT cleaning_status FROM rooms WHERE room_id=$1", [
        room.room_id,
      ])
    ).rows[0].cleaning_status,
    "dirty",
  );
  const booking = (
    await pool.query("SELECT * FROM bookings WHERE booking_id='BK-OPS'")
  ).rows[0];
  assert.equal(booking.status, "completed");
  assert.ok(booking.checked_in_at && booking.checked_out_at);
  assert.equal((await guest.call("housekeeping")).status, 403);
});
await test("staff room availability uses stored floors and booking availability rules", async () => {
  const query = `rooms/availability?checkIn=${date(180)}&checkOut=${date(182)}&typeCode=DLX&guests=2`;
  for (const browser of [guest, housekeeping, steward]) {
    assert.equal((await browser.call(query)).status, 403);
  }
  assert.equal((await reception.call(`${query}&floor=`)).status, 400);
  for (const [roomNumber, floor] of [
    ["WEST", 0],
    ["EAST", 3],
  ] as const) {
    assert.equal(
      (
        await manager.call("rooms", "POST", {
          roomNumber,
          typeCode: "DLX",
          floor,
        })
      ).status,
      201,
    );
  }
  const all = (await reception.call(query)).data;
  assert.deepEqual(all.floors, [
    { floor: 0, available: 1 },
    { floor: 3, available: 1 },
    { floor: null, available: 2 },
  ]);
  const ground = (await reception.call(`${query}&floor=0`)).data;
  assert.deepEqual(ground.floors, all.floors);
  assert.equal(ground.rooms.length, 1);
  assert.equal(ground.rooms[0].room_number, "WEST");
  assert.equal(
    (await reception.call(`${query}&floor=unknown`)).data.rooms.length,
    2,
  );
  assert.deepEqual(
    (await reception.call(query.replace("guests=2", "guests=4"))).data,
    { floors: [], rooms: [] },
  );

  await pool.query(
    "INSERT INTO bookings(booking_id,guest_id,room_id,check_in,check_out,booked_rate,status) VALUES('BK-FLOOR',$1,$2,$3,$4,25000,'pending')",
    [guestId, ground.rooms[0].room_id, date(180), date(182)],
  );
  assert.deepEqual((await reception.call(`${query}&floor=0`)).data.rooms, []);
  const adjacent = `rooms/availability?checkIn=${date(182)}&checkOut=${date(184)}&typeCode=DLX&guests=2&floor=0`;
  assert.equal((await reception.call(adjacent)).data.rooms.length, 1);
  const east = all.rooms.find(
    (room: { room_number: string }) => room.room_number === "EAST",
  );
  assert.equal(
    (
      await manager.call(`rooms/${east.room_id}`, "PATCH", {
        operationalStatus: "maintenance",
      })
    ).status,
    200,
  );
  assert.deepEqual((await reception.call(`${query}&floor=3`)).data.rooms, []);
});
await test("guest name parts round-trip without guessing legacy names", async () => {
  const owner = new Browser();
  await owner.register("Maria de la Cruz");
  const readProfile = async () => (await owner.call("profile")).data.profile;
  const original = await readProfile();
  assert.equal(original.full_name, "Maria de la Cruz");
  assert.equal(original.first_name, null);
  assert.equal(original.last_name, null);

  for (const invalid of [
    { firstName: "", lastName: "de la Cruz" },
    { firstName: "Maria Jose", lastName: " ".repeat(2) },
    { firstName: "a".repeat(50), lastName: "b".repeat(50) },
  ]) {
    assert.equal((await owner.call("profile", "PATCH", invalid)).status, 400);
  }
  assert.deepEqual(await readProfile(), original);

  assert.equal(
    (
      await owner.call("profile", "PATCH", {
        firstName: "  Maria Jose  ",
        lastName: " de la Cruz ",
        country: "Kazakhstan",
        phone: "+7 701 123 4567",
      })
    ).status,
    200,
  );
  const updated = await readProfile();
  assert.equal(updated.first_name, "Maria Jose");
  assert.equal(updated.last_name, "de la Cruz");
  assert.equal(updated.full_name, "Maria Jose de la Cruz");

  const created = await owner.call("bookings", "POST", stay(145), randomUUID());
  assert.equal(created.status, 201);
  const bookings = (await owner.call("bookings")).data.bookings;
  assert.equal(bookings[0].full_name, updated.full_name);

  const arrival = await reception.call("bookings", "POST", {
    ...stay(146),
    guestId: updated.guest_id,
  }, randomUUID());
  assert.equal(arrival.status, 201);
  const checkInPath = `bookings/${arrival.data.booking.booking_id}/check-in`;
  for (const browser of [owner, housekeeping, steward])
    assert.equal((await browser.call(checkInPath)).status, 403);
  const details = (await reception.call(checkInPath)).data.booking;
  for (const field of ["first_name", "last_name", "full_name", "email", "country", "phone"])
    assert.equal(details[field], updated[field]);
  assert.equal(details.check_in, date(146));
  assert.equal(details.check_out, date(148));
  assert.equal(details.type_name, "Standard");

  const correctGuest = (fullName: string) =>
    manager.call(`guests/${updated.guest_id}`, "PATCH", {
      fullName,
      email: updated.email,
    });
  assert.equal((await correctGuest(updated.full_name)).status, 200);
  assert.equal((await readProfile()).first_name, updated.first_name);
  assert.equal((await correctGuest("Maria J de la Cruz")).status, 200);
  const corrected = await readProfile();
  assert.equal(corrected.full_name, "Maria J de la Cruz");
  assert.equal(corrected.first_name, null);
  assert.equal(corrected.last_name, null);
  const legacy = (await reception.call(checkInPath)).data.booking;
  assert.equal(legacy.full_name, corrected.full_name);
  assert.equal(legacy.first_name, null);
  assert.equal(legacy.last_name, null);
});

await test("optional guest country and phone can be saved and cleared", async () => {
  const owner = new Browser();
  await owner.register("Legacy Contact Guest");
  const profile = async () => (await owner.call("profile")).data.profile;
  const patch = (details: unknown) => owner.call("profile", "PATCH", details);
  const original = await profile();
  assert.equal(original.country, null);
  assert.equal(original.phone, null);

  const phone = "+7 (701) 123-45-67";
  assert.equal(
    (await patch({ country: "  Kazakhstan  ", phone: ` ${phone} ` })).status,
    200,
  );
  const saved = await profile();
  assert.equal(saved.country, "Kazakhstan");
  assert.equal(saved.phone, phone);
  assert.equal(saved.full_name, original.full_name);
  assert.equal(saved.first_name, null);

  for (const invalid of [
    "+701",
    "+7 (701 123-45-67",
    "+7 701 CALL",
    "87011234567",
    "+1234567890123456",
  ]) {
    assert.equal(
      (await patch({ phone: invalid, country: "Other country" })).status,
      400,
    );
  }
  assert.deepEqual(await profile(), saved);

  assert.equal((await patch({ country: "France" })).status, 200);
  assert.equal((await profile()).phone, phone);
  const staffGuest = (await manager.call("guests")).data.guests.find(
    (entry: { guest_id: string }) => entry.guest_id === saved.guest_id,
  );
  assert.ok(staffGuest);
  assert.equal(Object.hasOwn(staffGuest, "country"), false);
  assert.equal(staffGuest.phone, phone);
  const stewardGuest = (await steward.call("guests")).data.guests.find(
    (entry: { guest_id: string }) => entry.guest_id === saved.guest_id,
  );
  assert.ok(stewardGuest);
  assert.equal(stewardGuest.email, saved.email);
  assert.equal(Object.hasOwn(stewardGuest, "phone"), false);

  assert.equal((await patch({ country: "", phone: "  " })).status, 200);
  const cleared = await profile();
  assert.equal(cleared.country, null);
  assert.equal(cleared.phone, null);

  assert.equal(
    (
      await patch({
        firstName: "Contact",
        lastName: "Guest",
        country: null,
        phone: "",
      })
    ).status,
    200,
  );
  const renamed = await profile();
  assert.equal(renamed.first_name, "Contact");
  assert.equal(renamed.last_name, "Guest");
  assert.equal(renamed.full_name, "Contact Guest");
  assert.equal(renamed.country, null);
  assert.equal(renamed.phone, null);
});

await test("profile and forgotten-password email links", async () => {
  const browser = new Browser();
  const email = "password-test@example.test";
  await browser.register("password-test");
  assert.equal(
    (await browser.call("profile", "PATCH", { fullName: "Updated Name" }))
      .status,
    200,
  );
  assert.equal(
    (await browser.call("profile")).data.profile.full_name,
    "Updated Name",
  );
  const anonymous = new Browser();
  assert.equal((await anonymous.call("profile/password", "POST")).status, 401);
  assert.equal(
    (
      await browser.call("profile/password", "POST", {
        email: "another@example.test",
      })
    ).status,
    200,
  );
  let token = mailToken(email, "reset");
  const password = "ChangedHotel2026!";
  assert.equal(
    (await anonymous.call("reset", "POST", { token, password })).status,
    200,
  );
  assert.equal((await browser.call("session")).data.user, null);
  assert.equal(
    (await anonymous.call("reset", "POST", { token, password })).status,
    400,
  );
  assert.equal(
    (
      await browser.call("login", "POST", {
        email,
        password: "TestingHotel2026!",
      })
    ).status,
    401,
  );
  assert.equal(
    (await browser.call("login", "POST", { email, password })).status,
    200,
  );
  const request = await anonymous.call("forgot-password", "POST", { email });
  assert.equal(request.status, 200);
  assert.deepEqual(
    await anonymous.call("forgot-password", "POST", {
      email: "unknown@example.test",
    }),
    request,
  );
  token = mailToken(email, "reset");
  await pool.query(
    "UPDATE account_email_links SET expires_at=now()-interval '1 second',issued_at=now()-interval '2 minutes' WHERE account_id=(SELECT account_id FROM accounts WHERE email=$1)",
    [email],
  );
  assert.equal(
    (await anonymous.call("reset", "POST", { token, password })).status,
    400,
  );
  await anonymous.call("forgot-password", "POST", { email });
  const newToken = mailToken(email, "reset");
  assert.notEqual(newToken, token);
  assert.equal(
    (
      await anonymous.call("reset", "POST", {
        token: newToken,
        password: "ForgotHotel2026!",
      })
    ).status,
    200,
  );
});
await test("reception reviews guest cancellation requests and only approval releases the room", async () => {
  const owner = new Browser();
  await owner.register("Cancellation Guest");
  const stranger = new Browser();
  await stranger.login("guest");
  const desk = new Browser();
  await desk.login("reception");
  const administrator = new Browser();
  await administrator.login("admin");
  for (const decision of ["approved", "rejected"] as const) {
    const dates = stay(decision === "approved" ? 150 : 160);
    const available = async () => {
      const response = await owner.call(
        `availability?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}&guests=2`,
      );
      return (
        response.data.types.find(
          (t: { type_code: string }) => t.type_code === dates.typeCode,
        )?.available ?? 0
      );
    };
    const before = await available();
    const created = await owner.call("bookings", "POST", dates, randomUUID());
    assert.equal(created.status, 201);
    const id = created.data.booking.booking_id;
    const endpoint = "cancellations/" + id;
    const submission =
      decision === "approved"
        ? { reason: "change_of_plans" }
        : { reason: "other", additionalDetails: "  Travel dates changed.  " };
    const expectedDetails = {
      cancellation_reason: submission.reason,
      cancellation_details: submission.additionalDetails?.trim() ?? null,
    };
    if (decision === "rejected")
      await pool.query(
        "UPDATE bookings SET status='confirmed' WHERE booking_id=$1",
        [id],
      );
    assert.equal((await owner.call("cancellations")).status, 403);
    assert.equal((await stranger.call(endpoint, "POST", submission)).status, 404);
    assert.equal(
      (await owner.call(endpoint, "PATCH", { decision })).status,
      403,
    );
    assert.equal(
      (await desk.call(endpoint, "PATCH", { decision: "approved" })).status,
      409,
    );
    for (const invalid of [
      {},
      { reason: "unknown" },
      { reason: "other" },
      { reason: "other", additionalDetails: "  \n " },
      { reason: "change_of_plans", additionalDetails: 42 },
      { reason: "change_of_plans", additionalDetails: "x".repeat(501) },
      { reason: "change_of_plans", additionalDetails: "text\0" },
    ]) {
      assert.equal((await owner.call(endpoint, "POST", invalid)).status, 400);
    }
    for (const result of await Promise.all([
      owner.call(endpoint, "POST", submission),
      owner.call(endpoint, "POST", submission),
    ])) {
      assert.equal(result.status, 200);
      assert.deepEqual(result.data, { ok: true, ...expectedDetails });
    }
    assert.deepEqual(
      (await owner.call(endpoint, "POST", { reason: "booked_by_mistake" })).data,
      { ok: true, ...expectedDetails },
    );
    const queue = () => desk.call("cancellations");
    const requestRows = (await queue()).data.requests.filter(
      (b: { booking_id: string }) => b.booking_id === id,
    );
    assert.equal(requestRows.length, 1);
    for (const record of [
      requestRows[0],
      ...(await Promise.all([owner, desk, manager, administrator].map(async (browser) =>
        (await browser.call("bookings")).data.bookings.find(
          (b: { booking_id: string }) => b.booking_id === id,
        ),
      ))),
    ]) {
      assert.equal(record.cancellation_reason, expectedDetails.cancellation_reason);
      assert.equal(record.cancellation_details, expectedDetails.cancellation_details);
    }
    assert.ok(!(await stranger.call("bookings")).data.bookings.some(
      (b: { booking_id: string }) => b.booking_id === id,
    ));
    for (const limited of [manager, administrator, housekeeping, steward]) {
      assert.equal((await limited.call("cancellations")).status, 403);
      assert.equal((await limited.call(endpoint, "PATCH", { decision })).status, 403);
    }
    if (decision === "rejected") {
      const row = (await housekeeping.call("bookings")).data.bookings.find(
        (b: { booking_id: string }) => b.booking_id === id,
      );
      assert.ok(row);
      assert.ok(!Object.hasOwn(row, "cancellation_reason"));
      assert.ok(!Object.hasOwn(row, "cancellation_details"));
    }
    const pending = (await owner.call("bookings")).data.bookings.find(
      (b: { booking_id: string }) => b.booking_id === id,
    );
    assert.equal(pending.cancellation_status, "pending");
    assert.equal(
      pending.status,
      decision === "approved" ? "pending" : "confirmed",
    );
    assert.equal(await available(), before - 1);
    assert.equal(
      (await desk.call(endpoint, "PATCH", { decision: "rejected" })).status,
      400,
    );
    if (decision === "rejected") {
      // Retain coverage for decisions stored before the Decline action was removed.
      await pool.query(
        "UPDATE bookings SET cancellation_status='rejected' WHERE booking_id=$1",
        [id],
      );
      assert.equal((await desk.call(endpoint, "PATCH", { decision: "approved" })).status, 409);
    } else {
      for (let attempt = 0; attempt < 2; attempt++)
        assert.equal((await desk.call(endpoint, "PATCH", { decision })).status, 200);
    }
    assert.ok(
      !(await queue()).data.requests.some(
        (b: { booking_id: string }) => b.booking_id === id,
      ),
    );
    const mine = (await owner.call("bookings")).data.bookings.find(
      (b: { booking_id: string }) => b.booking_id === id,
    );
    assert.equal(mine.cancellation_status, decision);
    assert.equal(mine.cancellation_reason, expectedDetails.cancellation_reason);
    assert.equal(mine.cancellation_details, expectedDetails.cancellation_details);
    assert.equal(mine.cancellation_payment, null);
    const historical = (await desk.call("cancellations?history=all")).data.requests.find(
      (b: { booking_id: string }) => b.booking_id === id,
    );
    assert.equal(historical.guest_id, mine.guest_id);
    assert.equal(historical.cancellation_status, decision);
    assert.equal(historical.cancellation_details, expectedDetails.cancellation_details);
    assert.equal(historical.phone, null);
    assert.equal((await owner.call("cancellations?history=all")).status, 403);
    assert.equal(mine.room_number, null);
    assert.equal(mine.floor, null);
    assert.equal(
      mine.status,
      decision === "approved" ? "cancelled" : "confirmed",
    );
    assert.equal(
      await available(),
      decision === "approved" ? before : before - 1,
    );
  }
});
await test("DEF-02: search lists the free room numbers for each room type", async () => {
  const visitor = new Browser();
  await visitor.register("Room Number Guest");
  const search = async () =>
    (
      await visitor.call(
        `availability?checkIn=${date(200)}&checkOut=${date(202)}&guests=1`,
      )
    ).data.types as RoomType[];
  const ready = (
    await pool.query(
      "SELECT room_number, type_code FROM rooms WHERE operational_status='ready'",
    )
  ).rows as { room_number: string; type_code: string }[];
  const before = await search();
  assert.ok(before.length > 0);
  for (const type of before) {
    assert.equal(type.room_numbers?.length, type.available, type.type_code);
    assert.deepEqual(
      type.room_numbers,
      ready
        .filter((room) => room.type_code === type.type_code)
        .map((room) => room.room_number)
        .sort(),
      type.type_code,
    );
  }
  const created = await visitor.call(
    "bookings",
    "POST",
    { ...stay(200), guests: 1 },
    randomUUID(),
  );
  assert.equal(created.status, 201);
  const booked = (
    await pool.query(
      "SELECT r.room_number FROM bookings b JOIN rooms r USING(room_id) WHERE b.booking_id=$1",
      [created.data.booking.booking_id],
    )
  ).rows[0].room_number;
  const standard = (await search()).find((t) => t.type_code === "STD");
  assert.ok(!standard?.room_numbers?.includes(booked), `room ${booked} still listed`);
  assert.equal(standard?.room_numbers?.length, standard?.available);
});
await test("DEF-04: the guest count chosen at booking is saved and returned", async () => {
  const visitor = new Browser();
  await visitor.register("Guest Count Guest");
  const created = await visitor.call(
    "bookings",
    "POST",
    { ...stay(210, "DLX"), guests: 3 },
    randomUUID(),
  );
  assert.equal(created.status, 201);
  assert.equal(created.data.booking.guests, 3);
  const listed = (await visitor.call("bookings")).data.bookings.find(
    (b: { booking_id: string }) => b.booking_id === created.data.booking.booking_id,
  );
  assert.equal(listed.guests, 3);
  await assert.rejects(
    pool.query("UPDATE bookings SET guests=5 WHERE booking_id=$1", [
      created.data.booking.booking_id,
    ]),
  );
});
await test("DEF-05: a nightly rate of 0 KZT is rejected", async () => {
  const manager = new Browser();
  await manager.login("manager");
  const current = (
    await pool.query("SELECT base_rate FROM room_types WHERE type_code='DLX'")
  ).rows[0].base_rate;
  for (const baseRate of [0, -1])
    assert.equal(
      (
        await manager.call("room-types/DLX", "PATCH", {
          baseRate,
          isActive: true,
        })
      ).status,
      400,
      `baseRate=${baseRate}`,
    );
  assert.equal(
    (await pool.query("SELECT base_rate FROM room_types WHERE type_code='DLX'"))
      .rows[0].base_rate,
    current,
  );
  assert.equal(
    (
      await manager.call("room-types/DLX", "PATCH", {
        baseRate: 0.01,
        isActive: true,
      })
    ).status,
    200,
  );
  await manager.call("room-types/DLX", "PATCH", {
    baseRate: Number(current),
    isActive: true,
  });

});

await test("guest bookings are newest first and demo confirmation is atomic and idempotent", async () => {
  const future = await guest.call("bookings", "POST", stay(180), randomUUID());
  const arriving = await guest.call("bookings", "POST", stay(0), randomUUID());
  assert.equal(future.status, 201);
  assert.equal(arriving.status, 201);
  const id = arriving.data.booking.booking_id;
  const readFirst = async () => (await guest.call("bookings")).data.bookings[0];
  assert.equal((await readFirst()).booking_id, id);
  assert.equal((await readFirst()).status, "pending");

  const card = await guest.call("payments", "POST", {
    bookingId: id,
    method: "card",
  });
  assert.equal(card.status, 201);
  const paymentId = card.data.payment.payment_id;
  const list = await guest.call("payments?bookingId=" + id);
  assert.equal(list.data.demoConfirmation, true);
  for (const method of ["kaspi_qr", "card", "kaspi_qr"]) {
    const switched = await guest.call("payments", "POST", {
      bookingId: id,
      method,
      changeMethod: true,
    });
    assert.equal(switched.status, 200);
    assert.equal(switched.data.payment.payment_id, paymentId);
    assert.equal(switched.data.payment.method, method);
    assert.equal(switched.data.payment.amount, card.data.payment.amount);
  }
  assert.equal((await readFirst()).status, "pending");
  const endpoint = `payments/${paymentId}/demo-confirm`;
  const confirmation = { method: "kaspi_qr", amount: 1 };
  const stranger = new Browser();
  await stranger.register("Payment Stranger");
  assert.equal(
    (await stranger.call(endpoint, "POST", confirmation)).status,
    404,
  );
  assert.equal(
    (await reception.call(endpoint, "POST", confirmation)).status,
    403,
  );
  assert.equal(
    (await guest.call(endpoint, "POST", { method: "card" })).status,
    409,
  );

  await pool.query("UPDATE payments SET amount=1 WHERE payment_id=$1", [
    paymentId,
  ]);
  assert.equal((await guest.call(endpoint, "POST", confirmation)).status, 409);
  assert.equal((await readFirst()).status, "pending");
  assert.equal(
    (await guest.call("payments/" + paymentId)).data.payment.status,
    "pending",
  );
  await pool.query("UPDATE payments SET amount=$2 WHERE payment_id=$1", [
    paymentId,
    card.data.payment.amount,
  ]);

  const results = await Promise.all([
    guest.call(endpoint, "POST", confirmation),
    guest.call(endpoint, "POST", confirmation),
  ]);
  assert.deepEqual(
    results.map(({ status }) => status),
    [200, 200],
  );
  assert.equal((await readFirst()).status, "confirmed");
  assert.equal(
    (await guest.call("bookings")).data.bookings.filter(
      (booking: { booking_id: string }) => booking.booking_id === id,
    ).length,
    1,
  );
  const payments = (await guest.call("payments?bookingId=" + id)).data.payments;
  assert.equal(payments.length, 1);
  assert.equal(payments[0].status, "paid");
  assert.equal(payments[0].amount, card.data.payment.amount);
  const audits = await pool.query(
    "SELECT count(*)::int AS count FROM audit_log WHERE action='payment.demo_confirm' AND entity_id=$1",
    [paymentId],
  );
  assert.equal(audits.rows[0].count, 1);
  assert.equal(
    (await reception.call(`bookings/${id}/check-in`, "POST")).status,
    200,
  );
});
await test("card payments accept any 16 digits and save masked details to the profile", async () => {
  const payer = new Browser();
  await payer.register("Card Payer");
  const created = await payer.call("bookings", "POST", stay(300), randomUUID());
  assert.equal(created.status, 201);
  const bookingId = created.data.booking.booking_id;
  const pay = (card: unknown) =>
    payer.call("payments", "POST", { bookingId, method: "card", card });

  assert.equal((await pay({ holder: "Card Payer", number: "1234 5678", expiry: "12/30" })).status, 400);
  assert.equal((await pay({ holder: "Card Payer", number: "1234 5678 9012 345a", expiry: "12/30" })).status, 400);
  const started = await pay({
    holder: "Card Payer",
    number: "1234 5678 9012 3456",
    expiry: "12/30",
  });
  assert.equal(started.status, 201);
  assert.equal(started.data.payment.card_last4, "3456");
  assert.deepEqual((await payer.call("profile")).data.paymentCards, []);

  const stored = await pool.query(
    "SELECT row_to_json(p)::text AS row FROM payments p WHERE payment_id=$1",
    [started.data.payment.payment_id],
  );
  assert.ok(!stored.rows[0].row.includes("1234567890123456"));

  assert.equal(
    (
      await payer.call(
        `payments/${started.data.payment.payment_id}/demo-confirm`,
        "POST",
        { method: "card" },
      )
    ).status,
    200,
  );
  const cards = (await payer.call("profile")).data.paymentCards;
  assert.equal(cards.length, 1);
  assert.equal(cards[0].card_last4, "3456");
  assert.equal(cards[0].card_holder, "Card Payer");
  assert.equal(cards[0].card_expiry, "12/30");
  assert.deepEqual((await guest.call("profile")).data.paymentCards.filter(
    (card: { card_last4: string }) => card.card_last4 === "3456",
  ), []);
});
await test("profile keeps the last three cards by first use and saved cards can pay", async () => {
  const payer = new Browser();
  await payer.register("Saved Card Payer");
  let offset = 400;
  const payWith = async (details: object) => {
    offset += 10;
    const created = await payer.call("bookings", "POST", stay(offset), randomUUID());
    assert.equal(created.status, 201);
    const bookingId = created.data.booking.booking_id;
    const started = await payer.call("payments", "POST", {
      bookingId,
      method: "card",
      ...details,
    });
    assert.equal(started.status, 201, JSON.stringify(started.data));
    const confirmed = await payer.call(
      `payments/${started.data.payment.payment_id}/demo-confirm`,
      "POST",
      { method: "card" },
    );
    assert.equal(confirmed.status, 200);
    return { bookingId, payment: started.data.payment };
  };
  const newCard = (last4: string) => ({
    card: { holder: "Saved Card Payer", number: `111122223333${last4}`, expiry: "11/31" },
  });
  const listed = async () =>
    ((await payer.call("profile")).data.paymentCards as { card_last4: string }[])
      .map((card) => card.card_last4);

  for (const last4 of ["1111", "2222", "3333"]) await payWith(newCard(last4));
  assert.deepEqual(await listed(), ["3333", "2222", "1111"]);
  // Paying again with a card already in the list does not move it.
  await payWith(newCard("1111"));
  assert.deepEqual(await listed(), ["3333", "2222", "1111"]);
  await payWith(newCard("4444"));
  assert.deepEqual(await listed(), ["4444", "3333", "2222"]);

  // The payment dialog gets the same three cards and can pay with one of them.
  const pending = await payer.call("bookings", "POST", stay(offset + 10), randomUUID());
  const pendingId = pending.data.booking.booking_id;
  const details = await payer.call("payments?bookingId=" + pendingId);
  const saved = details.data.savedCards as { card_id: string; card_last4: string }[];
  assert.deepEqual(saved.map((card) => card.card_last4), ["4444", "3333", "2222"]);
  const choice = saved.find((card) => card.card_last4 === "2222")!;

  const stranger = new Browser();
  await stranger.register("Saved Card Stranger");
  const strangerBooking = await stranger.call("bookings", "POST", stay(offset + 20), randomUUID());
  assert.equal(
    (await stranger.call("payments", "POST", {
      bookingId: strangerBooking.data.booking.booking_id,
      method: "card",
      savedCardId: choice.card_id,
    })).status,
    404,
  );
  assert.equal(
    (await payer.call("payments", "POST", {
      bookingId: pendingId,
      method: "card",
      savedCardId: choice.card_id,
      ...newCard("5555"),
    })).status,
    400,
  );

  offset += 10;
  const started = await payer.call("payments", "POST", {
    bookingId: pendingId,
    method: "card",
    savedCardId: choice.card_id,
  });
  assert.equal(started.status, 201);
  assert.equal(started.data.payment.card_last4, "2222");
  assert.equal(started.data.payment.card_holder, "Saved Card Payer");
  assert.equal(started.data.payment.card_expiry, "11/31");
  assert.equal(
    (await payer.call(`payments/${started.data.payment.payment_id}/demo-confirm`, "POST", { method: "card" })).status,
    200,
  );
  assert.deepEqual(await listed(), ["4444", "3333", "2222"]);
});
await test("QR payment links are public, single use, replaced on reopen and expire", async () => {
  const payer = new Browser();
  await payer.register("QR Payer");
  const anonymous = new Browser();
  let offset = 500;
  const kaspiPayment = async () => {
    offset += 10;
    const created = await payer.call("bookings", "POST", stay(offset), randomUUID());
    assert.equal(created.status, 201);
    const bookingId = created.data.booking.booking_id;
    const payment = await payer.call("payments", "POST", { bookingId, method: "kaspi_qr" });
    assert.equal(payment.status, 201);
    return { bookingId, paymentId: payment.data.payment.payment_id as string };
  };
  const issue = async (paymentId: string) => {
    const link = await payer.call(`payments/${paymentId}/qr-link`, "POST");
    assert.equal(link.status, 201, JSON.stringify(link.data));
    return link.data as { token: string; url: string; expiresIn: number };
  };
  const view = (token: string) => anonymous.call(`qr-payments/${token}`);
  const confirm = (token: string) => anonymous.call(`qr-payments/${token}/confirm`, "POST");
  const bookingStatus = async (bookingId: string) =>
    (await pool.query("SELECT status FROM bookings WHERE booking_id=$1", [bookingId])).rows[0].status;

  const { bookingId, paymentId } = await kaspiPayment();
  const first = await issue(paymentId);
  assert.equal(first.url, `${base}/pay/${first.token}`);
  assert.equal(first.expiresIn, 600);
  const stored = await pool.query(
    "SELECT qr_token_hash FROM payments WHERE payment_id=$1",
    [paymentId],
  );
  assert.notEqual(stored.rows[0].qr_token_hash, first.token);

  // No sign-in is needed to view the page.
  const opened = await view(first.token);
  assert.equal(opened.status, 200);
  assert.equal(opened.data.payment.booking_id, bookingId);
  assert.ok(opened.data.payment.expires_in > 590 && opened.data.payment.expires_in <= 600);
  assert.equal((await view("not-a-real-token")).status, 404);

  // Reopening the QR generates a new page and the old link stops working.
  const second = await issue(paymentId);
  assert.notEqual(second.token, first.token);
  assert.equal((await view(first.token)).status, 404);
  assert.equal((await confirm(first.token)).status, 404);

  // Another guest cannot issue a link for this payment.
  const stranger = new Browser();
  await stranger.register("QR Stranger");
  assert.equal((await stranger.call(`payments/${paymentId}/qr-link`, "POST")).status, 404);

  // The button works once; afterwards the link is gone.
  const results = await Promise.all([confirm(second.token), confirm(second.token)]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 404]);
  assert.equal(await bookingStatus(bookingId), "confirmed");
  assert.equal((await payer.call(`payments/${paymentId}`)).data.payment.status, "paid");
  assert.equal((await view(second.token)).status, 404);
  assert.equal((await confirm(second.token)).status, 404);
  assert.equal((await payer.call(`payments/${paymentId}/qr-link`, "POST")).status, 409);
  const audits = await pool.query(
    "SELECT count(*)::int AS count FROM audit_log WHERE action='payment.qr_confirm' AND entity_id=$1",
    [paymentId],
  );
  assert.equal(audits.rows[0].count, 1);

  // Links expire after ten minutes.
  const late = await kaspiPayment();
  const expiring = await issue(late.paymentId);
  await pool.query(
    "UPDATE payments SET qr_expires_at = now() - interval '1 second' WHERE payment_id=$1",
    [late.paymentId],
  );
  assert.equal((await view(expiring.token)).status, 404);
  assert.equal((await confirm(expiring.token)).status, 404);
  assert.equal(await bookingStatus(late.bookingId), "pending");

  // Switching to card ends the link, and card payments cannot get one.
  const fresh = await issue(late.paymentId);
  const switched = await payer.call("payments", "POST", {
    bookingId: late.bookingId,
    method: "card",
    changeMethod: true,
  });
  assert.equal(switched.status, 200);
  assert.equal((await view(fresh.token)).status, 404);
  assert.equal((await payer.call(`payments/${late.paymentId}/qr-link`, "POST")).status, 409);
});
await test("pending cancellation blocks payment and preserves legacy declined behavior", async () => {
  for (const decision of ["rejected", "approved"] as const) {
    const created = await guest.call(
      "bookings",
      "POST",
      stay(decision === "rejected" ? 190 : 200),
      randomUUID(),
    );
    assert.equal(created.status, 201);
    const id = created.data.booking.booking_id;
    const start = (method: string) =>
      guest.call("payments", "POST", {
        bookingId: id,
        method,
        changeMethod: true,
      });
    const initial = await start("card");
    assert.equal(initial.status, 201);
    const paymentId = initial.data.payment.payment_id;
    const confirm = () =>
      guest.call(`payments/${paymentId}/demo-confirm`, "POST", {
        method: "card",
      });

    assert.equal(
      (await guest.call("cancellations/" + id, "POST", { reason: "change_of_plans" })).status,
      200,
    );
    const message = /temporarily unavailable.*cancellation request is pending/;
    for (const result of [await start("kaspi_qr"), await confirm()]) {
      assert.equal(result.status, 409);
      assert.match(result.data.error, message);
    }
    const details = () => guest.call("payments?bookingId=" + id);
    const pending = (await details()).data;
    assert.match(pending.paymentBlock, message);
    assert.equal(pending.payments.length, 1);
    assert.equal(pending.payments[0].status, "pending");
    assert.equal(pending.payments[0].method, "card");

    assert.equal(
      (await reception.call("cancellations/" + id, "PATCH", { decision: "rejected" })).status,
      400,
    );
    assert.equal((await confirm()).status, 409);
    if (decision === "rejected") {
      await pool.query(
        "UPDATE bookings SET cancellation_status='rejected' WHERE booking_id=$1",
        [id],
      );
      assert.equal((await details()).data.paymentBlock, null);
      assert.equal((await start("card")).data.payment.payment_id, paymentId);
      assert.equal((await confirm()).status, 200);
      assert.equal((await details()).data.payments[0].status, "paid");
    } else {
      assert.equal(
        (await reception.call("cancellations/" + id, "PATCH", { decision })).status,
        200,
      );
      assert.match((await details()).data.paymentBlock, /booking was cancelled/);
      assert.equal((await start("card")).status, 409);
      assert.equal((await confirm()).status, 409);
      assert.equal((await details()).data.payments[0].status, "pending");
    }
  }
});
await test("reception rechecks the chosen floor and room under concurrent check-in", async () => {
  const { rows } = await pool.query<{ room_id: number; room_number: string }>(
    `INSERT INTO rooms(room_number,type_code,floor,operational_status) VALUES
      ('IN-A','STD',NULL,'ready'), ('IN-B','STD',1,'ready'),
      ('IN-TARGET','STD',0,'ready'), ('IN-OTHER','DLX',0,'ready'),
      ('IN-REPAIR','STD',0,'maintenance'), ('IN-LATE','STD',0,'ready'),
      ('IN-HELD','STD',0,'ready')
     RETURNING room_id,room_number`,
  );
  const ids = Object.fromEntries(
    rows.map((room) => [room.room_number, room.room_id]),
  );
  await pool.query(
    `INSERT INTO bookings(booking_id,guest_id,room_id,check_in,check_out,booked_rate,status,checked_in_at)
     VALUES ('BK-IN-A',$1,$2,$6,$7,25000,'confirmed',NULL),
            ('BK-IN-B',$1,$3,$6,$7,25000,'confirmed',NULL),
            ('BK-LATE',$1,$4,$8,$6,25000,'confirmed',now()),
            ('BK-HELD',$1,$5,$6,$7,25000,'pending',NULL)`,
    [
      guestId,
      ids["IN-A"],
      ids["IN-B"],
      ids["IN-LATE"],
      ids["IN-HELD"],
      today,
      date(1),
      date(-1),
    ],
  );

  const pathA = "bookings/BK-IN-A/check-in";
  const pathB = "bookings/BK-IN-B/check-in";
  const options = async () =>
    (await reception.call(pathA)).data.rooms as {
      room_number: string;
      floor: number | null;
    }[];
  const offered = (await options()).filter((r) =>
    r.room_number.startsWith("IN-"),
  );
  assert.deepEqual(
    offered.map((r) => [r.room_number, r.floor]),
    [
      ["IN-TARGET", 0],
      ["IN-A", null],
    ],
  );
  const target = { roomId: ids["IN-TARGET"], floor: 0 };
  for (const room of ["IN-OTHER", "IN-REPAIR", "IN-LATE", "IN-HELD", "IN-B"]) {
    assert.equal(
      (
        await reception.call(pathA, "POST", {
          roomId: ids[room],
          floor: room === "IN-B" ? 1 : 0,
        })
      ).status,
      409,
    );
  }
  assert.equal(
    (await reception.call(pathA, "POST", { ...target, floor: null })).status,
    409,
  );
  await housekeeping.call(`housekeeping/${target.roomId}`, "PATCH", {
    status: "dirty",
  });
  assert.equal((await reception.call(pathA, "POST", target)).status, 409);
  assert.ok(!(await options()).some((r) => r.room_number === "IN-TARGET"));
  for (const status of ["cleaning", "clean"])
    assert.equal(
      (
        await housekeeping.call(`housekeeping/${target.roomId}`, "PATCH", {
          status,
        })
      ).status,
      200,
    );

  const results = await Promise.all(
    [pathA, pathB].map((path) => reception.call(path, "POST", target)),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const { rows: stays } = await pool.query(
    "SELECT room_id,checked_in_at FROM bookings WHERE booking_id IN ('BK-IN-A','BK-IN-B') ORDER BY booking_id",
  );
  const winner = results.findIndex((r) => r.status === 200);
  assert.equal(stays[winner].room_id, target.roomId);
  assert.ok(stays[winner].checked_in_at);
  assert.equal(stays[1 - winner].room_id, ids[winner === 0 ? "IN-B" : "IN-A"]);
  assert.equal(stays[1 - winner].checked_in_at, null);
});
await test("the guest sees the Deluxe room assigned at reception throughout the current stay", async () => {
  const {
    rows: [target],
  } = await pool.query(
    "INSERT INTO rooms(room_number,type_code,floor) VALUES('402-D','DLX',4) RETURNING room_id",
  );
  const created = await reception.call(
    "bookings",
    "POST",
    {
      ...stay(0, "DLX"),
      checkOut: date(3),
      guestId,
    },
    randomUUID(),
  );
  assert.equal(created.status, 201);
  const booking = created.data.booking;
  assert.equal(booking.status, "confirmed");
  assert.notEqual(booking.room_id, target.room_id);
  const readGuestStay = async () =>
    (await guest.call("bookings")).data.bookings.find(
      (row: { booking_id: string }) => row.booking_id === booking.booking_id,
    );
  assert.equal((await readGuestStay()).room_number, null);
  const endpoint = `bookings/${booking.booking_id}`;
  assert.equal(
    (
      await reception.call(`${endpoint}/check-in`, "POST", {
        roomId: target.room_id,
        floor: 4,
      })
    ).status,
    200,
  );
  const current = await readGuestStay();
  assert.ok(current.checked_in_at);
  assert.equal(current.type_name, "Deluxe");
  assert.equal(current.room_id, target.room_id);
  assert.equal(current.room_number, "402-D");
  assert.equal(current.floor, 4);
  const board = (await housekeeping.call("housekeeping")).data.rooms;
  const task = board.find((room: { room_id: number }) => room.room_id === current.room_id);
  assert.equal(task.room_number, current.room_number);
  assert.equal(task.floor, current.floor);
  assert.equal(task.occupied, true);
  assert.equal(task.active_booking_id, booking.booking_id);
  const vacant = board.find((room: { room_id: number }) => room.room_id === booking.room_id);
  assert.equal(vacant.occupied, false);
  assert.equal(vacant.active_booking_id, null);
  assert.equal(
    (await reception.call(`${endpoint}/check-out`, "POST")).status,
    200,
  );
  assert.equal((await readGuestStay()).room_number, null);
  const saved = (
    await pool.query(
      "SELECT room_id,checked_in_at FROM bookings WHERE booking_id=$1",
      [booking.booking_id],
    )
  ).rows[0];
  assert.equal(saved.room_id, target.room_id);
  assert.equal(saved.checked_in_at.toISOString(), current.checked_in_at);
});
await test("cancellation refunds use the paid amount and persist demo outcomes once", async () => {
  const owner = new Browser();
  const administrator = new Browser();
  await owner.register("Refund Guest");
  await administrator.login("admin");
  await owner.call("profile", "PATCH", { phone: "+7 700 123 45 67" });

  for (const method of ["card", "kaspi_qr"] as const) {
    const booking = await owner.call(
      "bookings", "POST", stay(method === "card" ? 215 : 225), randomUUID(),
    );
    assert.equal(booking.status, 201);
    const id = booking.data.booking.booking_id;
    const payment = await owner.call("payments", "POST", { bookingId: id, method });
    assert.equal(payment.status, 201);
    const { payment_id, amount } = payment.data.payment;
    assert.equal((await owner.call(`payments/${payment_id}/demo-confirm`, "POST", { method })).status, 200);
    const path = "cancellations/" + id;
    const refund = path + "/demo-refund";
    const report = async (browser: Browser) => {
      const result = await browser.call("bookings");
      assert.equal(result.status, 200);
      return result.data.bookings.find((b: { booking_id: string }) => b.booking_id === id);
    };

    assert.equal((await owner.call(path, "POST", { reason: "change_of_plans" })).status, 200);
    const queue = (await reception.call("cancellations")).data.requests.find(
      (b: { booking_id: string }) => b.booking_id === id,
    );
    assert.equal(queue.email, "refund-guest@example.test");
    assert.equal(queue.phone, "+7 700 123 45 67");
    assert.deepEqual(queue.cancellation_payment, { status: "paid", amount, method, refund_status: null });
    assert.equal((await reception.call(refund, "POST", { outcome: "complete" })).status, 409);
    assert.equal((await owner.call(refund, "POST", { outcome: "complete" })).status, 403);
    assert.equal((await housekeeping.call(refund, "POST", { outcome: "complete" })).status, 403);
    assert.equal((await report(owner)).phone, null);

    // Staff with booking management access may approve by cancelling in Bookings.
    const approve = () => reception.call(path, "PATCH", { decision: "approved" });
    if (method === "card") {
      for (const result of await Promise.all([approve(), approve()]))
        assert.equal(result.status, 200);
    } else {
      assert.equal((await manager.call(`bookings/${id}`, "PATCH", { status: "cancelled" })).status, 200);
    }
    for (const role of [owner, reception, manager, administrator]) {
      const saved = await report(role);
      assert.equal(saved.status, "cancelled");
      assert.equal(saved.cancellation_status, "approved");
      assert.deepEqual(saved.cancellation_payment, { status: "paid", amount, method, refund_status: "pending" });
    }
    assert.equal((await report(guest)), undefined);

    if (method === "card") {
      const failed = await reception.call(refund, "POST", { outcome: "fail" });
      assert.deepEqual(failed, { status: 200, data: { refundStatus: "failed" } });
      assert.equal((await approve()).status, 200);
      assert.equal((await report(administrator)).cancellation_payment.refund_status, "failed");
    }
    for (const result of await Promise.all([
      reception.call(refund, "POST", { outcome: "complete" }),
      administrator.call(refund, "POST", { outcome: "complete" }),
    ])) {
      assert.deepEqual(result, { status: 200, data: { refundStatus: "demo_completed" } });
    }
    assert.equal((await reception.call(refund, "POST", { outcome: "fail" })).data.refundStatus, "demo_completed");
    assert.equal((await approve()).status, 200);
    assert.deepEqual((await report(owner)).cancellation_payment, {
      status: "paid", amount, method, refund_status: "demo_completed",
    });
    assert.equal((await pool.query(
      "SELECT count(*)::int AS n FROM audit_log WHERE action='refund.demo_complete' AND entity_id=$1",
      [payment_id],
    )).rows[0].n, 1);
    assert.equal((await owner.call("payments?bookingId=" + id)).data.payments.length, 1);
  }
});
await test("staff record lookup uses literal terms and enforces access", async () => {
  const guest = new Browser(), reception = new Browser();
  await guest.login("guest"); await reception.login("reception");
  assert.equal((await guest.call("records/search?q=Anna")).status, 403);
  assert.equal((await reception.call("records/search?q=%25")).data.inventory.length, 0);
  const rooms = (await reception.call("records/search?q=101")).data.inventory;
  assert.ok(rooms.some((room: { label: string }) => room.label === "101"));
});
await test("administrator room lifecycle protects booking history", async () => {
  const admin = new Browser(), reception = new Browser();
  await admin.login("admin"); await reception.login("reception");
  assert.equal((await admin.call("rooms", "POST", {roomNumber:"EXAM-880",typeCode:"STD"})).status, 201);
  const results = (await reception.call("records/search?q=exam-880")).data;
  assert.deepEqual(results.guests, []);
  assert.equal(results.inventory.length, 1);
  const path = "rooms/" + results.inventory[0].id;
  assert.equal((await reception.call(path, "DELETE")).status, 403);
  assert.equal((await admin.call(path, "PATCH", {operationalStatus:"maintenance"})).status, 200);
  assert.equal((await admin.call(path, "DELETE")).status, 200);
  assert.equal((await admin.call(path, "DELETE")).status, 404);
  const referenced = (await pool.query("SELECT room_id FROM bookings LIMIT 1")).rows[0];
  if (referenced) assert.equal((await admin.call("rooms/" + referenced.room_id,"DELETE")).status, 409);
});
await pool.end();
await new Promise<void>((resolve) => smtp.close(resolve));
