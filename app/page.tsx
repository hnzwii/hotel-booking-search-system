"use client";
import { DataTable } from "@/components/hotel/data-table";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  DollarSign,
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
import { CheckInDialog } from "@/components/hotel/check-in-dialog";
import { GuestProfile } from "@/components/hotel/guest-profile";
import { PaymentDialog } from "@/components/hotel/payment-dialog";
import {
  CancellationDetails,
  CancellationReasonFields,
  CancellationRefundPreview,
  ContactCancellationGuest,
} from "@/components/hotel/cancellation-details";
import { cancellationUpdatesChannel } from "@/lib/payment-availability";
import { hotelDateFormatter, isCurrentStay } from "@/lib/stays";
import {
  api,
  bookingStatusLabel,
  cancellationRequestLabel,
  canPayBooking,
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
  | "finance"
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
  finance: "Financial dashboard",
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
  finance: "Review room occupancy, booking value and payment status.",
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
type FinanceDashboard = {
  summary: {
    total_rooms: number;
    ready_rooms: number;
    maintenance_rooms: number;
    occupied_rooms: number;
    active_bookings: number;
    arrivals_today: number;
    departures_today: number;
    collected_revenue: string;
    pending_payments: string;
    active_booking_value: string;
  };
  roomTypes: {
    type_code: string;
    type_name: string;
    total_rooms: number;
    ready_rooms: number;
    maintenance_rooms: number;
    occupied_rooms: number;
    active_bookings: number;
    booked_nights: number;
    average_nightly_rate: string;
    active_booking_value: string;
  }[];
  payments: {
    payment_id: string;
    booking_id: string;
    full_name: string;
    room_number: string;
    amount: string;
    method: "kaspi_qr" | "card";
    status: "pending" | "paid" | "failed" | "refunded";
    created_at: string;
  }[];
  monthly: {
    month: string;
    booking_count: number;
    cancelled_bookings: number;
    booked_nights: number;
    booked_value: string;
    paid_amount: string;
    pending_amount: string;
  }[];
};

function RoomGallery({ room }: { room: DetailedRoom }) {
  const [index, setIndex] = useState(0);
  const photos = room.photos?.length ? room.photos : [];
  const current = index % Math.max(photos.length, 1);
  if (!photos.length) return <div className="room-photo-empty"><BedDouble size={40} /><span>Room photos unavailable</span></div>;
  return (
    <div className="room-gallery">
      <img
        src={photos[current]}
        alt={`${room.type_name} — photo ${current + 1}`}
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
            aria-label="Previous photo"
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
            aria-label="Next photo"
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
    | "booking_id"
    | "room_number"
    | "full_name"
    | "check_in"
    | "check_out"
    | "cancellation_reason"
    | "cancellation_details"
    | "cancellation_payment"
    | "email"
    | "phone"
  >;
  const [requests, setRequests] = useState<CancellationRow[]>([]);
  const [approval, setApproval] = useState<CancellationRow | null>(null);
  const [demoRefundEnabled, setDemoRefundEnabled] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]),
    [arrival, setArrival] = useState(""),
    [rooms, setRooms] = useState<Room[]>([]),
    [inventory, setInventory] = useState<RoomType[]>([]),
    [guests, setGuests] = useState<Guest[]>([]),
    [quality, setQuality] = useState<Quality | null>(null),
    [finance, setFinance] = useState<FinanceDashboard | null>(null);
  const [edit, setEdit] = useState<Booking | null>(null),
    [checkInBookingId, setCheckInBookingId] = useState<string | null>(null),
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
  const [loadedView, setLoadedView] = useState<string | null>(null),
    [revision, setRevision] = useState(0);
  const viewKey = `${user?.account_id}/${tab}/${tab === "bookings" ? arrival : ""}`;
  const dataLoading = !!user && loadedView !== viewKey;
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
      setError(e instanceof Error ? e.message : "Connection error");
    } finally {
      setBusy(false);
    }
  }
  function approveCancellation(id: string) {
    return action(async () => {
      await api("cancellations/" + id, "PATCH", { decision: "approved" });
      setRequests((current) =>
        current.filter((request) => request.booking_id !== id),
      );
      setApproval(null);
      setArrival("");
      setTab("bookings");
      setMessage("Cancellation approved. Booking cancelled.");
      refresh();
    });
  }
  function processDemoRefund(id: string, outcome: "complete" | "fail") {
    return action(async () => {
      const result = await api<{ refundStatus: "demo_completed" | "failed" }>(
        `cancellations/${encodeURIComponent(id)}/demo-refund`,
        "POST",
        { outcome },
      );
      if (result.refundStatus === "failed") {
        setMessage("Demo refund failed. You can retry it from Bookings.");
      } else {
        setMessage("Demo refund completed.");
      }
      refresh();
    });
  }
  async function session() {
    const data = await api<{
      user: User | null;
      today: string;
      hotelTimeZone: string;
    }>("session");
    setUser(data.user);
    if (data.user && ["admin", "manager"].includes(data.user.role))
      setTab((current) => (current === "search" ? "finance" : current));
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
        "Cannot connect to the server. Make sure the database is running.",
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
    setError("");
    async function load() {
      if (tab === "cancellations") {
        const d = await api<{ requests: CancellationRow[] }>("cancellations");
        if (active) setRequests(d.requests);
      }
      if (tab === "bookings") {
        const d = await api<{ bookings: Booking[]; demoRefundEnabled?: boolean }>(
          `bookings${arrival ? "?arrival=" + arrival : ""}`,
        );
        if (active) {
          setBookings(d.bookings);
          setDemoRefundEnabled(d.demoRefundEnabled === true);
        }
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
      if (tab === "finance") {
        const d = await api<FinanceDashboard>("finance");
        if (active) setFinance(d);
      }
    }
    load()
      .then(() => {
        if (active) setLoadedView(viewKey);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [tab, user, arrival, revision, viewKey]);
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
          throw new Error("The passwords do not match.");
        await api(auth, "POST", { token: emailToken, password: authPassword });
        setEmailToken("");
        setConfirmPassword("");
        setAuthPassword("");
        const person = await session();
        if (!person) setTab("search");
        setAuth(null);
        setMessage(
          auth === "verify"
            ? "Email confirmed. You can now sign in."
            : "Password changed. Sign in with your new password.",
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
            ? "If this address is available for registration, check your email to confirm it and set a password. To request another link, register again after one minute."
            : "If this address has an active account, check your email for a password reset link.",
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
      if (user?.role === "guest") {
        setArrival("");
        setLoadedView(null);
      }
      setTab("bookings");
      setSearchResult({ status: "idle" });
      refresh();
      setMessage(
        `${result.booking.status === "pending" ? "Awaiting payment" : result.existing ? "Existing booking found" : "Booking confirmed"}: ${result.booking.booking_id}`,
      );
      requestRef.current = null;
    });
  }
  const nav: { id: Tab; label: string; icon: typeof Search; show: boolean }[] =
    [
      {
        id: "finance",
        label: "Financial dashboard",
        icon: DollarSign,
        show: !!canManage,
      },
      {
        id: "staff",
        label: "Staff accounts",
        icon: Users,
        show: user?.role === "admin",
      },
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
        label: user?.role === "manager" ? "Rooms" : "Rooms and rates",
        icon: DoorOpen,
        show: !!user && ["admin", "reception", "manager"].includes(user.role),
      },
      {
        id: "housekeeping",
        label: "Housekeeping",
        icon: DoorOpen,
        show:
          !!user &&
          ["admin", "manager", "reception", "housekeeping"].includes(user.role),
      },
      {
        id: "quality",
        label: "Data quality",
        icon: ShieldCheck,
        show: !!user && ["admin", "manager", "steward"].includes(user.role),
      },
      {
        id: "search",
        label: "Search rooms",
        icon: Search,
        show: !!canBook && user?.role !== "manager",
      },
      {
        id: "cancellations",
        label: titles.cancellations,
        icon: CalendarDays,
        show: user?.role === "reception",
      },
      {
        id: "profile",
        label: "My profile",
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
          setMessage("Check your account email for a password change link.");
        })
      }
    >
      Email me a password change link
    </button>
  );
  return (
    <div className={`app-shell ${staff ? "staff-shell" : "guest-shell"}`}>
      <aside className="sidebar">
        <a className="brand" href="/">
          <BedDouble size={28} aria-hidden="true" />
          <span>Hotel Booking System<small>Comfort in every stay</small></span>
        </a>
        <nav aria-label="Main navigation">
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
                    setLoadedView(null);
                    setBookings([]);
                    setGuests([]);
                    setQuality(null);
                    setFinance(null);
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
              <h1>{tab === "bookings" && !staff ? "My bookings" : titles[tab]}</h1>
              {tab !== "profile" && <p className="muted">{subtitles[tab]}</p>}
            </div>
            {tab !== "profile" && (
              <span className="date-chip">
                <CalendarDays size={16} />
                {today ? dateLabel(today) : "Connecting…"}
              </span>
            )}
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
              {!staff && (
                <section className="stay-hero">
                  <div>
                    <span className="stay-eyebrow">YOUR NEXT STAY</span>
                    <h2>Find your perfect stay.</h2>
                    <p>Discover a comfortable room for your next visit.</p>
                  </div>
                  <BedDouble size={64} aria-hidden="true" />
                </section>
              )}
              <form
                className="search-bar"
                aria-label="Room search"
                onSubmit={search}
              >
                <label>
                  Check-in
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
                  Check-out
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
                  Guests
                  <select
                    value={count}
                    onChange={(e) => changeStay(() => setCount(e.target.value))}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "guest" : "guests"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Room type
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">All room types</option>
                    {categories.map((type) => (
                      <option key={type.type_code} value={type.type_code}>
                        {type.type_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Max price (₸/night)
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
                  Sort by
                  <select
                    value={priceOrder}
                    onChange={(e) => setPriceOrder(e.target.value)}
                  >
                    <option value="default">Default order</option>
                    <option value="asc">Price: low to high</option>
                    <option value="desc">Price: high to low</option>
                  </select>
                </label>
                <button
                  className="button search-submit"
                  disabled={busy || searching || !today}
                >
                  <Search size={18} />
                  {searching ? "Searching…" : "Search rooms"}
                </button>
                <div className="search-filter-actions">
                  {invalidPrice && (
                    <p id="price-limit-error" role="alert">
                      Enter a price of 0 KZT or more.
                    </p>
                  )}
                  <button
                    className="text-button"
                    type="button"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </button>
                </div>
              </form>
              {searched && (
                <div className="section-title">
                  <h2>Available rooms</h2>
                  <span className="muted">
                    {dateLabel(checkIn)} — {dateLabel(checkOut)}
                  </span>
                </div>
              )}
              {searchResult.status === "loading" ? (
                <p role="status" className="muted">
                  Checking availability…
                </p>
              ) : searchResult.status === "error" ? (
                <div role="alert" className="notice error">
                  {searchResult.message}
                </div>
              ) : searched && types.length === 0 ? (
                <div className="empty">
                  <BedDouble />
                  <h3>No rooms available for these dates</h3>
                  <p>Try different dates or fewer guests.</p>
                </div>
              ) : searched && visibleTypes.length === 0 ? (
                <div className="empty">
                  <h3>No available rooms match your filters</h3>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={resetFilters}
                  >
                    Reset filters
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
                            <Users size={15} /> up to {type.capacity}
                          </span>
                        </div>
                        <p>
                          {type.description ||
                            `${type.type_name} for up to ${type.capacity} guests.`}
                        </p>
                        <RoomFacts room={type} />
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setDetails(type)}
                        >
                          View Details <ChevronRight size={15} />
                        </button>
                        <div className="price">
                          {money(type.base_rate)} <small>/ night</small>
                        </div>
                        <div className="room-footer">
                          <span className="availability">
                            {type.available} available
                            {type.room_numbers?.length
                              ? ` · ${type.room_numbers.length === 1 ? "Room" : "Rooms"} ${type.room_numbers.join(", ")}`
                              : ""}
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
                            Book room <ArrowRight size={15} />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </>
          )}
          {dataLoading && !error && tab !== "search" && tab !== "profile" && (
            <p role="status" className="muted">
              Loading…
            </p>
          )}
          {tab === "finance" && finance && !dataLoading && (
            <>
              <div className="finance-grid">
                <article className="panel finance-metric">
                  <small>Collected payments</small>
                  <strong>{money(finance.summary.collected_revenue)}</strong>
                  <span className="muted">Paid transactions only</span>
                </article>
                <article className="panel finance-metric">
                  <small>Awaiting payment</small>
                  <strong>{money(finance.summary.pending_payments)}</strong>
                  <span className="muted">Pending demo payments</span>
                </article>
                <article className="panel finance-metric">
                  <small>Value of active bookings</small>
                  <strong>{money(finance.summary.active_booking_value)}</strong>
                  <span className="muted">Pending and confirmed bookings</span>
                </article>
                <article className="panel finance-metric">
                  <small>Current occupancy</small>
                  <strong>
                    {finance.summary.occupied_rooms} /{" "}
                    {finance.summary.total_rooms}
                  </strong>
                  <span className="muted">
                    {finance.summary.total_rooms
                      ? `${Math.round(
                          (finance.summary.occupied_rooms /
                            finance.summary.total_rooms) *
                            100,
                        )}% of rooms occupied`
                      : "No rooms configured"}
                  </span>
                </article>
                <article className="panel finance-metric">
                  <small>Active bookings</small>
                  <strong>{finance.summary.active_bookings}</strong>
                  <span className="muted">Pending or confirmed</span>
                </article>
                <article className="panel finance-metric">
                  <small>Today’s arrivals / departures</small>
                  <strong>
                    {finance.summary.arrivals_today} /{" "}
                    {finance.summary.departures_today}
                  </strong>
                  <span className="muted">Confirmed stays</span>
                </article>
                <article className="panel finance-metric">
                  <small>Rooms under maintenance</small>
                  <strong>{finance.summary.maintenance_rooms}</strong>
                  <span className="muted">
                    {finance.summary.ready_rooms} operational rooms
                  </span>
                </article>
              </div>
              <div className="section-title">
                <h2>Room category performance</h2>
                <button
                  className="button secondary small"
                  disabled={busy}
                  onClick={refresh}
                >
                  Refresh dashboard
                </button>
              </div>
              <DataTable
                label="Room category performance"
                rows={finance.roomTypes}
                searchValues={(t) => [
                  t.type_code,
                  t.type_name,
                  t.total_rooms,
                  t.occupied_rooms,
                  t.active_bookings,
                  t.booked_nights,
                  t.maintenance_rooms,
                  t.average_nightly_rate,
                  t.active_booking_value,
                ]}
                filters={{ "Room category": (t) => t.type_name }}
                emptyMessage="No room categories configured."
                header={
                  <tr>
                    <th>Room category</th>
                    <th>Total rooms</th>
                    <th>Occupied</th>
                    <th>Occupancy</th>
                    <th>Maintenance</th>
                    <th>Active bookings</th>
                    <th>Booked nights</th>
                    <th>Average active rate / night</th>
                    <th>Booking value</th>
                  </tr>
                }
              >
                {(type) => (
                  <tr key={type.type_code}>
                    <td>
                      {type.type_name}
                      <small>{type.type_code}</small>
                    </td>
                    <td>{type.total_rooms}</td>
                    <td>{type.occupied_rooms}</td>
                    <td>
                      {type.total_rooms
                        ? `${Math.round(
                            (type.occupied_rooms / type.total_rooms) * 100,
                          )}%`
                        : "—"}
                    </td>
                    <td>{type.maintenance_rooms}</td>
                    <td>{type.active_bookings}</td>
                    <td>{type.booked_nights}</td>
                    <td>{money(type.average_nightly_rate)}</td>
                    <td>{money(type.active_booking_value)}</td>
                  </tr>
                )}
              </DataTable>
              <div className="section-title">
                <h2>Recent payments</h2>
                <span className="muted">Latest 25 records</span>
              </div>
              <DataTable
                label="Recent payments"
                rows={finance.payments}
                searchValues={(p) => [
                  p.created_at,
                  p.booking_id,
                  p.full_name,
                  p.room_number,
                  p.amount,
                ]}
                filters={{
                  Status: (p) => p.status,
                  Method: (p) => (p.method === "kaspi_qr" ? "Kaspi QR" : "Card"),
                }}
                emptyMessage="No payment records yet."
                header={
                  <tr>
                    <th>Date</th>
                    <th>Booking / room</th>
                    <th>Guest</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Amount</th>
                  </tr>
                }
              >
                {(payment) => (
                  <tr key={payment.payment_id}>
                    <td>
                      {new Date(payment.created_at).toLocaleString(
                        "en-GB",
                        { timeZone: "Asia/Almaty" },
                      )}
                    </td>
                    <td>
                      {payment.booking_id}
                      <small>Room {payment.room_number}</small>
                    </td>
                    <td>{payment.full_name}</td>
                    <td>
                      {payment.method === "kaspi_qr" ? "Kaspi QR" : "Card"}
                    </td>
                    <td>
                      <span
                        className={`badge ${payment.status === "paid" ? "confirmed" : payment.status === "pending" ? "pending" : "cancelled"}`}
                      >
                        {payment.status}
                      </span>
                    </td>
                    <td>{money(payment.amount)}</td>
                  </tr>
                )}
              </DataTable>
              <div className="section-title">
                <h2>Monthly bookings and payments</h2>
                <span className="muted">Last 12 months</span>
              </div>
              <p className="muted">
                Bookings and payment records are grouped by their creation
                month.
              </p>
              <DataTable
                label="Monthly bookings and payments"
                rows={finance.monthly}
                searchValues={(m) => [
                  m.month,
                  m.booking_count,
                  m.cancelled_bookings,
                  m.booked_nights,
                  m.booked_value,
                  m.paid_amount,
                  m.pending_amount,
                ]}
                filters={{
                  Year: (m) => m.month.slice(0, 4),
                  "Booking activity": (m) =>
                    m.booking_count ? "With bookings" : "No bookings",
                }}
                header={
                  <tr>
                    <th>Month</th>
                    <th>Bookings</th>
                    <th>Cancelled</th>
                    <th>Booked nights</th>
                    <th>Booking value</th>
                    <th>Paid</th>
                    <th>Awaiting payment</th>
                  </tr>
                }
              >
                {(month) => (
                  <tr key={month.month}>
                    <td>{month.month}</td>
                    <td>{month.booking_count}</td>
                    <td>{month.cancelled_bookings}</td>
                    <td>{month.booked_nights}</td>
                    <td>{money(month.booked_value)}</td>
                    <td>{money(month.paid_amount)}</td>
                    <td>{money(month.pending_amount)}</td>
                  </tr>
                )}
              </DataTable>
              <p className="notice finance-note">
                Payments are simulated in this demo; no money is collected.
                Pending amounts are not counted as collected revenue.
              </p>
            </>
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
                  Refresh requests
                </button>
                {requests.length === 0 ? (
                  <p className="muted">No requests awaiting review.</p>
                ) : (
                  <DataTable
                    label="Cancellation requests"
                    rows={requests}
                    searchValues={(b) => [
                      b.booking_id,
                      b.room_number,
                      b.full_name,
                      b.check_in,
                      b.check_out,
                    ]}
                    filters={{ Arrival: (b) => b.check_in }}
                    header={
                      <tr>
                        <th>Booking / room</th>
                        <th>Guest</th>
                        <th>Stay</th>
                        <th>Reason for cancellation</th>
                        <th>Decision</th>
                      </tr>
                    }
                  >
                    {(b) => (
                      <tr key={b.booking_id}>
                        <td>
                          <strong>№ {b.room_number}</strong>
                          <small>{b.booking_id}</small>
                        </td>
                        <td>{b.full_name}</td>
                        <td>
                          {b.check_in} — {b.check_out}
                        </td>
                        <td className="request-cell">
                          <CancellationDetails request={b} />
                        </td>
                        <td>
                          <div className="profile-actions">
                            <button
                              className="button small"
                              disabled={busy}
                              onClick={() => {
                                setError("");
                                setApproval(b);
                              }}
                            >
                              Approve cancellation
                            </button>
                            <ContactCancellationGuest guest={b} />
                          </div>
                        </td>
                      </tr>
                    )}
                  </DataTable>
                )}
              </>
            )}
          {tab === "bookings" && !dataLoading && (
            <>
              <div className="toolbar">
                <div>
                  <h2 id="my-bookings">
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
              ) : !staff && !!user ? (
                <div className="guest-booking-grid">
                  {bookings.map((b) => (
                    <article className="guest-booking-card panel" key={b.booking_id}>
                      <div className="booking-card-head"><h3>{b.type_name || "Stay"}</h3><span className={`badge ${b.status}`}>{bookingStatusLabel(b)}</span></div>
                      <small className="booking-id">Booking {b.booking_id}</small>
                      {b.room_number && isCurrentStay(b, today) && <p>Room № {b.room_number}</p>}
                      <dl className="profile-details stay-details">
                        <div><dt>Check-in</dt><dd>{dateLabel(b.check_in, true)}</dd></div>
                        <div><dt>Check-out</dt><dd>{dateLabel(b.check_out, true)}</dd></div>
                        <div><dt>Guest</dt><dd>{b.full_name}<small>{b.email}</small></dd></div>
                        <div><dt>Total</dt><dd>{money(b.total || 0)}<small>{money(b.booked_rate)} / night</small></dd></div>
                      </dl>
                      <p className="booking-id">Special request: {b.special_request || "—"}</p>
                      {b.cancellation_status && <CancellationDetails request={b} />}
                      <div className="profile-actions booking-card-actions">
                        {canPayBooking(b) && (
                          <button
                            className="button"
                            disabled={busy}
                            onClick={() => setPaymentBooking(b)}
                          >
                            Pay
                          </button>
                        )}
                        {b.cancellation_status === "pending" ? (
                          <small>Cancellation request pending</small>
                        ) : b.cancellation_status ? (
                          <small>Cancellation request: {cancellationRequestLabel(b)}</small>
                        ) : canRequestCancellation(b) && (
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() => {
                              setError("");
                              setCancellationRequest(b);
                            }}
                          >
                            Request cancellation
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <DataTable
                  label="Bookings list"
                  rows={bookings}
                  searchLabel={canReceive ? "Find guest or booking" : "Find booking"}
                  searchValues={(b) => [
                    b.booking_id,
                    b.full_name,
                    b.email,
                    b.room_number,
                    b.floor,
                    b.type_name,
                    b.check_in,
                    b.check_out,
                    b.special_request,
                  ]}
                  filters={{
                    Status: bookingStatusLabel,
                    ...(canReceive
                      ? { "Room type": (b: Booking) => b.type_name }
                      : { Floor: (b: Booking) => String(b.floor ?? "Not recorded") }),
                  }}
                  className="booking-table"
                  header={
                    <tr>
                      <th>Booking / room</th>
                      {user?.role !== "housekeeping" && <th>Guest</th>}
                      <th>Stay</th>
                      {user?.role !== "housekeeping" && <th>Price</th>}
                      <th>Status</th>
                      <th>Special request</th>
                      {canReceive && <th>Cancellation request</th>}
                      {(canManage || user?.role === "guest") && (
                        <th>Actions</th>
                      )}
                      {canReceive && <th>Reception</th>}
                    </tr>
                  }
                >
                  {(b) => (
                    <tr key={b.booking_id}>
                      <td>
                        {b.room_number &&
                        (staff || isCurrentStay(b, today)) ? (
                          <>
                            <strong>№ {b.room_number}</strong>
                            {user?.role === "housekeeping" && (
                              <small>{b.floor === null ? "Floor not recorded" : `Floor ${b.floor}`}</small>
                            )}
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
                          {b.check_in.slice(0, 4)} · {b.type_name || "Stay"}
                          {b.guests
                            ? ` · ${b.guests} ${b.guests === 1 ? "guest" : "guests"}`
                            : ""}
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
                          {bookingStatusLabel(b)}
                        </span>
                      </td>
                      <td className="request-cell">
                        {b.special_request || "—"}
                      </td>
                      {canReceive && (
                          <td className="request-cell">
                            {b.cancellation_status ? (
                              <>
                                <strong>{cancellationRequestLabel(b)}</strong>
                                <CancellationDetails request={b} />
                                {b.cancellation_status === "pending" && (
                                  <ContactCancellationGuest guest={b} />
                                )}
                                {demoRefundEnabled &&
                                  b.cancellation_status === "approved" &&
                                  (b.cancellation_payment?.refund_status === "pending" ||
                                    b.cancellation_payment?.refund_status === "failed") && (
                                    <div className="profile-actions">
                                      <button
                                        className="text-button"
                                        disabled={busy}
                                        onClick={() => processDemoRefund(b.booking_id, "complete")}
                                      >
                                        {b.cancellation_payment.refund_status === "failed"
                                          ? "Retry demo refund"
                                          : "Complete demo refund"}
                                      </button>
                                      {b.cancellation_payment.refund_status === "pending" && (
                                        <button
                                          className="text-button"
                                          disabled={busy}
                                          onClick={() => processDemoRefund(b.booking_id, "fail")}
                                        >
                                          Simulate refund failure
                                        </button>
                                      )}
                                    </div>
                                  )}
                              </>
                            ) : "—"}
                          </td>
                        )}
                      {(canManage || user?.role === "guest") && (
                        <td>
                          {user?.role === "guest" &&
                            canPayBooking(b) && (
                              <button
                                className="button small"
                                disabled={busy}
                                onClick={() => setPaymentBooking(b)}
                              >
                                Pay now
                              </button>
                            )}
                          {user?.role === "guest" &&
                            (b.cancellation_status === "pending" ? (
                              <small>Cancellation request pending</small>
                            ) : b.cancellation_status ? (
                              <small>
                                Cancellation request:{" "}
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
                                  Request cancellation
                                </button>
                              )
                            ))}
                          {canManage && b.status === "pending" && (
                            <button
                              className="text-button"
                              disabled={busy}
                              onClick={() => setPendingCancellation(b)}
                            >
                              Cancel booking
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
                              Edit
                            </button>
                          )}
                        </td>
                      )}
                      {canReceive && (
                        <td>
                          {b.status === "confirmed" && (
                            b.checked_in_at ? (
                              <button
                                className="text-button"
                                disabled={busy}
                                onClick={() => action(async () => {
                                  await api(`bookings/${b.booking_id}/check-out`, "POST");
                                  refresh();
                                  setMessage("Guest checked out; room needs cleaning");
                                })}
                              >
                                Check out
                              </button>
                            ) : (
                              <details>
                                <summary>Open booking</summary>
                                <strong>{b.full_name}</strong>
                                <small>{b.booking_id} · {b.type_name}</small>
                                <small>{dateLabel(b.check_in, true)} – {dateLabel(b.check_out, true)}</small>
                                <button
                                  className="text-button"
                                  disabled={busy}
                                  onClick={() => setCheckInBookingId(b.booking_id)}
                                >
                                  Check in
                                </button>
                              </details>
                            )
                          )}
                        </td>
                      )}
                    </tr>
                  )}
                </DataTable>
              )}
            </>
          )}
          {tab === "guests" && !dataLoading && (
            <DataTable
              label="Guests"
              rows={guests}
              searchValues={(g) => [g.full_name, g.email, g.guest_id]}
              filters={
                canManage || user?.role === "steward"
                  ? {
                      "Correction access": (g) =>
                        g.correction_allowed ? "Authorized" : "Not authorized",
                    }
                  : {}
              }
              header={
                <tr>
                  <th>Guest</th>
                  <th>Contact email</th>
                  <th>ID</th>
                  <th>Actions</th>
                </tr>
              }
            >
              {(g) => (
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
              )}
            </DataTable>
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
                        min="0.01"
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
              <DataTable
                label="Physical rooms"
                rows={rooms}
                searchValues={(r) => [r.room_number, r.type_code]}
                filters={{
                  "Room type": (r) => r.type_code,
                  Condition: (r) => r.operational_status,
                }}
                header={
                  <tr>
                    <th>Room</th>
                    <th>Room type</th>
                    <th>Condition</th>
                    {canManage && <th>Action</th>}
                  </tr>
                }
              >
                {(r) => (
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
                )}
              </DataTable>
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
              <DataTable
                label="Change log"
                rows={quality.audit}
                searchValues={(a) => [a.created_at, a.action, a.entity_id]}
                filters={{
                  Role: (a) => roles[a.role as keyof typeof roles] || a.role,
                  Action: (a) => a.action,
                }}
                emptyMessage="No changes yet."
                header={
                  <tr>
                    <th>Time</th>
                    <th>Action</th>
                    <th>Record</th>
                    <th>Role</th>
                  </tr>
                }
              >
                {(a) => (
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
                )}
              </DataTable>
            </>
          )}
          {tab === "profile" && user?.role === "guest" && (
            <GuestProfile
              key={user.account_id}
              email={user.email}
              today={today}
              hotelTimeZone={hotelTimeZone}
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
              <div className="profile-banner"><span className="profile-avatar"><UserRound size={28} /></span><div><h2>{roles[user.role]}</h2><p>Staff account</p></div></div>
              <dl className="profile-details">
                <div>
                  <dt>Account email</dt>
                  <dd>{user.email}</dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>{roles[user.role]}</dd>
                </div>
              </dl>
              <div className="profile-actions">{passwordButton}</div>
              <h3>Work shortcuts</h3>
              <div className="profile-shortcuts">{nav.filter((n) => n.show && n.id !== "profile").map((n) => <button key={n.id} type="button" className="button secondary" onClick={() => navigate(n.id)}><n.icon size={18} />{n.label}<ChevronRight size={16} /></button>)}</div>
            </section>
          )}
          <footer>BIS project · Hotel Booking System</footer>
        </main>
      </div>
      {auth && (
        <Dialog
          title={authTitles[auth]}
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
              ? "Sign in to view or create bookings."
              : auth === "register"
                ? "We’ll email you a link to finish creating your guest account."
                : auth === "forgot"
                  ? "Enter your account email to request a password reset."
                  : "Choose a password for your hotel account."}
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
            {(auth === "login" || auth === "register" || auth === "forgot") && (
              <label>
                Email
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
                {auth === "login" ? "Password" : "New password"}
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
            )}
            {(auth === "verify" || auth === "reset") && (
              <label>
                Confirm new password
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
                ? "Please wait…"
                : auth === "forgot"
                  ? "Send reset link"
                  : authTitles[auth]}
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
                Forgot password?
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
                ? "No account? Register"
                : "Already registered? Sign in"}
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
                `${details.type_name} for up to ${details.capacity} guests.`}
            </p>
            <p>
              <Users size={16} /> Up to {details.capacity} guests
            </p>
            <h3>Room facilities</h3>
            <RoomFacts room={details} full />
            <div className="price">
              {money(details.base_rate)} <small>/ night</small>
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
              Select room <ArrowRight size={15} />
            </button>
          </div>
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
            <RoomGallery key={selection.type_code} room={selection} />
            <RoomFacts room={selection} />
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
                Estimated total for the stay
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
              {user?.role === "guest"
                ? "The room is reserved when you book. Continue to demo payment from My bookings."
                : "A physical room is assigned when you confirm."}
            </p>
            <button disabled={busy} className="button">
              {busy
                ? "Booking…"
                : user?.role === "guest"
                  ? "Book room"
                  : "Confirm booking"}
              <Check size={17} />
            </button>
          </form>
        </Dialog>
      )}
      {checkInBookingId && canReceive && (
        <CheckInDialog
          key={checkInBookingId}
          bookingId={checkInBookingId}
          today={today}
          onClose={() => setCheckInBookingId(null)}
          onConfirmed={() => {
            setCheckInBookingId(null);
            setMessage("Guest checked in");
            refresh();
          }}
        />
      )}
      {paymentBooking && (
        <PaymentDialog
          key={paymentBooking.booking_id}
          booking={paymentBooking}
          onClose={() => {
            setPaymentBooking(null);
            refresh();
          }}
          onConfirmed={() => {
            setPaymentBooking(null);
            setLoadedView(null);
            setMessage(`Payment confirmed: ${paymentBooking.booking_id}`);
            refresh();
          }}
        />
      )}
      {cancellationRequest && (
        <Dialog
          title="Request cancellation"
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
              const form = new FormData(event.currentTarget);
              void action(async () => {
                const saved = await api<Pick<Booking, "cancellation_reason" | "cancellation_details">>(
                  `cancellations/${encodeURIComponent(cancellationRequest.booking_id)}`,
                  "POST",
                  {
                    reason: form.get("reason"),
                    additionalDetails: form.get("additionalDetails"),
                  },
                );
                if (typeof BroadcastChannel !== "undefined") {
                  const updates = new BroadcastChannel(cancellationUpdatesChannel);
                  updates.postMessage(cancellationRequest.booking_id);
                  updates.close();
                }
                setBookings((current) =>
                  current.map((booking) =>
                    booking.booking_id === cancellationRequest.booking_id
                      ? { ...booking, ...saved, cancellation_status: "pending" }
                      : booking,
                  ),
                );
                setCancellationRequest(null);
                setMessage(
                  "Cancellation requested. You can follow the decision in My profile.",
                );
                refresh();
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {error}
              </div>
            )}
            <p>Booking {cancellationRequest.booking_id}</p>
            <dl className="profile-details stay-details">
              <div>
                <dt>Room type</dt>
                <dd>{cancellationRequest.type_name}</dd>
              </div>
              <div>
                <dt>Check-in</dt>
                <dd>
                  <time dateTime={cancellationRequest.check_in}>
                    {dateLabel(cancellationRequest.check_in, true)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Check-out</dt>
                <dd>
                  <time dateTime={cancellationRequest.check_out}>
                    {dateLabel(cancellationRequest.check_out, true)}
                  </time>
                </dd>
              </div>
            </dl>
            <CancellationReasonFields />
            <p className="muted">
              Your booking stays active while the request is reviewed.
            </p>
            <button className="button" disabled={busy}>
              {busy ? "Sending request…" : "Send request"}
            </button>
          </form>
        </Dialog>
      )}
      {approval && (
        <Dialog
          title="Approve cancellation"
          onClose={() => {
            if (!busy) {
              setApproval(null);
              setError("");
            }
          }}
        >
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              void approveCancellation(approval.booking_id);
            }}
          >
            {error && <p className="notice error" role="alert">{error}</p>}
            <CancellationRefundPreview booking={approval} />
            <CancellationDetails request={approval} />
            <button className="button" disabled={busy}>
              Approve cancellation
            </button>
          </form>
        </Dialog>
      )}
      {pendingCancellation && (
        <Dialog
          title="Cancel booking"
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
                setMessage("Booking cancelled");
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {error}
              </div>
            )}
            <p>
              Cancel booking {pendingCancellation.booking_id} and release the
              room?
            </p>
            {pendingCancellation.cancellation_status && (
              <div>
                <strong>Cancellation request {cancellationRequestLabel(pendingCancellation)}</strong>
                <CancellationDetails request={pendingCancellation} />
                <CancellationRefundPreview booking={pendingCancellation} />
              </div>
            )}
            <button className="button" disabled={busy}>
              Cancel booking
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
                  roomId: edit.room_id ?? undefined,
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
            {edit.cancellation_status && (
              <div>
                <strong>Cancellation request {cancellationRequestLabel(edit)}</strong>
                <CancellationDetails request={edit} />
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
                {(["confirmed", "cancelled", "completed"] as const).map(
                  (id) => (
                    <option key={id} value={id}>
                      {statuses[id]}
                    </option>
                  ),
                )}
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
            {edit.status === "cancelled" && edit.cancellation_status === "pending" && (
              <CancellationRefundPreview booking={edit} />
            )}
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
