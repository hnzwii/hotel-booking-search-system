"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  ChevronRight,
  DoorOpen,
  LogOut,
  Search,
  ShieldCheck,
  Users,
  UserRound,
} from "lucide-react";
import { StaffPanel } from "@/components/hotel/staff-panels";
import { Dialog } from "@/components/hotel/dialog";
import {
  api,
  dateLabel,
  money,
  roles,
  statuses,
  type User,
  type Booking,
  type Room,
  type RoomType,
  type Guest,
  type Quality,
} from "@/components/hotel/types";
type Tab =
  | "staff"
  | "housekeeping"
  | "search"
  | "bookings"
  | "guests"
  | "inventory"
  | "quality"
  | "profile";
const titles: Record<Tab, string> = {
  staff: "Staff accounts",
  housekeeping: "Housekeeping",
  search: "Find a room",
  bookings: "Bookings",
  guests: "Guests",
  inventory: "Room inventory",
  quality: "Data quality",
  profile: "My profile",
};
const subtitles: Record<Tab, string> = {
  staff: "Create staff accounts, assign roles and manage access.",
  housekeeping: "Track room cleaning and readiness for arrival.",
  search: "Select dates and the number of guests.",
  bookings: "View bookings and filter arrivals by date.",
  guests: "View and update guest contact details.",
  inventory: "Manage physical rooms and room type rates.",
  quality: "Check duplicate contacts and review changes.",
  profile: "Your guest profile.",
};
const descriptions: Record<string, string> = {
  STD: "A standard room for up to 2 guests.",
  DLX: "A larger room for up to 3 guests.",
  STE: "A suite for up to 4 guests.",
};
function plusDay(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return Number.isNaN(d.valueOf()) ? "" : d.toISOString().slice(0, 10);
}
function validCardNumber(value: string) {
  const digits = value.replace(/\D/g, "");

  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let doubleDigit = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);

    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }

    sum += digit;
    doubleDigit = !doubleDigit;
  }

  return sum % 10 === 0;
}

function validExpiry(value: string) {
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(value)) return false;

  const [month, year] = value.split("/").map(Number);
  const now = new Date();

  const expiryYear = 2000 + year;

  return (
      expiryYear > now.getFullYear() ||
      (expiryYear === now.getFullYear() && month >= now.getMonth() + 1)
  );
}
export default function HotelPage() {
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [today, setToday] = useState("");
  const [tab, setTab] = useState<Tab>("search"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [auth, setAuth] = useState<"login" | "register" | null>(null),
    [authEmail, setAuthEmail] = useState(""),
    [authPassword, setAuthPassword] = useState(""),
    [authName, setAuthName] = useState("");
  const [checkIn, setCheckIn] = useState(""),
    [checkOut, setCheckOut] = useState(""),
    [count, setCount] = useState("2"),
    [types, setTypes] = useState<RoomType[]>([]),
    [searched, setSearched] = useState(false);
  const [selection, setSelection] = useState<RoomType | null>(null),
    [special, setSpecial] = useState(""),
    [guestId, setGuestId] = useState(""),
    [guestName, setGuestName] = useState(""),
    [guestEmail, setGuestEmail] = useState("");
  const [bookings, setBookings] = useState<Booking[]>([]),
    [arrival, setArrival] = useState(""),
    [rooms, setRooms] = useState<Room[]>([]),
    [inventory, setInventory] = useState<RoomType[]>([]),
    [guests, setGuests] = useState<Guest[]>([]),
    [quality, setQuality] = useState<Quality | null>(null);
  const [edit, setEdit] = useState<Booking | null>(null),
    [editGuest, setEditGuest] = useState<Guest | null>(null),
    [newRoom, setNewRoom] = useState(""),
    [newType, setNewType] = useState("STD"),
    [profileName, setProfileName] = useState("");
  const [dataLoading, setDataLoading] = useState(false),
    [revision, setRevision] = useState(0);
  const [paymentBooking, setPaymentBooking] = useState<Booking | null>(null);

  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");

  const cardValid =
      cardName.trim().length >= 2 &&
      validCardNumber(cardNumber) &&
      validExpiry(cardExpiry) &&
      /^\d{3,4}$/.test(cardCvv);
  const requestRef = useRef<{ payload: string; key: string } | null>(null);
  const staff = user && user.role !== "guest";
  const canManage = !!user && ["admin", "manager"].includes(user.role);
  const canReceive =
    !!user && ["admin", "manager", "reception"].includes(user.role);
  const canBook =
    !user || ["admin", "guest", "reception", "manager"].includes(user.role);
  const refresh = () => setRevision((n) => n + 1);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection error");
    } finally {
      setBusy(false);
    }
  }
  async function session() {
    const data = await api<{ user: User | null; today: string }>("session");
    setUser(data.user);
    if (data.user && ["housekeeping", "steward"].includes(data.user.role)) {
      setTab((current) =>
        current === "search"
          ? data.user!.role === "steward"
            ? "quality"
            : "housekeeping"
          : current,
      );
    }
    setToday(data.today);
    setCheckIn((v) => v || data.today);
    setCheckOut((v) => v || plusDay(data.today, 1));
    setReady(true);
    return data.user;
  }
  useEffect(() => {
    session().catch(() => {
      setError(
        "Cannot connect to the server. Make sure the database is running.",
      );
      setReady(true);
    });
  }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    setDataLoading(true);
    setError("");
    async function load() {
      if (tab === "bookings") {
        const d = await api<{ bookings: Booking[] }>(
          `bookings${arrival ? "?arrival=" + arrival : ""}`,
        );
        if (active) setBookings(d.bookings);
      }
      if (tab === "guests" || (tab === "search" && user?.role !== "guest")) {
        const d = await api<{ guests: Guest[] }>("guests");
        if (active) setGuests(d.guests);
      }
      if (tab === "inventory") {
        const d = await api<{ rooms: Room[]; types: RoomType[] }>("inventory");
        if (active) {
          setRooms(d.rooms);
          setInventory(d.types);
        }
      }
      if (tab === "quality") {
        const d = await api<Quality>("quality");
        if (active) setQuality(d);
      }
      if (tab === "profile") {
        const d = await api<{ profile: Guest }>("profile");
        if (active) setProfileName(d.profile.full_name);
      }
    }
    load()
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, user, arrival, revision]);
  async function search(e: FormEvent) {
    e.preventDefault();
    await action(async () => {
      const d = await api<{ types: RoomType[] }>(
        `availability?checkIn=${checkIn}&checkOut=${checkOut}&guests=${count}`,
      );
      setTypes(d.types);
      setSearched(true);
    });
  }
  function changeDates(update: () => void) {
    update();
    setSearched(false);
    setSelection(null);
  }
  async function authenticate(e: FormEvent) {
    e.preventDefault();
    await action(async () => {
      await api(auth === "register" ? "register" : "login", "POST", {
        email: authEmail,
        password: authPassword,
        fullName: authName,
      });
      const person = await session();
      setAuth(null);
      setAuthPassword("");
      requestRef.current = null;
      if (
        person &&
        !["admin", "guest", "reception", "manager"].includes(person.role)
      )
        setTab(person.role === "steward" ? "quality" : "housekeeping");
      setMessage("Signed in successfully");
    });
  }
  async function book(e: FormEvent) {
    e.preventDefault();
    if (!selection) return;
    await action(async () => {
      const body = {
        checkIn,
        checkOut,
        guests: Number(count),
        typeCode: selection.type_code,
        specialRequest: special,
        ...(user?.role !== "guest"
          ? guestId
            ? { guestId }
            : { fullName: guestName, email: guestEmail }
          : {}),
      };
      const payload = JSON.stringify(body);
      if (requestRef.current?.payload !== payload)
        requestRef.current = { payload, key: crypto.randomUUID() };
      const result = await api<{ booking: Booking; existing: boolean }>(
        "bookings",
        "POST",
        body,
        { "Idempotency-Key": requestRef.current.key },
      );
      setSelection(null);
      setTab("bookings");
      setSearched(false);
      refresh();
      setMessage(
        `${result.existing ? "Existing booking found" : "Booking confirmed"}: ${result.booking.booking_id}`,
      );
      requestRef.current = null;
    });
  }
  async function pay(e: FormEvent) {
    e.preventDefault();

    if (!paymentBooking || !cardValid) return;

    await action(async () => {
      const result = await api<{
        status?: string;
        payment?: { status?: string };
      }>(
          "payments",
          "POST",
          {
            bookingId: paymentBooking.booking_id,
            method: "card",
          },
      );

      const status = result.payment?.status || result.status;

      setPaymentBooking(null);
      setCardName("");
      setCardNumber("");
      setCardExpiry("");
      setCardCvv("");

      setMessage(
          status === "paid"
              ? "This booking is already paid."
              : "Payment record created successfully. Status: pending.",
      );
    });
  }
  const nav: { id: Tab; label: string; icon: typeof Search; show: boolean }[] =
    [
      {
        id: "staff",
        label: "Staff accounts",
        icon: Users,
        show: user?.role === "admin",
      },
      {
        id: "housekeeping",
        label: "Housekeeping",
        icon: DoorOpen,
        show:
          !!user &&
          ["admin", "manager", "reception", "housekeeping"].includes(user.role),
      },
      { id: "search", label: "Search rooms", icon: Search, show: !!canBook },
      {
        id: "bookings",
        label: staff ? "Bookings" : "My bookings",
        icon: CalendarDays,
        show: !!user && user.role !== "steward",
      },
      {
        id: "guests",
        label: "Guests",
        icon: Users,
        show:
          !!user &&
          ["admin", "reception", "manager", "steward"].includes(user.role),
      },
      {
        id: "inventory",
        label: "Rooms and rates",
        icon: DoorOpen,
        show: !!user && ["admin", "reception", "manager"].includes(user.role),
      },
      {
        id: "quality",
        label: "Data quality",
        icon: ShieldCheck,
        show: !!user && ["admin", "manager", "steward"].includes(user.role),
      },
      {
        id: "profile",
        label: "My profile",
        icon: UserRound,
        show: user?.role === "guest",
      },
    ];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/">
          Hotel Booking System
        </a>
        <nav aria-label="Main navigation">
          {nav
            .filter((n) => n.show)
            .map((n) => (
              <button
                key={n.id}
                className={tab === n.id ? "nav-item active" : "nav-item"}
                onClick={() => {
                  setTab(n.id);
                  setError("");
                  setMessage("");
                }}
              >
                <n.icon size={19} />
                {n.label}
                {tab === n.id && <ChevronRight size={16} />}
              </button>
            ))}
        </nav>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="breadcrumb">
            BIS <span>/</span> {staff ? "Staff area" : "Room booking"}
          </span>
          {user ? (
            <div className="account">
              <span>
                <strong>{roles[user.role]}</strong>
                <small>{user.email}</small>
              </span>
              <button
                className="icon-button"
                aria-label="Sign out"
                disabled={busy}
                onClick={() =>
                  action(async () => {
                    await api("logout", "POST");
                    setUser(null);
                    setBookings([]);
                    setGuests([]);
                    setQuality(null);
                    setTab("search");
                    requestRef.current = null;
                  })
                }
              >
                <LogOut size={19} />
              </button>
            </div>
          ) : (
            <button
              className="button small"
              disabled={!ready}
              onClick={() => setAuth("login")}
            >
              Sign in <ArrowRight size={15} />
            </button>
          )}
        </header>
        <main>
          <div className="page-heading">
            <div>
              <h1>{titles[tab]}</h1>
              <p className="muted">{subtitles[tab]}</p>
            </div>
            <span className="date-chip">
              <CalendarDays size={16} />
              {today ? dateLabel(today) : "Connecting…"}
            </span>
          </div>
          {error && (
            <div role="alert" className="notice error">
              {error}
            </div>
          )}
          {message && (
            <div role="status" className="notice success">
              <Check size={18} />
              {message}
            </div>
          )}
          {user && (tab === "staff" || tab === "housekeeping") && (
            <StaffPanel
              key={`${user.account_id}-${tab}`}
              user={user}
              mode={tab}
            />
          )}
          {tab === "search" && (
            <>
              <form className="search-bar" onSubmit={search}>
                <label>
                  Check-in
                  <input
                    type="date"
                    required
                    min={today}
                    value={checkIn}
                    onChange={(e) =>
                      changeDates(() => {
                        setCheckIn(e.target.value);
                        if (e.target.value >= checkOut)
                          setCheckOut(plusDay(e.target.value, 1));
                      })
                    }
                  />
                </label>
                <label>
                  Check-out
                  <input
                    type="date"
                    required
                    min={checkIn ? plusDay(checkIn, 1) : today}
                    value={checkOut}
                    onChange={(e) =>
                      changeDates(() => setCheckOut(e.target.value))
                    }
                  />
                </label>
                <label>
                  Guests
                  <select
                    value={count}
                    onChange={(e) =>
                      changeDates(() => setCount(e.target.value))
                    }
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "guest" : "guests"}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button" disabled={busy || !today}>
                  <Search size={18} />
                  {busy ? "Searching…" : "Search rooms"}
                </button>
              </form>
              <div className="section-title">
                <h2>{searched ? "Available rooms" : "Room types"}</h2>
                <span className="muted">
                  {searched
                    ? `${dateLabel(checkIn)} — ${dateLabel(checkOut)}`
                    : "Choose dates to see availability"}
                </span>
              </div>
              {searched && types.length === 0 ? (
                <div className="empty">
                  <BedDouble />
                  <h3>No rooms available for these dates</h3>
                  <p>Try different dates or fewer guests.</p>
                </div>
              ) : (
                <div className="room-grid">
                  {(searched
                    ? types
                    : [
                        {
                          type_code: "STD",
                          type_name: "Standard",
                          capacity: 2,
                        },
                        { type_code: "DLX", type_name: "Deluxe", capacity: 3 },
                        { type_code: "STE", type_name: "Suite", capacity: 4 },
                      ]
                  ).map((type) => (
                    <article className="room-card" key={type.type_code}>
                      <div className="room-body">
                        <div className="room-title">
                          <h3>{type.type_name}</h3>
                          <span>
                            <Users size={15} /> up to {type.capacity}
                          </span>
                        </div>
                        <p>{descriptions[type.type_code]}</p>
                        {"base_rate" in type ? (
                          <>
                            <div className="price">
                              {money(type.base_rate as string)}{" "}
                              <small>/ night</small>
                            </div>
                            <div className="room-footer">
                              <span className="availability">
                                {(type as RoomType).available} available
                              </span>
                              <button
                                className="button small"
                                disabled={busy}
                                onClick={() => {
                                  if (!user) {
                                    setAuth("login");
                                    return;
                                  }
                                  setSelection(type as RoomType);
                                  setSpecial("");
                                }}
                              >
                                Select <ArrowRight size={15} />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="room-footer">
                            <span className="muted">
                              Search to check the rate
                            </span>
                            <BedDouble size={18} />
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
          {dataLoading && tab !== "search" && (
            <p role="status" className="muted">
              Loading…
            </p>
          )}
          {tab === "bookings" && !dataLoading && (
            <>
              <div className="toolbar">
                <div>
                  <h2>
                    {user?.role === "guest" ? "Your bookings" : "Bookings list"}
                  </h2>
                  <p className="muted">
                    {bookings.length} records
                    {user?.role === "housekeeping"
                      ? " · Guest contact details are hidden"
                      : ""}
                  </p>
                </div>
                <label>
                  Arrivals on
                  <input
                    type="date"
                    value={arrival}
                    onChange={(e) => setArrival(e.target.value)}
                  />
                </label>
                {arrival && (
                  <button
                    className="button secondary"
                    onClick={() => setArrival("")}
                  >
                    All dates
                  </button>
                )}
              </div>
              {bookings.length === 0 ? (
                <div className="empty">
                  <CalendarDays />
                  <h3>No bookings yet</h3>
                  <p>
                    {arrival
                      ? "No arrivals on this date."
                      : "Your bookings will appear here."}
                  </p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Booking / room</th>
                        {user?.role !== "housekeeping" && <th>Guest</th>}
                        <th>Stay</th>
                        {user?.role !== "housekeeping" && <th>Price</th>}
                        <th>Status</th>
                        <th>Special request</th>
                        {(canManage || user?.role === "guest") && <th>Actions</th>}
                        {canReceive && <th>Reception</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => (
                        <tr key={b.booking_id}>
                          <td>
                            <strong>№ {b.room_number}</strong>
                            <small>{b.booking_id}</small>
                          </td>
                          {user?.role !== "housekeeping" && (
                            <td>
                              {b.full_name}
                              <small>{b.email}</small>
                            </td>
                          )}
                          <td>
                            {dateLabel(b.check_in)} — {dateLabel(b.check_out)}
                            <small>
                              {b.check_in.slice(0, 4)} · {b.type_name || "Stay"}
                            </small>
                          </td>
                          {user?.role !== "housekeeping" && (
                            <td>
                              <strong>{money(b.total || 0)}</strong>
                              <small>{money(b.booked_rate)} / night</small>
                            </td>
                          )}
                          <td>
                            <span className={`badge ${b.status}`}>
                              {b.status === "confirmed" && b.checked_in_at
                                ? "Checked in"
                                : statuses[b.status]}
                            </span>
                          </td>
                          <td className="request-cell">
                            {b.special_request || "—"}
                          </td>
                          {(canManage || user?.role === "guest") && (
                              <td>
                                {canManage && (
                                    <button
                                        className="text-button"
                                        disabled={
                                            busy ||
                                            b.status !== "confirmed" ||
                                            !!b.checked_in_at
                                        }
                                        onClick={() =>
                                            action(async () => {
                                              const d = await api<{
                                                rooms: Room[];
                                                types: RoomType[];
                                              }>("inventory");

                                              setRooms(d.rooms);
                                              setEdit(b);
                                            })
                                        }
                                    >
                                      Edit
                                    </button>
                                )}

                                {user?.role === "guest" && b.status === "confirmed" && (
                                    <button
                                        className="button small"
                                        disabled={busy || !!b.checked_in_at}
                                        onClick={() => {
                                          setPaymentBooking(b);
                                          setError("");
                                          setCardName("");
                                          setCardNumber("");
                                          setCardExpiry("");
                                          setCardCvv("");
                                        }}
                                    >
                                      Pay
                                    </button>
                                )}
                              </td>
                          )}
                          {canReceive && (
                            <td>
                              {b.status === "confirmed" && (
                                <button
                                  className="text-button"
                                  disabled={
                                    busy ||
                                    (!b.checked_in_at &&
                                      (today < b.check_in ||
                                        today >= b.check_out))
                                  }
                                  onClick={() =>
                                    action(async () => {
                                      await api(
                                        `bookings/${b.booking_id}/${b.checked_in_at ? "check-out" : "check-in"}`,
                                        "POST",
                                      );
                                      refresh();
                                      setMessage(
                                        b.checked_in_at
                                          ? "Guest checked out; room needs cleaning"
                                          : "Guest checked in",
                                      );
                                    })
                                  }
                                >
                                  {b.checked_in_at ? "Check out" : "Check in"}
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
          {tab === "guests" && !dataLoading && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Contact email</th>
                    <th>ID</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {guests.map((g) => (
                    <tr key={g.guest_id}>
                      <td>
                        <strong>{g.full_name}</strong>
                      </td>
                      <td>{g.email}</td>
                      <td>
                        <small>{g.guest_id}</small>
                      </td>
                      <td className="table-actions">
                        {(canManage ||
                          (user?.role === "steward" &&
                            g.correction_allowed)) && (
                          <button
                            className="text-button"
                            onClick={() => setEditGuest(g)}
                          >
                            Edit
                          </button>
                        )}
                        {canManage && (
                          <button
                            disabled={busy || g.correction_allowed}
                            className="text-button"
                            onClick={() =>
                              action(async () => {
                                await api("correction-permissions", "POST", {
                                  guestId: g.guest_id,
                                });
                                refresh();
                                setMessage(
                                  "Data steward can correct this guest for the next 24 hours",
                                );
                              })
                            }
                          >
                            {g.correction_allowed
                              ? "Permission active"
                              : "Authorize corrections"}
                          </button>
                        )}
                        {user?.role === "steward" && !g.correction_allowed && (
                          <small>Manager permission required</small>
                        )}
                        {user?.role === "reception" && (
                          <span className="muted">View only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {tab === "inventory" && !dataLoading && (
            <>
              <div className="section-title">
                <h2>Room types and rates</h2>
                <span className="muted">
                  Rate changes apply to new bookings
                </span>
              </div>
              <div className="rate-grid">
                {inventory.map((t) => (
                  <form
                    className="panel"
                    key={t.type_code}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      action(async () => {
                        await api(`room-types/${t.type_code}`, "PATCH", {
                          baseRate: Number(form.get("rate")),
                          isActive: form.get("active") === "on",
                        });
                        refresh();
                        setMessage("Rate updated");
                      });
                    }}
                  >
                    <h3>{t.type_name}</h3>
                    <p className="muted">
                      Up to {t.capacity} guests · {t.type_code}
                    </p>
                    <label>
                      Nightly rate (KZT)
                      <input
                        name="rate"
                        type="number"
                        min="0"
                        max="99999999.99"
                        step="0.01"
                        defaultValue={t.base_rate}
                        required
                        disabled={!canManage}
                      />
                    </label>
                    <label className="checkbox">
                      <input
                        name="active"
                        type="checkbox"
                        defaultChecked={t.is_active}
                        disabled={!canManage}
                      />
                      Available for booking
                    </label>
                    {canManage && (
                      <button className="button secondary" disabled={busy}>
                        Save rate
                      </button>
                    )}
                  </form>
                ))}
              </div>
              <div className="section-title">
                <h2>Physical rooms</h2>
                <span className="muted">{rooms.length} rooms</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Room</th>
                      <th>Room type</th>
                      <th>Condition</th>
                      {canManage && <th>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rooms.map((r) => (
                      <tr key={r.room_id}>
                        <td>
                          <strong>№ {r.room_number}</strong>
                        </td>
                        <td>{r.type_code}</td>
                        <td>
                          <span
                            className={`badge ${r.operational_status === "ready" ? "confirmed" : "cancelled"}`}
                          >
                            {r.operational_status === "ready"
                              ? "Ready"
                              : "Maintenance"}
                          </span>
                        </td>
                        {canManage && (
                          <td>
                            <button
                              disabled={busy}
                              className="text-button"
                              onClick={() =>
                                action(async () => {
                                  await api(`rooms/${r.room_id}`, "PATCH", {
                                    operationalStatus:
                                      r.operational_status === "ready"
                                        ? "maintenance"
                                        : "ready",
                                  });
                                  refresh();
                                  setMessage("Room status updated");
                                })
                              }
                            >
                              {r.operational_status === "ready"
                                ? "Set maintenance"
                                : "Set ready"}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {canManage && (
                <form
                  className="panel inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    action(async () => {
                      await api("rooms", "POST", {
                        roomNumber: newRoom,
                        typeCode: newType,
                      });
                      setNewRoom("");
                      refresh();
                      setMessage("Room added");
                    });
                  }}
                >
                  <label>
                    New room number
                    <input
                      required
                      maxLength={10}
                      placeholder="e.g. 302"
                      value={newRoom}
                      onChange={(e) => setNewRoom(e.target.value)}
                    />
                  </label>
                  <label>
                    Room type
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value)}
                    >
                      {inventory.map((t) => (
                        <option key={t.type_code} value={t.type_code}>
                          {t.type_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button disabled={busy} className="button">
                    Add room
                  </button>
                </form>
              )}
            </>
          )}
          {tab === "quality" && quality && !dataLoading && (
            <>
              <div className="panel">
                <h2>Duplicate contacts</h2>
                <p className="muted">
                  Matching emails may need a manual review. Guest records are
                  not merged automatically.
                </p>
                {quality.duplicates.length ? (
                  quality.duplicates.map((d) => (
                    <p key={d.email}>
                      {d.email} <strong>· {d.count} records</strong>
                    </p>
                  ))
                ) : (
                  <p className="quality-ok">
                    <Check size={18} /> No duplicate emails
                  </p>
                )}
              </div>
              <div className="section-title">
                <h2>Change log</h2>
                <span className="muted">Last 100 events</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Action</th>
                      <th>Record</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quality.audit.map((a) => (
                      <tr key={a.id}>
                        <td>
                          {new Date(a.created_at).toLocaleString("en-GB", {
                            timeZone: "Asia/Almaty",
                          })}
                        </td>
                        <td>{a.action}</td>
                        <td>{a.entity_id}</td>
                        <td>{roles[a.role as keyof typeof roles] || a.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!quality.audit.length && (
                  <div className="empty">No changes yet</div>
                )}
              </div>
            </>
          )}
          {tab === "profile" && !dataLoading && (
            <form
              className="panel profile-form"
              onSubmit={(e) => {
                e.preventDefault();
                action(async () => {
                  await api("profile", "PATCH", { fullName: profileName });
                  setMessage("Profile saved");
                });
              }}
            >
              <label>
                Full name
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                />
              </label>
              <label>
                Account email
                <input value={user?.email || ""} disabled />
              </label>
              <button disabled={busy} className="button">
                Save
              </button>
            </form>
          )}
          <footer>BIS project · Hotel Booking System</footer>
        </main>
      </div>
      {auth && (
        <Dialog
          title={auth === "login" ? "Sign in" : "Create account"}
          onClose={() => {
            if (!busy) {
              setAuth(null);
              setError("");
            }
          }}
        >
          <p className="muted">
            {auth === "login"
              ? "Sign in to view or create bookings."
              : "Register as a guest to book a room."}
          </p>
          <form className="stack" onSubmit={authenticate}>
            {error && (
              <div className="notice error" role="alert">
                {error}
              </div>
            )}
            {auth === "register" && (
              <label>
                Full name
                <input
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                autoComplete="username"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete={
                  auth === "login" ? "current-password" : "new-password"
                }
                required
                minLength={12}
                maxLength={128}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
              />
              <small>At least 12 characters</small>
            </label>
            <button disabled={busy} className="button">
              {busy
                ? "Please wait…"
                : auth === "login"
                  ? "Sign in"
                  : "Create account"}
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              disabled={busy}
              className="text-button"
              onClick={() => {
                setAuth(auth === "login" ? "register" : "login");
                setError("");
              }}
            >
              {auth === "login"
                ? "No account? Register"
                : "Already registered? Sign in"}
            </button>
          </form>
        </Dialog>
      )}
      {selection && (
        <Dialog
          title="Booking details"
          onClose={() => {
            if (!busy) {
              setSelection(null);
              setError("");
            }
          }}
        >
          <form className="stack" onSubmit={book}>
            {error && (
              <div className="notice error" role="alert">
                {error}
              </div>
            )}
            <div className="booking-summary">
              <BedDouble size={28} />
              <div>
                <h3>{selection.type_name}</h3>
                <p>
                  {dateLabel(checkIn)} — {dateLabel(checkOut)} · {count} guests
                </p>
              </div>
            </div>
            {staff && (
              <>
                <label>
                  Guest
                  <select
                    value={guestId}
                    onChange={(e) => setGuestId(e.target.value)}
                  >
                    <option value="">New guest</option>
                    {guests.map((g) => (
                      <option key={g.guest_id} value={g.guest_id}>
                        {g.full_name} · {g.email}
                      </option>
                    ))}
                  </select>
                </label>
                {!guestId && (
                  <>
                    <label>
                      Full name
                      <input
                        required
                        minLength={2}
                        maxLength={100}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                      />
                    </label>
                    <label>
                      Email
                      <input
                        type="email"
                        required
                        maxLength={254}
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                      />
                    </label>
                  </>
                )}
              </>
            )}
            <label>
              Special request <small>Optional · visible to hotel staff</small>
              <textarea
                maxLength={500}
                rows={3}
                value={special}
                onChange={(e) => setSpecial(e.target.value)}
                placeholder="e.g. a quiet room"
              />
            </label>
            <div className="total">
              <span>
                Total for the stay
                <small>{money(selection.base_rate)} / night</small>
              </span>
              <strong>
                {money(
                  Number(selection.base_rate) *
                    Math.round(
                      (Date.parse(checkOut) - Date.parse(checkIn)) / 86400000,
                    ),
                )}
              </strong>
            </div>
            <p className="muted">
              A physical room is assigned when you confirm. No payment is
              collected here.
            </p>
            <button disabled={busy} className="button">
              {busy ? "Confirming…" : "Confirm booking"}
              <Check size={17} />
            </button>
          </form>
        </Dialog>
      )}
      {paymentBooking && (
          <Dialog
              title="Complete payment"
              onClose={() => {
                if (!busy) {
                  setPaymentBooking(null);
                  setError("");
                }
              }}
          >
            <form className="stack" onSubmit={pay}>
              {error && (
                  <div className="notice error" role="alert">
                    {error}
                  </div>
              )}

              <div className="booking-summary">
                <ShieldCheck size={28} />
                <div>
                  <h3>Booking #{paymentBooking.booking_id}</h3>
                  <p>
                    {dateLabel(paymentBooking.check_in)} —{" "}
                    {dateLabel(paymentBooking.check_out)}
                  </p>
                  <strong>
                    {money(paymentBooking.total || 0)}
                  </strong>
                </div>
              </div>

              <div className="section-title">
                <h3>Card information</h3>
              </div>

              <label>
                Cardholder name
                <input
                    type="text"
                    autoComplete="cc-name"
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="John Smith"
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                />
              </label>

              <label>
                Card number
                <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    required
                    placeholder="1234 5678 9012 3456"
                    value={cardNumber}
                    onChange={(e) => {
                      const digits = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 19);

                      setCardNumber(digits);
                    }}
                />
                <small>
                  Enter a valid 13–19 digit card number.
                </small>
              </label>

              <div className="inline-form">
                <label>
                  Expiry date
                  <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      required
                      placeholder="MM/YY"
                      maxLength={5}
                      value={cardExpiry}
                      onChange={(e) => {
                        const digits = e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 4);

                        setCardExpiry(
                            digits.length > 2
                                ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                                : digits,
                        );
                      }}
                  />
                </label>

                <label>
                  CVV
                  <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      required
                      maxLength={4}
                      placeholder="123"
                      value={cardCvv}
                      onChange={(e) =>
                          setCardCvv(
                              e.target.value.replace(/\D/g, "").slice(0, 4),
                          )
                      }
                  />
                </label>
              </div>

              <p className="muted">
                Demonstration payment only. No real card details are
                transmitted or stored.
              </p>

              <button
                  type="submit"
                  className="button"
                  disabled={busy || !cardValid}
              >
                {busy ? "Processing…" : "Confirm payment"}
                <ShieldCheck size={17} />
              </button>
            </form>
          </Dialog>
      )}
      {edit && (
        <Dialog
          title={`Booking ${edit.booking_id}`}
          onClose={() => {
            if (!busy) {
              setEdit(null);
              setError("");
            }
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              action(async () => {
                await api(`bookings/${edit.booking_id}`, "PATCH", {
                  status: edit.status,
                  checkIn: edit.check_in,
                  checkOut: edit.check_out,
                  roomId: edit.room_id,
                  specialRequest: edit.special_request || "",
                });
                setEdit(null);
                refresh();
                setMessage("Booking updated");
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {error}
              </div>
            )}
            <label>
              Check-in
              <input
                type="date"
                required
                value={edit.check_in}
                onChange={(e) => setEdit({ ...edit, check_in: e.target.value })}
              />
            </label>
            <label>
              Check-out
              <input
                type="date"
                required
                min={plusDay(edit.check_in, 1)}
                value={edit.check_out}
                onChange={(e) =>
                  setEdit({ ...edit, check_out: e.target.value })
                }
              />
            </label>
            <label>
              Physical room
              <select
                value={edit.room_id}
                onChange={(e) =>
                  setEdit({ ...edit, room_id: Number(e.target.value) })
                }
              >
                {rooms
                  .filter((r) => r.type_code === edit.type_code)
                  .map((r) => (
                    <option key={r.room_id} value={r.room_id}>
                      № {r.room_number}
                      {r.operational_status === "maintenance"
                        ? " · maintenance"
                        : ""}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={edit.status}
                onChange={(e) => setEdit({ ...edit, status: e.target.value })}
              >
                {Object.entries(statuses).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Special request
              <textarea
                maxLength={500}
                value={edit.special_request || ""}
                onChange={(e) =>
                  setEdit({ ...edit, special_request: e.target.value })
                }
              />
            </label>
            <p className="muted">
              The booked rate of {money(edit.booked_rate)} / night is kept.
              Cancellation and completion are final.
            </p>
            <button className="button" disabled={busy}>
              Save changes
            </button>
          </form>
        </Dialog>
      )}
      {editGuest && (
        <Dialog
          title="Edit guest details"
          onClose={() => {
            if (!busy) {
              setEditGuest(null);
              setError("");
            }
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              action(async () => {
                await api(`guests/${editGuest.guest_id}`, "PATCH", {
                  fullName: editGuest.full_name,
                  email: editGuest.email,
                });
                setEditGuest(null);
                refresh();
                setMessage("Contact details updated");
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {error}
              </div>
            )}
            <label>
              Name
              <input
                required
                minLength={2}
                maxLength={100}
                value={editGuest.full_name}
                onChange={(e) =>
                  setEditGuest({ ...editGuest, full_name: e.target.value })
                }
              />
            </label>
            <label>
              Contact email
              <input
                type="email"
                required
                value={editGuest.email}
                onChange={(e) =>
                  setEditGuest({ ...editGuest, email: e.target.value })
                }
              />
            </label>
            <p className="muted">
              This is the booking contact. The account sign-in email is not
              changed.
            </p>
            <button disabled={busy} className="button">
              Save corrections
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
