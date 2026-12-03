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
import { GuestProfile } from "@/components/hotel/guest-profile";
import { PaymentDialog } from "@/components/hotel/payment-dialog";
import { hotelDateFormatter, isCurrentStay } from "@/lib/stays";
import {
  getNumberLocale,
  languages,
  restoreLanguage,
  setLanguage,
  t,
  tc,
  useLanguage,
} from "@/lib/i18n";
import {
  api,
  bookingStatusLabel,
  cancellationRequestLabel,
  canRequestCancellation,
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
  | "cancellations"
  | "staff"
  | "housekeeping"
  | "search"
  | "bookings"
  | "guests"
  | "inventory"
  | "quality"
  | "profile";
const authTitles = {
  login: "Sign in",
  register: "Create account",
  forgot: "Forgot password",
  verify: "Confirm email and set password",
  reset: "Set a new password",
};
const titles: Record<Tab, string> = {
  cancellations: "Cancellation requests",
  staff: "Staff accounts",
  housekeeping: "Housekeeping",
  search: "Find a room",
  bookings: "Bookings",
  guests: "Guests",
  inventory: "Room inventory",
  quality: "Data quality",
  profile: "My profile",
};
const subtitles: Record<Exclude<Tab, "profile">, string> = {
  cancellations: "Review guest requests to cancel a booking.",
  staff: "Create staff accounts, assign roles and manage access.",
  housekeeping: "Track room cleaning and readiness for arrival.",
  search: "Select dates and the number of guests.",
  bookings: "View bookings and filter arrivals by date.",
  guests: "View and update guest contact details.",
  inventory: "Manage physical rooms and room type rates.",
  quality: "Check duplicate contacts and review changes.",
};
type RoomDetails = {
  description?: string | null;
  size_m2?: number | null;
  bed_type?: string | null;
  view_type?: string | null;
  amenities?: string[] | null;
  photos?: string[] | null;
};
type DetailedRoom = RoomType & RoomDetails;

function RoomGallery({ room }: { room: DetailedRoom }) {
  const [index, setIndex] = useState(0);
  const photos = room.photos?.length ? room.photos : [];
  const current = index % Math.max(photos.length, 1);
  if (!photos.length)
    return (
      <div className="room-photo-empty">
        <BedDouble size={40} />
        <span>{t("Room photos unavailable")}</span>
      </div>
    );
  return (
    <div className="room-gallery">
      <img
        src={photos[current]}
        alt={t("{type} — photo {number}", {
          type: room.type_name,
          number: current + 1,
        })}
        className="room-photo"
        loading="lazy"
      />
      {photos.length > 1 && (
        <div
          className="gallery-controls"
        >
          <button
            type="button"
            className="button secondary small"
            aria-label={t("Previous photo")}
            onClick={() =>
              setIndex((current + photos.length - 1) % photos.length)
            }
          >
            ‹
          </button>
          <small>
            {current + 1} / {photos.length}
          </small>
          <button
            type="button"
            className="button secondary small"
            aria-label={t("Next photo")}
            onClick={() => setIndex((current + 1) % photos.length)}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

function RoomFacts({
  room,
  full = false,
}: {
  room: DetailedRoom;
  full?: boolean;
}) {
  const facts = [
    room.size_m2 ? `${room.size_m2} m²` : null,
    room.bed_type,
    room.view_type,
  ].filter(Boolean);
  const amenities = full
    ? (room.amenities ?? [])
    : (room.amenities ?? []).slice(0, 4);
  return (
    <div className="room-facts">
      <div className="room-fact-row">
        {facts.map((fact, i) => (
          <span
            key={i}
            className="room-fact"
          >
            {fact}
          </span>
        ))}
      </div>
      <div className="room-fact-row">
        {amenities.map((item) => (
          <span
            key={item}
            className="room-amenity"
          >
            <Check size={14} />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

type Category = Pick<RoomType, "type_code" | "type_name">;
type SearchResult =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "success"; types: DetailedRoom[] };
function plusDay(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return Number.isNaN(d.valueOf()) ? "" : d.toISOString().slice(0, 10);
}
export default function HotelPage() {
  const language = useLanguage();
  useEffect(() => {
    restoreLanguage();
  }, []);
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [today, setToday] = useState(""),
    [hotelTimeZone, setHotelTimeZone] = useState("");
  const [tab, setTab] = useState<Tab>("search"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [auth, setAuth] = useState<keyof typeof authTitles | null>(null),
    [authEmail, setAuthEmail] = useState(""),
    [authPassword, setAuthPassword] = useState(""),
    [emailToken, setEmailToken] = useState(""),
    [confirmPassword, setConfirmPassword] = useState(""),
    [authName, setAuthName] = useState("");
  const [checkIn, setCheckIn] = useState(""),
    [checkOut, setCheckOut] = useState(""),
    [count, setCount] = useState("2");
  const [searchResult, setSearchResult] = useState<SearchResult>({
    status: "idle",
  });
  const searchRequest = useRef(0);
  const [categories, setCategories] = useState<Category[]>([]),
    [category, setCategory] = useState(""),
    [maxPrice, setMaxPrice] = useState(""),
    [priceOrder, setPriceOrder] = useState("default");
  const [selection, setSelection] = useState<DetailedRoom | null>(null),
    [special, setSpecial] = useState(""),
    [guestId, setGuestId] = useState(""),
    [guestName, setGuestName] = useState(""),
    [guestEmail, setGuestEmail] = useState("");
  const [details, setDetails] = useState<DetailedRoom | null>(null);
  type CancellationRow = Pick<
    Booking,
    "booking_id" | "room_number" | "full_name" | "check_in" | "check_out"
  >;
  const [requests, setRequests] = useState<CancellationRow[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]),
    [arrival, setArrival] = useState(""),
    [rooms, setRooms] = useState<Room[]>([]),
    [inventory, setInventory] = useState<RoomType[]>([]),
    [guests, setGuests] = useState<Guest[]>([]),
    [quality, setQuality] = useState<Quality | null>(null);
  const [edit, setEdit] = useState<Booking | null>(null),
    [paymentBooking, setPaymentBooking] = useState<Booking | null>(null),
    [cancellationRequest, setCancellationRequest] = useState<Booking | null>(
      null,
    ),
    [pendingCancellation, setPendingCancellation] = useState<Booking | null>(
      null,
    ),
    [editGuest, setEditGuest] = useState<Guest | null>(null),
    [newRoom, setNewRoom] = useState(""),
    [newType, setNewType] = useState("STD");
  const [dataLoading, setDataLoading] = useState(false),
    [revision, setRevision] = useState(0);
  const requestRef = useRef<{ payload: string; key: string } | null>(null);
  const staff = user && user.role !== "guest";
  const canManage = !!user && ["admin", "manager"].includes(user.role);
  const canReceive =
    !!user && ["admin", "manager", "reception"].includes(user.role);
  const canBook =
    !user || ["admin", "guest", "reception", "manager"].includes(user.role);
  const searched = searchResult.status === "success";
  const searching = searchResult.status === "loading";
  const types = searchResult.status === "success" ? searchResult.types : [];
  const priceLimit = maxPrice === "" ? Infinity : Number(maxPrice);
  const invalidPrice =
    maxPrice !== "" && (!Number.isFinite(priceLimit) || priceLimit < 0);
  const visibleTypes = types.filter(
    (type) =>
      (!category || type.type_code === category) &&
      (invalidPrice || Number(type.base_rate) <= priceLimit),
  );
  if (priceOrder !== "default") {
    const direction = priceOrder === "asc" ? 1 : -1;
    visibleTypes.sort(
      (a, b) => direction * (Number(a.base_rate) - Number(b.base_rate)),
    );
  }
  function resetFilters() {
    setCategory("");
    setMaxPrice("");
    setPriceOrder("default");
  }
  const refresh = () => setRevision((n) => n + 1);
  function navigate(nextTab: Tab) {
    setTab(nextTab);
    setError("");
    setMessage("");
  }
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Connection error"));
    } finally {
      setBusy(false);
    }
  }
  function reviewCancellation(id: string, decision: "approved" | "rejected") {
    return action(async () => {
      await api("cancellations/" + id, "PATCH", { decision });
      setRequests((current) =>
        current.filter((request) => request.booking_id !== id),
      );
      setMessage(
        decision === "approved"
          ? t("Cancellation approved. Booking cancelled.")
          : t("Request declined. Booking retained."),
      );
    });
  }
  async function session() {
    const data = await api<{
      user: User | null;
      today: string;
      hotelTimeZone: string;
    }>("session");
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
    setHotelTimeZone(data.hotelTimeZone);
    setCheckIn((v) => v || data.today);
    setCheckOut((v) => v || plusDay(data.today, 1));
    setReady(true);
    return data.user;
  }
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const flow = fragment.get("action");
    if (flow === "verify" || flow === "reset") {
      setEmailToken(fragment.get("token") || "");
      setAuth(flow);
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
    session().catch(() => {
      setError(
        t("Cannot connect to the server. Make sure the database is running."),
      );
      setReady(true);
    });
  }, []);
  useEffect(() => {
    if (!hotelTimeZone) return;
    const format = hotelDateFormatter(hotelTimeZone);
    let timer: number | undefined;

    function updateDay() {
      const now = new Date();
      setToday(format.format(now));
      window.clearTimeout(timer);
      timer = window.setTimeout(updateDay, 60_000 - (now.getTime() % 60_000));
    }

    updateDay();
    window.addEventListener("focus", updateDay);
    document.addEventListener("visibilitychange", updateDay);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", updateDay);
      document.removeEventListener("visibilitychange", updateDay);
    };
  }, [hotelTimeZone]);
  useEffect(() => {
    if (!user || tab === "profile") return;
    let active = true;
    setDataLoading(true);
    setError("");
    async function load() {
      if (tab === "cancellations") {
        const d = await api<{ requests: CancellationRow[] }>("cancellations");
        if (active) setRequests(d.requests);
      }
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
    const request = ++searchRequest.current;
    setSearchResult({ status: "loading" });
    setError("");
    setMessage("");
    try {
      const d = await api<{ types: DetailedRoom[] }>(
        `availability?checkIn=${checkIn}&checkOut=${checkOut}&guests=${count}`,
      );
      if (request !== searchRequest.current) return;
      setSearchResult({ status: "success", types: d.types });
      setCategories((known) => {
        const categoriesByCode = new Map(
          known.map((type) => [type.type_code, type]),
        );
        for (const { type_code, type_name } of d.types)
          categoriesByCode.set(type_code, { type_code, type_name });
        return [...categoriesByCode.values()];
      });
    } catch (e) {
      if (request === searchRequest.current)
        setSearchResult({
          status: "error",
          message: e instanceof Error ? e.message : "Connection error",
        });
    }
  }
  function changeStay(update: () => void) {
    searchRequest.current++;
    update();
    setSearchResult({ status: "idle" });
    setSelection(null);
  }
  async function authenticate(e: FormEvent) {
    e.preventDefault();
    await action(async () => {
      if (auth === "verify" || auth === "reset") {
        if (authPassword !== confirmPassword)
          throw new Error(t("The passwords do not match."));
        await api(auth, "POST", { token: emailToken, password: authPassword });
        setEmailToken("");
        setConfirmPassword("");
        setAuthPassword("");
        const person = await session();
        if (!person) setTab("search");
        setAuth(null);
        setMessage(
          auth === "verify"
            ? t("Email confirmed. You can now sign in.")
            : t("Password changed. Sign in with your new password."),
        );
        return;
      }
      if (auth === "register" || auth === "forgot") {
        await api(
          auth === "register" ? "register" : "forgot-password",
          "POST",
          auth === "register"
            ? { email: authEmail, fullName: authName }
            : { email: authEmail },
        );
        setAuth(null);
        setMessage(
          auth === "register"
            ? t(
                "If this address is available for registration, check your email to confirm it and set a password. To request another link, register again after one minute.",
              )
            : t(
                "If this address has an active account, check your email for a password reset link.",
              ),
        );
        return;
      }
      await api("login", "POST", {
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
      setMessage(t("Signed in successfully"));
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
      setSearchResult({ status: "idle" });
      refresh();
      setMessage(
        t(
          result.booking.status === "pending"
            ? "Awaiting payment: {id}"
            : result.existing
              ? "Existing booking found: {id}"
              : "Booking confirmed: {id}",
          { id: result.booking.booking_id },
        ),
      );
      requestRef.current = null;
    });
  }
  const nav: { id: Tab; label: string; icon: typeof Search; show: boolean }[] =
    [
      {
        id: "staff",
        label: t("Staff accounts"),
        icon: Users,
        show: user?.role === "admin",
      },
      {
        id: "housekeeping",
        label: t("Housekeeping"),
        icon: DoorOpen,
        show:
          !!user &&
          ["admin", "manager", "reception", "housekeeping"].includes(user.role),
      },
      { id: "search", label: t("Search rooms"), icon: Search, show: !!canBook },
      {
        id: "bookings",
        label: staff ? t("Bookings") : t("My bookings"),
        icon: CalendarDays,
        show: !!user && user.role !== "steward",
      },
      {
        id: "guests",
        label: t("Guests"),
        icon: Users,
        show:
          !!user &&
          ["admin", "reception", "manager", "steward"].includes(user.role),
      },
      {
        id: "inventory",
        label: t("Rooms and rates"),
        icon: DoorOpen,
        show: !!user && ["admin", "reception", "manager"].includes(user.role),
      },
      {
        id: "quality",
        label: t("Data quality"),
        icon: ShieldCheck,
        show: !!user && ["admin", "manager", "steward"].includes(user.role),
      },
      {
        id: "cancellations",
        label: t(titles.cancellations),
        icon: CalendarDays,
        show: user?.role === "reception",
      },
      {
        id: "profile",
        label: t("My profile"),
        icon: UserRound,
        show: !!user,
      },
    ];
  const passwordButton = (
    <button
      className="button secondary"
      type="button"
      disabled={busy}
      onClick={() =>
        action(async () => {
          await api("profile/password", "POST");
          setMessage(t("Check your account email for a password change link."));
        })
      }
    >
      {t("Email me a password change link")}
    </button>
  );
  return (
    <div className={`app-shell ${staff ? "staff-shell" : "guest-shell"}`}>
      <aside className="sidebar">
        <a className="brand" href="/">
          <BedDouble size={28} aria-hidden="true" />
          <span>
            {t("Hotel Booking System")}
            <small>{t("Comfort in every stay")}</small>
          </span>
        </a>
        <nav aria-label={t("Main navigation")}>
          {nav
            .filter((n) => n.show)
            .map((n) => (
              <button
                key={n.id}
                className={tab === n.id ? "nav-item active" : "nav-item"}
                aria-current={tab === n.id ? "page" : undefined}
                onClick={() => navigate(n.id)}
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
            BIS <span>/</span> {staff ? t("Staff area") : t("Room booking")}
          </span>
          <div className="topbar-actions">
            <div
              className="language-switch"
              role="group"
              aria-label={t("Language")}
            >
              {languages.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  lang={l.code}
                  title={l.name}
                  aria-pressed={language === l.code}
                  className={language === l.code ? "active" : undefined}
                  onClick={() => setLanguage(l.code)}
                >
                  {l.label}
                </button>
              ))}
            </div>
            {user ? (
              <div className="account">
                <span>
                  <strong>{t(roles[user.role])}</strong>
                  <small>{user.email}</small>
                </span>
                <button
                  className="icon-button"
                  aria-label={t("Sign out")}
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
                {t("Sign in")} <ArrowRight size={15} />
              </button>
            )}
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <h1>
                {tab === "bookings" && !staff
                  ? t("My bookings")
                  : t(titles[tab])}
              </h1>
              {tab !== "profile" && (
                <p className="muted">{t(subtitles[tab])}</p>
              )}
            </div>
            {tab !== "profile" && (
              <span className="date-chip">
                <CalendarDays size={16} />
                {today ? dateLabel(today) : t("Connecting…")}
              </span>
            )}
          </div>
          {error && (
            <div role="alert" className="notice error">
              {t(error)}
            </div>
          )}
          {message && (
            <div role="status" className="notice success">
              <Check size={18} />
              {t(message)}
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
              {!staff && (
                <section className="stay-hero">
                  <div>
                    <span className="stay-eyebrow">{t("YOUR NEXT STAY")}</span>
                    <h2>{t("Find your perfect stay.")}</h2>
                    <p>
                      {t("Discover a comfortable room for your next visit.")}
                    </p>
                  </div>
                  <BedDouble size={64} aria-hidden="true" />
                </section>
              )}
              <form
                className="search-bar"
                aria-label={t("Room search")}
                onSubmit={search}
              >
                <label>
                  {t("Check-in")}
                  <input
                    type="date"
                    required
                    min={today}
                    value={checkIn}
                    onChange={(e) =>
                      changeStay(() => {
                        setCheckIn(e.target.value);
                        if (e.target.value >= checkOut)
                          setCheckOut(plusDay(e.target.value, 1));
                      })
                    }
                  />
                </label>
                <label>
                  {t("Check-out")}
                  <input
                    type="date"
                    required
                    min={checkIn ? plusDay(checkIn, 1) : today}
                    value={checkOut}
                    onChange={(e) =>
                      changeStay(() => setCheckOut(e.target.value))
                    }
                  />
                </label>
                <label>
                  {t("Guests")}
                  <select
                    value={count}
                    onChange={(e) => changeStay(() => setCount(e.target.value))}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {tc(n, "{count} guest", "{count} guests")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Room type")}
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">{t("All room types")}</option>
                    {categories.map((type) => (
                      <option key={type.type_code} value={type.type_code}>
                        {type.type_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Max price (₸/night)")}
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    aria-invalid={invalidPrice}
                    aria-describedby={
                      invalidPrice ? "price-limit-error" : undefined
                    }
                  />
                </label>
                <label>
                  {t("Sort by")}
                  <select
                    value={priceOrder}
                    onChange={(e) => setPriceOrder(e.target.value)}
                  >
                    <option value="default">{t("Default order")}</option>
                    <option value="asc">{t("Price: low to high")}</option>
                    <option value="desc">{t("Price: high to low")}</option>
                  </select>
                </label>
                <button
                  className="button search-submit"
                  disabled={busy || searching || !today}
                >
                  <Search size={18} />
                  {searching ? t("Searching…") : t("Search rooms")}
                </button>
                <div className="search-filter-actions">
                  {invalidPrice && (
                    <p id="price-limit-error" role="alert">
                      {t("Enter a price of 0 KZT or more.")}
                    </p>
                  )}
                  <button
                    className="text-button"
                    type="button"
                    onClick={resetFilters}
                  >
                    {t("Reset filters")}
                  </button>
                </div>
              </form>
              {searched && (
                <div className="section-title">
                  <h2>{t("Available rooms")}</h2>
                  <span className="muted">
                    {dateLabel(checkIn)} — {dateLabel(checkOut)}
                  </span>
                </div>
              )}
              {searchResult.status === "loading" ? (
                <p role="status" className="muted">
                  {t("Checking availability…")}
                </p>
              ) : searchResult.status === "error" ? (
                <div role="alert" className="notice error">
                  {searchResult.message}
                </div>
              ) : searched && types.length === 0 ? (
                <div className="empty">
                  <BedDouble />
                  <h3>{t("No rooms available for these dates")}</h3>
                  <p>{t("Try different dates or fewer guests.")}</p>
                </div>
              ) : searched && visibleTypes.length === 0 ? (
                <div className="empty">
                  <h3>{t("No available rooms match your filters")}</h3>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={resetFilters}
                  >
                    {t("Reset filters")}
                  </button>
                </div>
              ) : searched ? (
                <div className="room-grid">
                  {visibleTypes.map((type) => (
                    <article className="room-card" key={type.type_code}>
                      <RoomGallery room={type} />
                      <div className="room-body">
                        <div className="room-title">
                          <h3>{type.type_name}</h3>
                          <span>
                            <Users size={15} />{" "}
                            {t("up to {count}", { count: type.capacity })}
                          </span>
                        </div>
                        <p>
                          {type.description ||
                            t("{type} for up to {count} guests.", {
                              type: type.type_name,
                              count: type.capacity,
                            })}
                        </p>
                        <RoomFacts room={type} />
                        <button
                          type="button"
                          className="text-button details-link"
                          onClick={() => setDetails(type)}
                        >
                          {t("View Details")} <ChevronRight size={15} />
                        </button>
                        <div className="price">
                          {money(type.base_rate)} <small>{t("/ night")}</small>
                        </div>
                        <div className="room-footer">
                          <span className="availability">
                            {tc(
                              type.available,
                              "{count} available",
                              "{count} available",
                            )}
                          </span>
                          <button
                            className="button small"
                            disabled={busy}
                            onClick={() => {
                              if (!user) {
                                setAuth("login");
                                return;
                              }
                              setSelection(type);
                              setSpecial("");
                            }}
                          >
                            {t("Book room")} <ArrowRight size={15} />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </>
          )}
          {dataLoading && tab !== "search" && tab !== "profile" && (
            <p role="status" className="muted">
              {t("Loading…")}
            </p>
          )}
          {tab === "cancellations" &&
            user?.role === "reception" &&
            !dataLoading && (
              <>
                <button
                  className="button secondary small"
                  disabled={busy}
                  onClick={refresh}
                >
                  {t("Refresh requests")}
                </button>
                {requests.length === 0 ? (
                  <p className="muted">{t("No requests awaiting review.")}</p>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{t("Booking / room")}</th>
                          <th>{t("Guest")}</th>
                          <th>{t("Stay")}</th>
                          <th>{t("Decision")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests.map((b) => (
                          <tr key={b.booking_id}>
                            <td>
                              <strong>№ {b.room_number}</strong>
                              <small>{b.booking_id}</small>
                            </td>
                            <td>{b.full_name}</td>
                            <td>
                              {b.check_in} — {b.check_out}
                            </td>
                            <td>
                              <div className="profile-actions">
                                {(["approved", "rejected"] as const).map(
                                  (decision) => (
                                    <button
                                      key={decision}
                                      className={
                                        decision === "approved"
                                          ? "button small"
                                          : "button small secondary"
                                      }
                                      disabled={busy}
                                      onClick={() =>
                                        reviewCancellation(
                                          b.booking_id,
                                          decision,
                                        )
                                      }
                                    >
                                      {decision === "approved"
                                        ? t("Approve")
                                        : t("Decline")}
                                    </button>
                                  ),
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          {tab === "bookings" && !dataLoading && (
            <>
              <div className="toolbar">
                <div>
                  <h2 id="my-bookings">
                    {user?.role === "guest"
                      ? t("Your bookings")
                      : t("Bookings list")}
                  </h2>
                  <p className="muted">
                    {tc(bookings.length, "{count} record", "{count} records")}
                    {user?.role === "housekeeping"
                      ? t(" · Guest contact details are hidden")
                      : ""}
                  </p>
                </div>
                <label>
                  {t("Arrivals on")}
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
                    {t("All dates")}
                  </button>
                )}
              </div>
              {bookings.length === 0 ? (
                <div className="empty">
                  <CalendarDays />
                  <h3>{t("No bookings yet")}</h3>
                  <p>
                    {arrival
                      ? t("No arrivals on this date.")
                      : t("Your bookings will appear here.")}
                  </p>
                </div>
              ) : !staff && !!user ? (
                <div className="guest-booking-grid">
                  {bookings.map((b) => (
                    <article
                      className="guest-booking-card panel"
                      key={b.booking_id}
                    >
                      <div className="booking-card-head">
                        <h3>{b.type_name || t("Stay")}</h3>
                        <span className={`badge ${b.status}`}>
                          {bookingStatusLabel(b)}
                        </span>
                      </div>
                      <small className="booking-id">
                        {t("Booking {id}", { id: b.booking_id })}
                      </small>
                      {b.room_number && isCurrentStay(b, today) && (
                        <p>{t("Room № {number}", { number: b.room_number })}</p>
                      )}
                      <dl className="profile-details stay-details">
                        <div>
                          <dt>{t("Check-in")}</dt>
                          <dd>{dateLabel(b.check_in, true)}</dd>
                        </div>
                        <div>
                          <dt>{t("Check-out")}</dt>
                          <dd>{dateLabel(b.check_out, true)}</dd>
                        </div>
                        <div>
                          <dt>{t("Guest")}</dt>
                          <dd>
                            {b.full_name}
                            <small>{b.email}</small>
                          </dd>
                        </div>
                        <div>
                          <dt>{t("Total")}</dt>
                          <dd>
                            {money(b.total || 0)}
                            <small>
                              {money(b.booked_rate)} {t("/ night")}
                            </small>
                          </dd>
                        </div>
                      </dl>
                      <p className="booking-id">
                        {t("Special request:")} {b.special_request || "—"}
                      </p>
                      <div className="profile-actions booking-card-actions">
                        {b.status === "pending" && (
                          <button
                            className="button"
                            disabled={busy}
                            onClick={() => setPaymentBooking(b)}
                          >
                            {t("Pay")}
                          </button>
                        )}
                        {b.cancellation_status ? (
                          <small>
                            {t("Cancellation request:")}{" "}
                            {cancellationRequestLabel(b)}
                          </small>
                        ) : (
                          canRequestCancellation(b) && (
                            <button
                              className="button secondary"
                              disabled={busy}
                              onClick={() => {
                                setError("");
                                setCancellationRequest(b);
                              }}
                            >
                              {t("Request cancellation")}
                            </button>
                          )
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="table-wrap booking-table">
                  <table>
                    <thead>
                      <tr>
                        <th>{t("Booking / room")}</th>
                        {user?.role !== "housekeeping" && <th>{t("Guest")}</th>}
                        <th>{t("Stay")}</th>
                        {user?.role !== "housekeeping" && <th>{t("Price")}</th>}
                        <th>{t("Status")}</th>
                        <th>{t("Special request")}</th>
                        {(canManage || user?.role === "guest") && (
                          <th>{t("Actions")}</th>
                        )}
                        {canReceive && <th>{t("Reception")}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => (
                        <tr key={b.booking_id}>
                          <td>
                            {b.room_number &&
                            (staff || isCurrentStay(b, today)) ? (
                              <>
                                <strong>№ {b.room_number}</strong>
                                <small>{b.booking_id}</small>
                              </>
                            ) : (
                              <strong>{b.booking_id}</strong>
                            )}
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
                              {b.check_in.slice(0, 4)} ·{" "}
                              {b.type_name || t("Stay")}
                            </small>
                          </td>
                          {user?.role !== "housekeeping" && (
                            <td>
                              <strong>{money(b.total || 0)}</strong>
                              <small>
                                {money(b.booked_rate)} {t("/ night")}
                              </small>
                            </td>
                          )}
                          <td>
                            <span className={`badge ${b.status}`}>
                              {bookingStatusLabel(b)}
                            </span>
                          </td>
                          <td className="request-cell">
                            {b.special_request || "—"}
                          </td>
                          {(canManage || user?.role === "guest") && (
                            <td>
                              {user?.role === "guest" &&
                                b.status === "pending" && (
                                  <button
                                    className="button small"
                                    disabled={busy}
                                    onClick={() => setPaymentBooking(b)}
                                  >
                                    {t("Pay now")}
                                  </button>
                                )}
                              {user?.role === "guest" &&
                                (b.cancellation_status ? (
                                  <small>
                                    {t("Cancellation request:")}{" "}
                                    {cancellationRequestLabel(b)}
                                  </small>
                                ) : (
                                  canRequestCancellation(b) && (
                                    <button
                                      className="text-button"
                                      disabled={busy}
                                      onClick={() => {
                                        setError("");
                                        setCancellationRequest(b);
                                      }}
                                    >
                                      {t("Request cancellation")}
                                    </button>
                                  )
                                ))}
                              {canManage && b.status === "pending" && (
                                <button
                                  className="text-button"
                                  disabled={busy}
                                  onClick={() => setPendingCancellation(b)}
                                >
                                  {t("Cancel booking")}
                                </button>
                              )}
                              {canManage && b.status !== "pending" && (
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
                                  {t("Edit")}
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
                                          ? t(
                                              "Guest checked out; room needs cleaning",
                                            )
                                          : t("Guest checked in"),
                                      );
                                    })
                                  }
                                >
                                  {b.checked_in_at
                                    ? t("Check out")
                                    : t("Check in")}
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
                    <th>{t("Guest")}</th>
                    <th>{t("Contact email")}</th>
                    <th>ID</th>
                    <th>{t("Actions")}</th>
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
                            {t("Edit")}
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
                                  t(
                                    "Data steward can correct this guest for the next 24 hours",
                                  ),
                                );
                              })
                            }
                          >
                            {g.correction_allowed
                              ? t("Permission active")
                              : t("Authorize corrections")}
                          </button>
                        )}
                        {user?.role === "steward" && !g.correction_allowed && (
                          <small>{t("Manager permission required")}</small>
                        )}
                        {user?.role === "reception" && (
                          <span className="muted">{t("View only")}</span>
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
                <h2>{t("Room types and rates")}</h2>
                <span className="muted">
                  {t("Rate changes apply to new bookings")}
                </span>
              </div>
              <div className="rate-grid">
                {inventory.map((rt) => (
                  <form
                    className="panel"
                    key={rt.type_code}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      action(async () => {
                        await api(`room-types/${rt.type_code}`, "PATCH", {
                          baseRate: Number(form.get("rate")),
                          isActive: form.get("active") === "on",
                        });
                        refresh();
                        setMessage(t("Rate updated"));
                      });
                    }}
                  >
                    <h3>{rt.type_name}</h3>
                    <p className="muted">
                      {tc(
                        rt.capacity,
                        "Up to {count} guest",
                        "Up to {count} guests",
                      )}{" "}
                      · {rt.type_code}
                    </p>
                    <label>
                      {t("Nightly rate (KZT)")}
                      <input
                        name="rate"
                        type="number"
                        min="0"
                        max="99999999.99"
                        step="0.01"
                        defaultValue={rt.base_rate}
                        required
                        disabled={!canManage}
                      />
                    </label>
                    <label className="checkbox">
                      <input
                        name="active"
                        type="checkbox"
                        defaultChecked={rt.is_active}
                        disabled={!canManage}
                      />
                      {t("Available for booking")}
                    </label>
                    {canManage && (
                      <button className="button secondary" disabled={busy}>
                        {t("Save rate")}
                      </button>
                    )}
                  </form>
                ))}
              </div>
              <div className="section-title">
                <h2>{t("Physical rooms")}</h2>
                <span className="muted">
                  {tc(rooms.length, "{count} room", "{count} rooms")}
                </span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t("Room")}</th>
                      <th>{t("Room type")}</th>
                      <th>{t("Condition")}</th>
                      {canManage && <th>{t("Action")}</th>}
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
                              ? t("Ready")
                              : t("Maintenance")}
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
                                  setMessage(t("Room status updated"));
                                })
                              }
                            >
                              {r.operational_status === "ready"
                                ? t("Set maintenance")
                                : t("Set ready")}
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
                      setMessage(t("Room added"));
                    });
                  }}
                >
                  <label>
                    {t("New room number")}
                    <input
                      required
                      maxLength={10}
                      placeholder="e.g. 302"
                      value={newRoom}
                      onChange={(e) => setNewRoom(e.target.value)}
                    />
                  </label>
                  <label>
                    {t("Room type")}
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value)}
                    >
                      {inventory.map((rt) => (
                        <option key={rt.type_code} value={rt.type_code}>
                          {rt.type_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button disabled={busy} className="button">
                    {t("Add room")}
                  </button>
                </form>
              )}
            </>
          )}
          {tab === "quality" && quality && !dataLoading && (
            <>
              <div className="panel">
                <h2>{t("Duplicate contacts")}</h2>
                <p className="muted">
                  {t(
                    "Matching emails may need a manual review. Guest records are not merged automatically.",
                  )}
                </p>
                {quality.duplicates.length ? (
                  quality.duplicates.map((d) => (
                    <p key={d.email}>
                      {d.email}{" "}
                      <strong>
                        · {tc(d.count, "{count} record", "{count} records")}
                      </strong>
                    </p>
                  ))
                ) : (
                  <p className="quality-ok">
                    <Check size={18} /> {t("No duplicate emails")}
                  </p>
                )}
              </div>
              <div className="section-title">
                <h2>{t("Change log")}</h2>
                <span className="muted">{t("Last 100 events")}</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t("Time")}</th>
                      <th>{t("Action")}</th>
                      <th>{t("Record")}</th>
                      <th>{t("Role")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quality.audit.map((a) => (
                      <tr key={a.id}>
                        <td>
                          {new Date(a.created_at).toLocaleString(
                            getNumberLocale(),
                            {
                              timeZone: "Asia/Almaty",
                            },
                          )}
                        </td>
                        <td>{a.action}</td>
                        <td>{a.entity_id}</td>
                        <td>
                          {roles[a.role as keyof typeof roles]
                            ? t(roles[a.role as keyof typeof roles])
                            : a.role}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!quality.audit.length && (
                  <div className="empty">{t("No changes yet")}</div>
                )}
              </div>
            </>
          )}
          {tab === "profile" && user?.role === "guest" && (
            <GuestProfile
              key={user.account_id}
              email={user.email}
              today={today}
              passwordButton={passwordButton}
              onViewBookings={() => {
                setArrival("");
                navigate("bookings");
              }}
              onFindRoom={() => navigate("search")}
            />
          )}
          {tab === "profile" && user && user.role !== "guest" && (
            <section className="panel profile-form staff-profile">
              <div className="profile-banner">
                <span className="profile-avatar">
                  <UserRound size={28} />
                </span>
                <div>
                  <h2>{t(roles[user.role])}</h2>
                  <p>{t("Staff account")}</p>
                </div>
              </div>
              <dl className="profile-details">
                <div>
                  <dt>{t("Account email")}</dt>
                  <dd>{user.email}</dd>
                </div>
                <div>
                  <dt>{t("Role")}</dt>
                  <dd>{t(roles[user.role])}</dd>
                </div>
              </dl>
              <div className="profile-actions">{passwordButton}</div>
              <h3>{t("Work shortcuts")}</h3>
              <div className="profile-shortcuts">
                {nav
                  .filter((n) => n.show && n.id !== "profile")
                  .map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      className="button secondary"
                      onClick={() => navigate(n.id)}
                    >
                      <n.icon size={18} />
                      {n.label}
                      <ChevronRight size={16} />
                    </button>
                  ))}
              </div>
            </section>
          )}
          <footer>{t("BIS project · Hotel Booking System")}</footer>
        </main>
      </div>
      {auth && (
        <Dialog
          title={t(authTitles[auth])}
          onClose={() => {
            if (!busy) {
              setAuth(null);
              setAuthPassword("");
              setConfirmPassword("");
              setEmailToken("");
              setError("");
            }
          }}
        >
          <p className="muted">
            {auth === "login"
              ? t("Sign in to view or create bookings.")
              : auth === "register"
                ? t(
                    "We’ll email you a link to finish creating your guest account.",
                  )
                : auth === "forgot"
                  ? t("Enter your account email to request a password reset.")
                  : t("Choose a password for your hotel account.")}
          </p>
          <form className="stack" onSubmit={authenticate}>
            {error && (
              <div className="notice error" role="alert">
                {t(error)}
              </div>
            )}
            {auth === "register" && (
              <label>
                {t("Full name")}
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
            {(auth === "login" || auth === "register" || auth === "forgot") && (
              <label>
                {t("Email")}
                <input
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
              </label>
            )}
            {(auth === "login" || auth === "verify" || auth === "reset") && (
              <label>
                {auth === "login" ? t("Password") : t("New password")}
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
                <small>{t("At least 12 characters")}</small>
              </label>
            )}
            {(auth === "verify" || auth === "reset") && (
              <label>
                {t("Confirm new password")}
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>
            )}
            <button disabled={busy} className="button">
              {busy
                ? t("Please wait…")
                : auth === "forgot"
                  ? t("Send reset link")
                  : t(authTitles[auth])}
              <ArrowRight size={17} />
            </button>
            {auth === "login" && (
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={() => {
                  setAuth("forgot");
                  setAuthPassword("");
                  setError("");
                }}
              >
                {t("Forgot password?")}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className="text-button"
              onClick={() => {
                setAuth(auth === "login" ? "register" : "login");
                setAuthPassword("");
                setConfirmPassword("");
                setEmailToken("");
                setError("");
              }}
            >
              {auth === "login"
                ? t("No account? Register")
                : t("Already registered? Sign in")}
            </button>
          </form>
        </Dialog>
      )}
      {details && (
        <Dialog title={details.type_name} onClose={() => setDetails(null)}>
          <div className="stack">
            <RoomGallery key={details.type_code} room={details} />
            <p>
              {details.description ||
                t("{type} for up to {count} guests.", {
                  type: details.type_name,
                  count: details.capacity,
                })}
            </p>
            <p>
              <Users size={16} />{" "}
              {tc(
                details.capacity,
                "Up to {count} guest",
                "Up to {count} guests",
              )}
            </p>
            <h3>{t("Room facilities")}</h3>
            <RoomFacts room={details} full />
            <div className="price">
              {money(details.base_rate)} <small>{t("/ night")}</small>
            </div>
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                setDetails(null);
                if (!user) {
                  setAuth("login");
                  return;
                }
                setSelection(details);
                setSpecial("");
              }}
            >
              {t("Select room")} <ArrowRight size={15} />
            </button>
          </div>
        </Dialog>
      )}
      {selection && (
        <Dialog
          title={t("Booking details")}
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
                {t(error)}
              </div>
            )}
            <RoomGallery key={selection.type_code} room={selection} />
            <RoomFacts room={selection} />
            <div className="booking-summary">
              <BedDouble size={28} />
              <div>
                <h3>{selection.type_name}</h3>
                <p>
                  {dateLabel(checkIn)} — {dateLabel(checkOut)} ·{" "}
                  {tc(Number(count), "{count} guest", "{count} guests")}
                </p>
              </div>
            </div>
            {staff && (
              <>
                <label>
                  {t("Guest")}
                  <select
                    value={guestId}
                    onChange={(e) => setGuestId(e.target.value)}
                  >
                    <option value="">{t("New guest")}</option>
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
                      {t("Full name")}
                      <input
                        required
                        minLength={2}
                        maxLength={100}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                      />
                    </label>
                    <label>
                      {t("Email")}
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
              {t("Special request")}{" "}
              <small>{t("Optional · visible to hotel staff")}</small>
              <textarea
                maxLength={500}
                rows={3}
                value={special}
                onChange={(e) => setSpecial(e.target.value)}
                placeholder={t("e.g. a quiet room")}
              />
            </label>
            <div className="total">
              <span>
                {t("Estimated total for the stay")}
                <small>
                  {money(selection.base_rate)} {t("/ night")}
                </small>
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
              {user?.role === "guest"
                ? t(
                    "The room is reserved when you book. Continue to demo payment from My bookings.",
                  )
                : t("A physical room is assigned when you confirm.")}
            </p>
            <button disabled={busy} className="button">
              {busy
                ? t("Booking…")
                : user?.role === "guest"
                  ? t("Book room")
                  : t("Confirm booking")}
              <Check size={17} />
            </button>
          </form>
        </Dialog>
      )}
      {paymentBooking && (
        <PaymentDialog
          booking={paymentBooking}
          onClose={() => setPaymentBooking(null)}
        />
      )}
      {cancellationRequest && (
        <Dialog
          title={t("Request cancellation")}
          onClose={() => {
            if (!busy) {
              setCancellationRequest(null);
              setError("");
            }
          }}
        >
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              void action(async () => {
                await api(
                  `cancellations/${encodeURIComponent(cancellationRequest.booking_id)}`,
                  "POST",
                );
                setCancellationRequest(null);
                setMessage(
                  t(
                    "Cancellation requested. You can follow the decision in My profile.",
                  ),
                );
                refresh();
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {t(error)}
              </div>
            )}
            <p>{t("Booking {id}", { id: cancellationRequest.booking_id })}</p>
            <dl className="profile-details stay-details">
              <div>
                <dt>{t("Room type")}</dt>
                <dd>{cancellationRequest.type_name}</dd>
              </div>
              <div>
                <dt>{t("Check-in")}</dt>
                <dd>
                  <time dateTime={cancellationRequest.check_in}>
                    {dateLabel(cancellationRequest.check_in, true)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>{t("Check-out")}</dt>
                <dd>
                  <time dateTime={cancellationRequest.check_out}>
                    {dateLabel(cancellationRequest.check_out, true)}
                  </time>
                </dd>
              </div>
            </dl>
            <p className="muted">
              {t("Your booking stays active while the request is reviewed.")}
            </p>
            <button className="button" disabled={busy}>
              {busy ? t("Sending request…") : t("Send request")}
            </button>
          </form>
        </Dialog>
      )}
      {pendingCancellation && (
        <Dialog
          title={t("Cancel booking")}
          onClose={() => setPendingCancellation(null)}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              action(async () => {
                await api(
                  `bookings/${pendingCancellation.booking_id}`,
                  "PATCH",
                  { status: "cancelled" },
                );
                setPendingCancellation(null);
                setSearchResult({ status: "idle" });
                refresh();
                setMessage(t("Booking cancelled"));
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {t(error)}
              </div>
            )}
            <p>
              {t("Cancel booking {id} and release the room?", {
                id: pendingCancellation.booking_id,
              })}
            </p>
            <button className="button" disabled={busy}>
              {t("Cancel booking")}
            </button>
          </form>
        </Dialog>
      )}
      {edit && (
        <Dialog
          title={t("Booking {id}", { id: edit.booking_id })}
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
                  roomId: edit.room_id ?? undefined,
                  specialRequest: edit.special_request || "",
                });
                setEdit(null);
                refresh();
                setMessage(t("Booking updated"));
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {t(error)}
              </div>
            )}
            <label>
              {t("Check-in")}
              <input
                type="date"
                required
                value={edit.check_in}
                onChange={(e) => setEdit({ ...edit, check_in: e.target.value })}
              />
            </label>
            <label>
              {t("Check-out")}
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
              {t("Physical room")}
              <select
                value={edit.room_id ?? ""}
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
                        ? t(" · maintenance")
                        : ""}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {t("Status")}
              <select
                value={edit.status}
                onChange={(e) => setEdit({ ...edit, status: e.target.value })}
              >
                {(["confirmed", "cancelled", "completed"] as const).map(
                  (id) => (
                    <option key={id} value={id}>
                      {t(statuses[id])}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label>
              {t("Special request")}
              <textarea
                maxLength={500}
                value={edit.special_request || ""}
                onChange={(e) =>
                  setEdit({ ...edit, special_request: e.target.value })
                }
              />
            </label>
            <p className="muted">
              {t(
                "The booked rate of {rate} / night is kept. Cancellation and completion are final.",
                { rate: money(edit.booked_rate) },
              )}
            </p>
            <button className="button" disabled={busy}>
              {t("Save changes")}
            </button>
          </form>
        </Dialog>
      )}
      {editGuest && (
        <Dialog
          title={t("Edit guest details")}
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
                setMessage(t("Contact details updated"));
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {t(error)}
              </div>
            )}
            <label>
              {t("Name")}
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
              {t("Contact email")}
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
              {t(
                "This is the booking contact. The account sign-in email is not changed.",
              )}
            </p>
            <button disabled={busy} className="button">
              {t("Save corrections")}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
