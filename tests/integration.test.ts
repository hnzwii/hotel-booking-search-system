import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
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
await test("data steward needs explicit correction authorization and audit is recorded", async () => {
  const changes = {
    fullName: "Anna Kim Updated",
    email: "anna.updated@example.test",
  };
  assert.equal(
    (await steward.call(`guests/${guestId}`, "PATCH", changes)).status,
    403,
  );
  assert.equal(
    (await manager.call("correction-permissions", "POST", { guestId })).status,
    200,
  );
  assert.equal(
    (await steward.call(`guests/${guestId}`, "PATCH", changes)).status,
    200,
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
  assert.equal(Object.hasOwn(staffGuest, "phone"), false);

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
    if (decision === "rejected")
      await pool.query(
        "UPDATE bookings SET status='confirmed' WHERE booking_id=$1",
        [id],
      );
    assert.equal((await owner.call("cancellations")).status, 403);
    assert.equal((await stranger.call(endpoint, "POST")).status, 404);
    assert.equal(
      (await owner.call(endpoint, "PATCH", { decision })).status,
      403,
    );
    assert.equal(
      (await desk.call(endpoint, "PATCH", { decision })).status,
      409,
    );
    for (const result of await Promise.all([
      owner.call(endpoint, "POST"),
      owner.call(endpoint, "POST"),
    ]))
      assert.equal(result.status, 200);
    const queue = () => desk.call("cancellations");
    assert.equal(
      (await queue()).data.requests.filter(
        (b: { booking_id: string }) => b.booking_id === id,
      ).length,
      1,
    );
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
      (await desk.call(endpoint, "PATCH", { decision })).status,
      200,
    );
    assert.equal(
      (await desk.call(endpoint, "PATCH", { decision })).status,
      200,
    );
    assert.equal(
      (
        await desk.call(endpoint, "PATCH", {
          decision: decision === "approved" ? "rejected" : "approved",
        })
      ).status,
      409,
    );
    assert.ok(
      !(await queue()).data.requests.some(
        (b: { booking_id: string }) => b.booking_id === id,
      ),
    );
    const mine = (await owner.call("bookings")).data.bookings.find(
      (b: { booking_id: string }) => b.booking_id === id,
    );
    assert.equal(mine.cancellation_status, decision);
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
await pool.end();
await new Promise<void>((resolve) => smtp.close(resolve));
