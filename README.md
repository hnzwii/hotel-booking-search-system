# BIS Group Friday 13:00 - 16:00
<h2> Team 2 <br>
Hotel Booking System</h2>
<h3>| ID⠀⠀⠀⠀⠀ ⠀ | GitHub Username | Contribution⠀⠀⠀ ⠀ ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀| <br>
| ------------ | -------------------- | ------------------------------------------ | <br>
| 23B031194 | hnzwii⠀⠀⠀⠀ ⠀⠀⠀⠀ | System Analysis & Requirements | <br>
| 24B031736 | symbat28 ⠀⠀ ⠀⠀⠀ | Data & Database ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ ⠀  | <br>
| 24B031727 | ofeerist⠀⠀⠀⠀ ⠀⠀⠀ | Architecture & Security ⠀⠀⠀⠀⠀⠀⠀⠀|<br>
| 24B031659 | yakisabadesho ⠀⠀| Application & Development ⠀⠀⠀⠀⠀| <br>
| 24B031793 | Adilan4ever1 ⠀ ⠀⠀| Testing, Analytics & Integration ⠀⠀| <br>
| 24B032043 | TemirlanTaj ⠀ ⠀⠀⠀| Application & Development ⠀⠀⠀⠀⠀| </h3>

# About
A local BIS project for one hotel's booking system. Built with Next.js, TypeScript and PostgreSQL. The interface supports English, Russian, and Kazakh with an in-page language switcher that remembers your choice. Prices are in KZT, and hotel dates use the `Asia/Almaty` time zone. See below to run either locally or with Docker
## Run locally without Docker

Install Node.js 22 and npm. The first dependency installation needs internet access. A PostgreSQL binary is included for local development, so a separate database installation is not required. Run as a regular user, not root.

From the project folder:

```bash
cp .env.example .env
npm ci
npm run db:local
```

Keep this terminal open. In a **second terminal**, from the same folder:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open **http://localhost:3000**. Use `localhost`, matching the `APP_ORIGIN` setting.

Press `Ctrl+C` in each terminal to stop the app and database. Data stays in `.local-db/`. For later runs, start `npm run db:local` and `npm run dev` again. After pulling updates, run `npm ci` and `npm run db:migrate`.

Migrations and seed can be rerun safely. Seed does not overwrite existing accounts, passwords, room rates or rooms. The initial dataset contains rooms 101–103 (Standard), 201–202 (Deluxe) and 301 (Suite). Create bookings through the UI.

## Run with Docker Compose

Docker with Compose and access to its daemon are required. Do not run the embedded database and Docker database on the same port at the same time.

```bash
# Only create .env if you have not configured it already.
cp .env.example .env
docker compose up --build -d
```

Compose starts PostgreSQL 17, runs migrations and seed, then starts the production app. Open **http://localhost:3000**. Published ports are bound to loopback only.

```bash
docker compose ps
docker compose logs app migrate
docker compose down
```

`docker compose down` preserves the database volume. Run `docker compose up --build -d` after updating the project.

The standalone production app is covered by the integration tests. Docker deployment has also been verified on the LAN server described below: the app and database are healthy, migrations and seed complete successfully, and login, inventory and availability work through HTTP.

## Demo accounts

All demo accounts initially use `DEMO_PASSWORD` from `.env`. Unless changed manually, the example password is the DEMO_PASSWORD. These accounts are for local demonstrations.

| Email                      | Role         | Access                                                                                                           |
| -------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------- |
| `admin@hotel.local` | Administrator | All manager operations; create staff accounts, change staff roles, deactivate/reactivate staff |
| `guest@hotel.local`        | Guest        | Search, create a booking, own bookings and profile name                                                          |
| `reception@hotel.local`    | Reception    | Guest contacts, bookings, arrivals, new bookings, check-in/check-out, view inventory and cleaning                                                 |
| `housekeeping@hotel.local` | Housekeeping | Room cleaning workflow, occupancy, confirmed booking dates and requests; no guest names, emails or prices                                     |
| `manager@hotel.local`      | Manager       | Edit/cancel/complete bookings, move within the same room type, manage inventory and rates, authorize corrections |
| `steward@hotel.local`      | Data steward | Duplicate-contact checks, audit log, authorized contact corrections                                              |

Public registration creates guest accounts only. A manager can authorize a data steward to correct a specific guest for 24 hours. In this academic implementation, the manager acts as the authorized representative of the data owner.

The finance period filter uses payment creation dates for money totals and booking creation dates for booking counts and status charts. Confirmed receipts include only `paid` payments; expected payments include only `pending` payments. Cancellations count bookings currently marked `cancelled`, using their booking creation date. The next-period forecast is the arithmetic mean of up to the last four daily or weekly receipt buckets, and is shown only when at least three buckets in the selected range contain paid transactions.

Guest contact email and account sign-in email are separate. Editing a contact does not change login credentials or transfer access to bookings.

Staff can use **Record search** to find guests, bookings and rooms together. Selecting a result opens its record.

Administrators can create, inspect, update and delete rooms in **Rooms and rates**. A room referenced by a booking is protected against deletion.

## Demo walkthrough

1. Search for rooms using future dates and a guest count.
2. Sign in as a guest, select a room type and confirm. Open **My bookings** to see the assigned room, price and status.
3. Sign in as reception. Filter **Bookings** by arrival date, then create a booking for a new or existing guest.
4. Sign in as manager. Filter the financial dashboard by inclusive hotel-local dates to review paid receipts, expected payments, bookings, cancellations and charts. Review the forecast separately from actual receipts, plus room-category performance, recent payments and the 12-month booking/payment summary. The dashboard also shows occupancy, booking value and today's arrivals/departures. Then change a room type rate: the agreed rate of an existing booking stays unchanged. Edit a booking to change its dates, move it to another room of the same type, or cancel it.
5. Sign in as housekeeping. The booking list excludes contact and financial details.
6. A manager authorizes corrections for a guest. The data steward updates that contact, and the change appears in the audit log.

## Booking rules

- One physical room and one guest per booking.
- Room types: `STD`, `DLX`, `STE`. `booked_rate` preserves the nightly price agreed at creation.
- Check-in cannot be before the hotel-local date. Check-out must be after check-in.
- Availability uses half-open date ranges: `[check-in, check-out)`. A new guest can arrive on the previous guest's checkout date.
- New self-service guest bookings start as `pending` (Awaiting payment). Staff-created bookings start as `confirmed`. Both statuses block the room. Cancelling a booking releases the room. Completion is allowed on or after checkout. Final statuses cannot be reactivated.
- The room must be `ready`, and its type must be active with sufficient capacity.
- PostgreSQL prevents overlapping pending and confirmed bookings with an exclusion constraint. The transaction also locks the selected room.
- Reusing an `Idempotency-Key` returns the original booking. Reusing it with different data returns a conflict. Keys are stored durably in the database.
- A matching guest, type and exact dates returns the existing pending or confirmed booking. Reception should select the specific `Guest_ID` when separate guests share the same name and email.
- New guest creation and booking creation use one transaction. Booking failure rolls back the new guest.
- A room with pending or confirmed bookings ending after today cannot be put under maintenance until those bookings are moved or cancelled.
- Booking history is preserved. Foreign keys restrict deletion of referenced parent records.

**My bookings** sorts guest bookings newest first. **Pay** opens the method chooser or resumes a pending payment. Use **Back** to switch between Card and Kaspi QR for the same booking. The server keeps one active payment and calculates the total from the booking. The Card form accepts any 16-digit card number (no Luhn check). The cardholder name, last four digits and expiry are stored with the payment and listed under **Payment info** in **My profile** once the payment is paid; the full card number and CVV are never stored. The profile shows the three most recently added cards; paying again with a card that was used before does not change its position. When paying by card, **New card** is selected by default, and the same saved cards can be chosen instead when the guest has any.

The booking stays **Awaiting payment** while choosing a method or opening the QR.

**Kaspi QR** generates a one-time payment page at `/pay/<token>` on `APP_ORIGIN` and shows it as a QR code. Anyone with the link can open the page without signing in and press **Confirm QR payment**, which confirms the booking once; afterwards the link no longer works. The page and QR expire after 10 minutes, and every time the QR is opened a new page is generated and the previous link stops working. Only a hash of the link token is stored. **Confirm demo payment** under the QR sends the same confirmation, for faster demos. The payment dialog notices a confirmation made on another device within a few seconds.

For card payments on a local test stand, set `DEMO_PAYMENT_CONFIRMATION=true` in `.env` and restart the server. The card **Confirm demo payment** button is available with a loopback app origin and database URL. It records the simulated payment and confirms the booking together. A manager or administrator can cancel a pending booking from **Bookings**. Account verification and password changes use email.

## Project structure

| Location                            | Purpose                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| `db/`                               | SQL migrations; main tables `guests`, `room_types`, `rooms`, `bookings`               |
| `lib/server/`                       | Database pool, transactions, validation, sessions, password hashing, booking creation |
| `app/api/[...path]/route.ts`        | HTTP API and server-side permission checks                                            |
| `app/page.tsx`, `components/hotel/` | Guest and staff UI                                                                    |
| `scripts/`                          | Migration, seed, embedded database and isolated test runner                           |
| `tests/`                            | HTTP and database integration tests                                                   |

Supporting tables store accounts, sessions, idempotency keys, change history, correction permissions and login attempts. Passwords use scrypt with a random salt. Session tokens are random, stored in HttpOnly cookies, and only their SHA-256 hashes are persisted. Sessions expire after 12 hours. Mutations require a matching `Origin`. API responses use `Cache-Control: no-store`. Ten login attempts for the same account within 15 minutes temporarily block further attempts.

## Environment settings

| Variable            | Purpose                                                                  |
| ------------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`      | Local PostgreSQL connection URL                                          |
| `POSTGRES_PASSWORD` | Docker PostgreSQL password; Compose builds its own database URL          |
| `DEMO_PASSWORD`     | Password for newly seeded demo accounts; at least 12 characters          |
| `HOTEL_TIMEZONE`    | Hotel time zone, default `Asia/Almaty`                                   |
| `APP_ORIGIN`        | Exact browser origin, no trailing slash; default `http://localhost:3000` |
| `COOKIE_SECURE`     | `false` for local HTTP; `true` when serving over HTTPS                   |

`.env` and database files are ignored by Git. URL-encode special characters in database connection URLs. For the sample Compose setup, use a database password containing letters, digits, `_` and `-` to avoid URL ambiguity.

## Validation

```bash
npm run typecheck
npm run build
npm test
```

`npm test` needs the production build. It creates an **isolated temporary PostgreSQL database** and standalone app on available loopback ports, runs migrations and seed twice, executes integration tests, then removes only its own temporary database. It does not alter `.local-db/`. Docker is not needed.

Tests cover authorization and ownership, housekeeping privacy, date validation, price preservation, retries, simultaneous requests for the last room, adjacent date ranges, rollback, database constraints, maintenance, cancellation, authorized corrections, period-filtered finance totals and revenue forecasting.

Run `npm run format` to format the code. Development and production builds use Webpack for compatibility with environments that restrict the additional processes/ports used by Turbopack.

## Backup and restore

For Docker, from the project folder:

```bash
docker compose exec -T db pg_dump -U hotel -d hotel -Fc > hotel-backup.dump
```

Restore into a **separate new database** to preserve the current one:

```bash
docker compose exec -T db createdb -U hotel hotel_restore
docker compose exec -T db pg_restore -U hotel -d hotel_restore --no-owner < hotel-backup.dump
```

After checking the restored data, point the app connection URL to `hotel_restore`. Store backups outside the repository; they contain guest contacts and account hashes.

For the embedded database, use `pg_dump` if matching PostgreSQL client tools are installed. For a simple local backup, stop the database with `Ctrl+C` and copy the entire `.local-db/` folder elsewhere. Restore physical copies only with the server stopped and the same PostgreSQL major version. Use logical dumps when moving between major versions.

## Troubleshooting

- **Port 5432 in use:** stop the other database or change the port in `DATABASE_URL` for embedded PostgreSQL.
- **Port 3000 in use:** set `APP_ORIGIN=http://localhost:3001` and run `npm run dev -- --port 3001`. Restart the app after changing its origin.
- **Request origin is not allowed:** the browser URL must match `APP_ORIGIN`, including its port. `localhost` and `127.0.0.1` are different origins.
- **Missing tables:** run `npm run db:migrate` and `npm run db:seed`.
- **Demo password did not change:** seed intentionally keeps existing accounts. Use the password from their initial creation.
- **Docker permission denied:** the current OS user needs Docker daemon access. The no-Docker setup above is an alternative.
- **Embedded PostgreSQL cannot start:** use a supported OS/architecture and run as a regular user. Alternatively, use PostgreSQL 17/18 or Compose and configure `DATABASE_URL`.

## LAN server deployment

`compose.server.yaml` runs a separate deployment with automatic database/app restart and no published database port. It serves plain HTTP on the configured LAN address. For an HTTPS reverse proxy, use its origin and set `COOKIE_SECURE=true` in the server `.env`.

On the server, keep an untracked `.env` with randomly generated `POSTGRES_PASSWORD` and `DEMO_PASSWORD`, plus:

```dotenv
APP_BIND_IP=192.168.1.138
APP_PORT=3001
APP_ORIGIN=http://192.168.1.138:3001
```

Start or update the deployment:

```bash
docker compose -p bis-hotel -f compose.server.yaml up --build -d
docker compose -p bis-hotel -f compose.server.yaml ps
docker compose -p bis-hotel -f compose.server.yaml logs --tail=100 app migrate
```

For backups, use the commands above with `-p bis-hotel -f compose.server.yaml`. Keep the server `.env` and database volume across updates. Changing `DEMO_PASSWORD` does not reset existing account passwords. The SSH password is not part of the deployment files.

### Current deployment

- Public address: `https://podvallove.org` through Cloudflare Tunnel.
- Origin: `http://localhost:3001`, bound to loopback only. Direct LAN access on port 3001 is disabled.
- Server directory: `/home/ofeerist/bis-hotel`.
- Compose project: `bis-hotel`.
- Database volume: `bis-hotel_hotel_data`.
- Both app and database use `restart: unless-stopped`.
- Server account passwords are generated during initial deployment and stored in the server `.env` (mode `0600`); they differ from the local demo password.
- Verified on November 5, 2026: page and health endpoint, manager login/logout, six rooms and three available room categories.

### Cloudflare domain settings

For the `podvallove.org` route pointing to `http://localhost:3001`, apply these settings to the server `.env` and recreate the app container:

```dotenv
APP_BIND_IP=127.0.0.1
APP_PORT=3001
APP_ORIGIN=https://podvallove.org
COOKIE_SECURE=true
```

```bash
docker compose -p bis-hotel -f compose.server.yaml up -d --no-deps app
```

This disables direct LAN access on port 3001 and serves browser sessions through the HTTPS domain. These settings are deployed. HTTPS access and secure session cookies were verified on November 5, 2026.

## Staff operations

After updating, run `npm run db:migrate` and `npm run db:seed` to apply migration 003 and create `admin@hotel.local` with `DEMO_PASSWORD`. Existing accounts and passwords are preserved.

- **Administrator:** all manager permissions plus the **Staff accounts** screen. Create manager, reception, housekeeping or data steward accounts, change their roles and enable/disable access. Changes revoke the employee's existing sessions. Guest and administrator accounts cannot be modified through this screen; public registration still creates guests only.
- **Manager:** bookings, rooms, maintenance, rates, guest corrections and audit history; also check-in/check-out and cleaning operations.
- **Reception:** create bookings, view guests and inventory, check guests in and out from **Bookings**, and view the cleaning board. Cannot edit rates, manage staff or change cleaning status.
- **Housekeeping:** **Housekeeping** shows room occupancy and cleaning status without guest contacts or prices. The workflow is **clean → dirty → cleaning → clean**. Rooms under maintenance cannot be marked clean.

Check-in is available from the arrival date until before the departure date, requires a ready, clean, unoccupied room, and keeps the booking confirmed so it still blocks availability. Occupied stays cannot be cancelled or moved through the generic booking editor. Check-out requires prior check-in, permits early departure, completes the booking and marks the room dirty in one transaction. Repeated check-in/check-out attempts return a conflict. Cleaning does not block advance reservations, but always blocks check-in until finished. Occupied rooms cannot be put under maintenance, including overdue stays. Every staff mutation is audited.

## Account email

Apply the account email migration with `npm run db:migrate` when running outside Compose.
Registration sends a confirmation link valid for 24 hours. Guests choose their
password when they confirm their email. Register again with the same address
to request a replacement. Forgot password and My profile both send a 30-minute
link to the account email. Completing a password change ends all existing
sessions for that account. Replacement emails can be requested once per minute.

Local Docker Compose includes Mailpit. Open http://localhost:8025 to read
development messages. When running Next.js outside Compose, start Mailpit with
`docker compose up -d mailpit` and set `SMTP_HOST=localhost` in .env.

For delivery to real addresses, set APP_ORIGIN to the public HTTPS origin,
MAIL_FROM to your verified sender, and SMTP_HOST, SMTP_PORT, SMTP_USER and
SMTP_PASSWORD to your provider’s settings. Use SMTP_REQUIRE_TLS=true with
STARTTLS (usually port 587), or port 465 for implicit TLS. Existing accounts
and accounts provisioned by staff retain their current sign-in access.
