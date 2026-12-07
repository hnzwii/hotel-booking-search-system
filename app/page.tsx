"use client";
import { LanguageSwitcher, useI18n } from "@/components/hotel/i18n";

import { DataTable, SortableHeader, type TableTarget } from "@/components/hotel/data-table";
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
import { FinanceCharts } from "@/components/hotel/finance-charts";
import { RecordSearch } from "@/components/hotel/record-search";
import { StaffPanel } from "@/components/hotel/staff-panels";
import { Dialog } from "@/components/hotel/dialog";
import { CheckInDialog } from "@/components/hotel/check-in-dialog";
import { GuestProfile } from "@/components/hotel/guest-profile";
import { BookingAction } from "@/components/hotel/action-hint";
import { DateField } from "@/components/hotel/date-field";
import { PaymentDialog } from "@/components/hotel/payment-dialog";
import {
  BookingStatusBadge,
  CancellationDetails,
  CancellationReason,
  CancellationReasonFields,
  CancellationRefundPreview,
  GuestCancellation,
  GuestCancellationSummary,
  GuestContactInformation,
  StaffRefundStatus,
} from "@/components/hotel/cancellation-details";
import { StayDateFilter } from "@/components/hotel/stay-date-filter";
import { cancellationUpdatesChannel } from "@/lib/payment-availability";
import { emptyStayDates, hotelDateFormatter, isCurrentStay, isDuringStay, overlapsStayDates } from "@/lib/stays";
import {
  api,
  bookingStatusLabel,
  cancellationLabels,
  cancellationRequestLabel,
  canPayBooking,
  canRequestCancellation,
  dateLabel,
  dateTimeLabel,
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
function newestEvent(a: { created_at: string }, b: { created_at: string }) {
  return Date.parse(b.created_at) - Date.parse(a.created_at);
}

function newestBooking(a: Pick<Booking, "created_at" | "booking_id">, b: Pick<Booking, "created_at" | "booking_id">) {
  return newestEvent(a, b) || b.booking_id.localeCompare(a.booking_id);
}

function guestUpcomingFirst(today: string) {
  function priority(booking: Booking) {
    if (isCurrentStay(booking, today)) return 0;
    return (booking.status === "confirmed" || booking.status === "pending") &&
      !booking.checked_out_at && booking.cancellation_status !== "approved" &&
      booking.check_out > today ? 1 : 2;
  }
  return (a: Booking, b: Booking) => {
    const rank = priority(a);
    return rank - priority(b) ||
      (rank === 1 ? a.check_in.localeCompare(b.check_in) : 0) ||
      newestBooking(a, b);
  };
}

function canViewStaffBooking(role: User["role"]) {
  return role === "admin" || role === "manager" || role === "reception" || role === "housekeeping";
}

function guestPaymentUnavailable(booking: Booking) {
  if (canPayBooking(booking)) return;
  if (booking.status === "cancelled" || booking.cancellation_status === "approved")
    return "This booking was cancelled";
  if (booking.cancellation_status === "pending")
    return "Payment is unavailable while cancellation is under review";
  if (booking.has_paid_payment) return "This booking is already paid";
  if (booking.status === "completed") return "This stay has already ended";
  if (booking.status === "confirmed") return "Online payment is unavailable for this confirmed booking";
  return "Payment is unavailable for this booking";
}

function guestCancellationUnavailable(booking: Booking) {
  if (canRequestCancellation(booking)) return;
  if (booking.status === "cancelled") return "This booking was cancelled";
  if (booking.checked_out_at || booking.status === "completed") return "This stay has already ended";
  if (booking.checked_in_at) return "You have already checked in";
  return "Cancellation is unavailable for this booking";
}

function upcomingArrivals<T extends Pick<Booking, "check_in" | "created_at" | "booking_id">>(today: string) {
  return (a: T, b: T) => {
    const aPast = a.check_in < today;
    const bPast = b.check_in < today;
    return Number(aPast) - Number(bPast)
      || (aPast ? b.check_in.localeCompare(a.check_in) : a.check_in.localeCompare(b.check_in))
      || newestBooking(a, b);
  };
}

type Tab =
  | "records"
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
  records: "Record search",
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
  records: "Find guests, bookings and physical rooms.",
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
type CatalogRoom = Omit<DetailedRoom, "available" | "room_numbers">;
type RoomDetailView =
  | { room: DetailedRoom; booking?: never }
  | { room: CatalogRoom; booking: Booking };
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
  analytics: {
    from: string;
    to: string;
    granularity: "day" | "week";
    metrics: {
      booking_count: number;
      cancelled_count: number;
      collected_revenue: string;
      pending_payments: string;
    };
    revenueSeries: {
      bucket: string;
      paid_amount: string;
      paid_transactions: number;
    }[];
    revenueByRoomType: {
      type_code: string;
      type_name: string;
      paid_amount: string;
    }[];
    bookingStatuses: { status: string; booking_count: number }[];
    forecast: {
      available: boolean;
      amount: string | null;
      bucket: string | null;
      historyPeriods: number;
      samplePeriods: number;
    };
  };
};

function RoomGallery({ room }: { room: CatalogRoom }) {
  const { t: translate } = useI18n();
  const [index, setIndex] = useState(0);
  const photos = room.photos?.length ? room.photos : [];
  const current = index % Math.max(photos.length, 1);
  if (!photos.length) return <div className="room-photo-empty"><BedDouble size={40} /><span>{translate("Room photos unavailable")}</span></div>;
  return (
    <div className="room-gallery">
      <img
        src={photos[current]}
        alt={translate(`${room.type_name} — photo ${current + 1}`)}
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
            aria-label={translate("Previous photo")}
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
            aria-label={translate("Next photo")}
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
  room: CatalogRoom;
  full?: boolean;
}) {
  const { t: translate } = useI18n();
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
            {translate(fact)}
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
            {translate(item)}
          </span>
        ))}
      </div>
    </div>
  );
}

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
  const { t: translate, locale } = useI18n();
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
  const [catalog, setCatalog] = useState<CatalogRoom[]>([]),
    [catalogError, setCatalogError] = useState(""),
    [catalogRevision, setCatalogRevision] = useState(0),
    [category, setCategory] = useState(""),
    [maxPrice, setMaxPrice] = useState(""),
    [priceOrder, setPriceOrder] = useState("default");
  const [selection, setSelection] = useState<DetailedRoom | null>(null),
    [special, setSpecial] = useState(""),
    [guestId, setGuestId] = useState(""),
    [guestName, setGuestName] = useState(""),
    [guestEmail, setGuestEmail] = useState("");
  const [details, setDetails] = useState<RoomDetailView | null>(null);
  type CancellationRow = Pick<
    Booking,
    | "booking_id"
    | "guest_id"
    | "created_at"
    | "room_number"
    | "full_name"
    | "check_in"
    | "check_out"
    | "cancellation_reason"
    | "cancellation_details"
    | "cancellation_payment"
    | "cancellation_status"
    | "email"
    | "phone"
  >;
  const [requests, setRequests] = useState<CancellationRow[]>([]);
  const [showCancellationHistory, setShowCancellationHistory] = useState(false);
  const [approval, setApproval] = useState<CancellationRow | null>(null);
  const [demoRefundEnabled, setDemoRefundEnabled] = useState(false);
  const [staffArrival, setStaffArrival] = useState("");
  const [deleteRoom, setDeleteRoom] = useState<Room | null>(null);
  const [newestBookingId, setNewestBookingId] = useState<string>();
  const [guestBookingOrder, setGuestBookingOrder] = useState<"upcoming" | "newest">("upcoming");
  const guestHighlightedCard = useRef<HTMLElement>(null);
  const [tableTarget, setTableTarget] = useState<TableTarget>();
  const [tableVersion, setTableVersion] = useState(0);
  const [bookings, setBookings] = useState<Booking[]>([]),
    [guestStayDates, setGuestStayDates] = useState(emptyStayDates),
    [financeFrom, setFinanceFrom] = useState(""),
    [financeTo, setFinanceTo] = useState(""),
    [financeFromInput, setFinanceFromInput] = useState(""),
    [financeToInput, setFinanceToInput] = useState(""),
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
  const viewKey = `${user?.account_id}/${tab}`;
  const dataLoading = !!user && loadedView !== viewKey;
  const requestRef = useRef<{ payload: string; key: string } | null>(null);
  const staff = user && user.role !== "guest";
  const canManage = !!user && ["admin", "manager"].includes(user.role);
  const canReceive =
    !!user && ["admin", "manager", "reception"].includes(user.role);
  const cancellationBookingId = tab === "cancellations" ? tableTarget?.id : undefined;
  const canBook =
    !user || ["admin", "guest", "reception", "manager"].includes(user.role);
  const staffBookings = staff
    ? bookings.filter((b) => !staffArrival || b.check_in === staffArrival)
    : [];
  const guestFocusedId = user?.role === "guest" && tab === "bookings" ? tableTarget?.id : undefined;
  const guestHighlightedId = guestFocusedId ?? newestBookingId;
  const guestBookings = user?.role === "guest" && tab === "bookings"
    ? bookings
      .filter((b) => (!guestFocusedId || b.booking_id === guestFocusedId) &&
        overlapsStayDates(b, guestStayDates))
      .sort(guestBookingOrder === "newest" ? newestBooking : guestUpcomingFirst(today))
    : [];
  useEffect(() => {
    if (!dataLoading && guestHighlightedId)
      guestHighlightedCard.current?.scrollIntoView({ block: "nearest" });
  }, [dataLoading, guestHighlightedId]);
  const searched = searchResult.status === "success";
  const searching = searchResult.status === "loading";
  const types = searchResult.status === "success" ? searchResult.types : [];
  const selectedRoomType = catalog.find((type) => type.type_code === category);
  const matchingTypes = types.filter((type) => !category || type.type_code === category);
  const priceLimit = maxPrice === "" ? Infinity : Number(maxPrice);
  const invalidPrice =
    maxPrice !== "" && (!Number.isFinite(priceLimit) || priceLimit < 0);
  const visibleTypes = matchingTypes.filter((type) =>
    invalidPrice || Number(type.base_rate) <= priceLimit,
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
  function navigate(nextTab: Tab, target?: TableTarget) {
    setTab(nextTab);
    setTableTarget(target);
    setNewestBookingId(undefined);
    if (nextTab === "cancellations") setShowCancellationHistory(false);
    if (nextTab === "bookings") {
      setStaffArrival("");
      setGuestBookingOrder("upcoming");
    }
    setTableVersion((value) => value + 1);
    setError("");
    setMessage("");
  }
  function viewBooking(id: string) {
    navigate("bookings", { id, query: id });
  }
  function viewGuest(guest: Pick<Booking, "guest_id" | "full_name">) {
    navigate("guests", { id: guest.guest_id, query: guest.full_name || guest.guest_id });
  }
  function viewBookedRoom(booking: Booking) {
    const room = catalog.find((item) => item.type_code === booking.type_code);
    if (room) {
      setDetails({ room, booking });
      return;
    }
    void action(async () => {
      const { types: rooms } = await api<{ types: CatalogRoom[] }>(
        `room-catalog?bookingId=${encodeURIComponent(booking.booking_id)}`,
      );
      setDetails({ room: rooms[0], booking });
    });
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
      setApproval(null);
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
        setMessage("Demo refund failed. You can retry it from Cancellation requests.");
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
    if (data.user?.role === "reception")
      setTab((current) => (current === "search" ? "bookings" : current));
    if (data.user && ["housekeeping", "steward"].includes(data.user.role)) {
      setTab((current) =>
        current === "search"
          ? data.user!.role === "steward"
            ? "quality"
            : "housekeeping"
          : current,
      );
    }
    if (data.user && canViewStaffBooking(data.user.role)) {
      const url = new URL(window.location.href);
      const bookingId = url.searchParams.get("booking");
      if (bookingId && /^[\w-]{1,12}$/.test(bookingId)) {
        viewBooking(bookingId);
        url.searchParams.delete("booking");
        window.history.replaceState(null, "", url);
      }
    }
    setToday(data.today);
    const defaultFrom = plusDay(data.today, -29);
    setFinanceFrom((value) => value || defaultFrom);
    setFinanceTo((value) => value || data.today);
    setFinanceFromInput((value) => value || defaultFrom);
    setFinanceToInput((value) => value || data.today);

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
    if (tab !== "search") return;
    let active = true;
    setCatalogError("");
    api<{ types: CatalogRoom[] }>("room-catalog")
      .then(({ types }) => {
        if (active) setCatalog(types);
      })
      .catch(() => {
        if (active) setCatalogError("Could not load room types.");
      });
    return () => { active = false; };
  }, [tab, catalogRevision]);
  useEffect(() => {
    if (!user || tab === "profile" || (tab === "finance" && (!financeFrom || !financeTo))) return;
    let active = true;
    setError("");
    async function load() {
      if (tab === "cancellations" && user?.role === "reception") {
        const d = await api<{ requests: CancellationRow[]; demoRefundEnabled: boolean }>(
          "cancellations?history=all",
        );
        if (active) {
          setRequests(d.requests);
          setDemoRefundEnabled(d.demoRefundEnabled);
        }
      }
      const isCancellationDetail =
        tab === "cancellations" && (user?.role === "admin" || user?.role === "manager");
      if (tab === "bookings" || isCancellationDetail) {
        const d = await api<{ bookings: Booking[]; demoRefundEnabled?: boolean }>(
          "bookings",
        );
        if (active) {
          if (isCancellationDetail) {
            setRequests(d.bookings.filter((b) =>
              b.booking_id === cancellationBookingId && b.cancellation_status));
          } else {
            setBookings(d.bookings);
          }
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
        const d = await api<FinanceDashboard>(`finance?from=${financeFrom}&to=${financeTo}`);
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
  }, [tab, user, revision, viewKey, cancellationBookingId, financeFrom, financeTo]);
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
      setGuestStayDates(emptyStayDates);
      setLoadedView(null);
      const bookingId = result.booking.booking_id;
      if (result.existing) {
        viewBooking(bookingId);
      } else {
        navigate("bookings");
        setNewestBookingId(bookingId);
        if (user?.role === "guest") setGuestBookingOrder("newest");
      }
      setSearchResult({ status: "idle" });
      refresh();
      setMessage(
        `${result.existing ? "Existing booking found" : result.booking.status === "pending" ? "Awaiting payment" : "Booking confirmed"}: ${bookingId}`,
      );
      requestRef.current = null;
    });
  }
  const nav: { id: Tab; label: string; icon: typeof Search; show: boolean }[] =
    [
      {id: "records", label: "Record search", icon: Search, show: !!canReceive},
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
        show: !!user && (user.role === "guest" || canViewStaffBooking(user.role)),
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
        show: !!canBook,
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
  const navOrder: Record<User["role"], Tab[]> = {
    admin: [
      "finance",
      "bookings",
      "records",
      "guests",
      "inventory",
      "housekeeping",
      "quality",
      "staff",
      "search",
      "profile",
    ],
    manager: [
      "finance",
      "bookings",
      "search",
      "records",
      "guests",
      "inventory",
      "housekeeping",
      "quality",
      "profile",
    ],
    reception: [
      "bookings",
      "cancellations",
      "records",
      "guests",
      "inventory",
      "housekeeping",
      "search",
      "profile",
    ],
    guest: ["search", "bookings", "profile"],
    housekeeping: ["housekeeping", "bookings", "profile"],
    steward: ["quality", "guests", "profile"],
  };
  const visibleNav = nav.filter((item) => item.show);
  if (user) {
    const order = navOrder[user.role];
    visibleNav.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  }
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
    >{translate("Email me a password change link")}</button>
  );
  return (
    <div className={`app-shell ${staff ? "staff-shell" : "guest-shell"}`}>
      <aside className="sidebar">
        <a className="brand" href="/">
          <BedDouble size={28} aria-hidden="true" />
          <span>{translate("Hotel Booking System")}<small>{translate("Comfort in every stay")}</small></span>
        </a>
        <nav aria-label={translate("Main navigation")}>
          {visibleNav.map((n) => (
              <button
                key={n.id}
                className={tab === n.id ? "nav-item active" : "nav-item"}
                aria-current={tab === n.id ? "page" : undefined}
                onClick={() => navigate(n.id)}
              >
                <n.icon size={19} />
                {translate(n.label)}
                {tab === n.id && <ChevronRight size={16} />}
              </button>
            ))}
        </nav>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="breadcrumb">{translate("BIS ")}<span>/</span> {translate(staff ? "Staff area" : "Room booking")}
          </span>
          <LanguageSwitcher />
          {user ? (
            <div className="account">
              <span>
                <strong>{translate(roles[user.role])}</strong>
                <small>{user.email}</small>
              </span>
              <button
                className="icon-button"
                aria-label={translate("Sign out")}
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
            >{translate("Sign in ")}<ArrowRight size={15} />
            </button>
          )}
        </header>
        <main>
          <div className="page-heading">
            <div>
              <h1>{translate(tab === "bookings" && !staff ? "My bookings" : titles[tab])}</h1>
              {tab !== "profile" && <p className="muted">{translate(subtitles[tab])}</p>}
            </div>
            {tab !== "profile" && (
              <span className="date-chip">
                <CalendarDays size={16} />
                {translate(today ? dateLabel(today, locale) : "Connecting…")}
              </span>
            )}
          </div>
          {deleteRoom && <Dialog title={translate("Delete room")} onClose={() => setDeleteRoom(null)}>
            <p>{translate("Remove room ")}{deleteRoom.room_number}?</p>
            <p>{translate("Rooms with booking history must be kept.")}</p>
            <button className="button secondary" onClick={() => setDeleteRoom(null)}>{translate("Keep room")}</button>
            <button className="button" disabled={busy} onClick={() => action(async () => {
              const id = deleteRoom.room_id;
              setDeleteRoom(null);
              await api(`rooms/${id}`, "DELETE");
              refresh();
              setMessage("Room deleted");
            })}>{translate("Delete room")}</button>
          </Dialog>}
          {error && (
            <div role="alert" className="notice error">
              {translate(error)}
            </div>
          )}
          {message && (
            <div role="status" className="notice success">
              <Check size={18} />
              {translate(message)}
            </div>
          )}
          {canReceive && tab === "records" && <RecordSearch onSelect={navigate} />}
          {user && (tab === "staff" || tab === "housekeeping") && (
            <StaffPanel
              key={`${user.account_id}-${tab}`}
              user={user}
              mode={tab}
              onViewBooking={canViewStaffBooking(user.role) ? viewBooking : undefined}
            />
          )}
          {tab === "search" && (
            <>
              {!staff && (
                <section className="stay-hero">
                  <div>
                    <span className="stay-eyebrow">{translate("YOUR NEXT STAY")}</span>
                    <h2>{translate("Find your perfect stay.")}</h2>
                    <p>{translate("Discover a comfortable room for your next visit.")}</p>
                  </div>
                  <BedDouble size={64} aria-hidden="true" />
                </section>
              )}
              <form
                className="search-bar"
                aria-label={translate("Room search")}
                onSubmit={search}
              >
                <DateField
                  label="Check-in"
                  required
                  min={today}
                  value={checkIn}
                  onChange={(value) =>
                    changeStay(() => {
                      setCheckIn(value);
                      if (value && value >= checkOut) setCheckOut(plusDay(value, 1));
                    })
                  }
                />
                <DateField
                  label="Check-out"
                  required
                  min={checkIn ? plusDay(checkIn, 1) : today}
                  value={checkOut}
                  onChange={(value) => changeStay(() => setCheckOut(value))}
                />
                <label>{translate("Guests")}<select
                    value={count}
                    onChange={(e) => changeStay(() => setCount(e.target.value))}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {translate(`${n} ${n === 1 ? "guest" : "guests"}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>{translate("Room type")}<select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">{translate("All room types")}</option>
                    {catalog.map((type) => (
                      <option key={type.type_code} value={type.type_code}>
                        {translate(type.type_name)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>{translate("Max price (₸/night)")}<input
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
                <label>{translate("Sort by")}<select
                    value={priceOrder}
                    onChange={(e) => setPriceOrder(e.target.value)}
                  >
                    <option value="default">{translate("Default order")}</option>
                    <option value="asc">{translate("Price: low to high")}</option>
                    <option value="desc">{translate("Price: high to low")}</option>
                  </select>
                </label>
                <button
                  className="button search-submit"
                  disabled={busy || searching || !today}
                >
                  <Search size={18} />
                  {translate(searching ? "Searching…" : "Search rooms")}
                </button>
                <div className="search-filter-actions">
                  {invalidPrice && (
                    <p id="price-limit-error" role="alert">{translate("Enter a price of 0 KZT or more.")}</p>
                  )}
                  <button
                    className="text-button"
                    type="button"
                    onClick={resetFilters}
                  >{translate("Reset filters")}</button>
                </div>
              </form>
              {catalogError && (
                <div role="alert" className="notice error">
                  {translate(catalogError)}{" "}
                  <button className="text-button" type="button" onClick={() => setCatalogRevision((value) => value + 1)}>{translate("Retry room types")}</button>
                </div>
              )}
              {searched && (
                <div className="section-title">
                  <h2>{translate("Available rooms")}</h2>
                  <span className="muted">
                    {dateLabel(checkIn, locale)} — {dateLabel(checkOut, locale)}
                  </span>
                </div>
              )}
              {searchResult.status === "loading" ? (
                <p role="status" className="muted">{translate("Checking availability…")}</p>
              ) : searchResult.status === "error" ? (
                <div role="alert" className="notice error">
                  {translate(searchResult.message)}
                </div>
              ) : searched && matchingTypes.length === 0 ? (
                <div className="empty">
                  <BedDouble />
                  <h3>{translate(selectedRoomType
                    ? `No ${selectedRoomType.type_name} rooms are available for these dates`
                    : "No rooms available for these dates")}</h3>
                  <p>{translate("Try different dates or fewer guests.")}</p>
                </div>
              ) : searched && visibleTypes.length === 0 ? (
                <div className="empty">
                  <h3>{translate("No rooms match your current budget")}</h3>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={resetFilters}
                  >{translate("Reset filters")}</button>
                </div>
              ) : searched ? (
                <div className="room-grid">
                  {visibleTypes.map((type) => (
                    <article className="room-card" key={type.type_code}>
                      <RoomGallery room={type} />
                      <div className="room-body">
                        <div className="room-title">
                          <h3>{translate(type.type_name)}</h3>
                          <span>
                            <Users size={15} />{translate(" up to ")}{type.capacity}
                          </span>
                        </div>
                        <p>
                          {translate(type.description ||
                            `${type.type_name} for up to ${type.capacity} guests.`)}
                        </p>
                        <RoomFacts room={type} />
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setDetails({ room: type })}
                        >{translate("View Details ")}<ChevronRight size={15} />
                        </button>
                        <div className="price">
                          {money(type.base_rate, locale)} <small>{translate("/ night")}</small>
                        </div>
                        <div className="room-footer">
                          <span className="availability">
                            {translate(type.available)}{translate(" available")}{translate(staff && type.room_numbers?.length
                              ? ` · ${type.room_numbers.length === 1 ? "Room" : "Rooms"} ${type.room_numbers.join(", ")}`
                              : "")}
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
                          >{translate("Book room ")}<ArrowRight size={15} />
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
            <p role="status" className="muted">{translate("Loading…")}</p>
          )}
          {tab === "finance" && finance && !dataLoading && (
            <>
              <div className="panel finance-filter">
                <form
                  className="finance-filter-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (
                      !financeFromInput ||
                      !financeToInput ||
                      financeFromInput > financeToInput
                    ) {
                      setError("The period start must not be after its end.");
                      return;
                    }
                    setError("");
                    setFinanceFrom(financeFromInput);
                    setFinanceTo(financeToInput);
                  }}
                >
                  <label>
                    {translate("From")}
                    <input
                      type="date"
                      required
                      value={financeFromInput}
                      onChange={(event) =>
                        setFinanceFromInput(event.target.value)
                      }
                    />
                  </label>
                  <label>
                    {translate("To")}
                    <input
                      type="date"
                      required
                      value={financeToInput}
                      onChange={(event) =>
                        setFinanceToInput(event.target.value)
                      }
                    />
                  </label>
                  <button className="button small" disabled={busy}>
                    {translate("Apply period")}
                  </button>
                </form>
                <p className="muted">
                  {translate(
                    "This period applies to the four summary cards and charts; room performance is current, the payments table shows the latest records, and the monthly table shows the last 12 months.",
                  )}
                </p>
                <p className="muted">
                  {translate("Inclusive hotel-local dates (")}
                  {dateLabel(finance.analytics.from, locale)} {translate("–")}{" "}
                  {dateLabel(finance.analytics.to, locale)}
                  {translate(
                    "). Money is grouped by payment creation date; booking counts by booking creation date. Cancellations count bookings currently marked cancelled, not cancellations made during the period.",
                  )}
                </p>
              </div>
              <div className="finance-grid">
                <article className="panel finance-metric">
                  <small>{translate("Confirmed receipts")}</small>
                  <strong>
                    {money(finance.analytics.metrics.collected_revenue, locale)}
                  </strong>
                  <span className="muted">
                    {translate("Payment status: paid; created in selected period")}
                  </span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Expected payments")}</small>
                  <strong>
                    {money(finance.analytics.metrics.pending_payments, locale)}
                  </strong>
                  <span className="muted">
                    {translate("Payment status: pending; created in selected period")}
                  </span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Bookings")}</small>
                  <strong>{finance.analytics.metrics.booking_count}</strong>
                  <span className="muted">
                    {translate("All statuses; created in selected period")}
                  </span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Cancellations")}</small>
                  <strong>{finance.analytics.metrics.cancelled_count}</strong>
                  <span className="muted">
                    {translate("Currently cancelled bookings created in this period")}
                  </span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Value of active bookings")}</small>
                  <strong>
                    {money(finance.summary.active_booking_value, locale)}
                  </strong>
                  <span className="muted">
                    {translate("All pending and confirmed bookings")}
                  </span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Current occupancy")}</small>
                  <strong>
                    {finance.summary.occupied_rooms} {translate("/")}{" "}
                    {finance.summary.total_rooms}
                  </strong>
                  <span className="muted">
                    {finance.summary.total_rooms
                      ? `${Math.round(
                          (finance.summary.occupied_rooms /
                            finance.summary.total_rooms) *
                            100,
                        )}% ${translate("of rooms occupied")}`
                      : translate("No rooms configured")}
                  </span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Active bookings")}</small>
                  <strong>{finance.summary.active_bookings}</strong>
                  <span className="muted">{translate("Pending or confirmed")}</span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Today’s arrivals / departures")}</small>
                  <strong>
                    {finance.summary.arrivals_today} {translate("/")}{" "}
                    {finance.summary.departures_today}
                  </strong>
                  <span className="muted">{translate("Confirmed stays")}</span>
                </article>
                <article className="panel finance-metric">
                  <small>{translate("Rooms under maintenance")}</small>
                  <strong>{finance.summary.maintenance_rooms}</strong>
                  <span className="muted">
                    {finance.summary.ready_rooms} {translate("operational rooms")}
                  </span>
                </article>
              </div>
              <FinanceCharts
                revenueSeries={finance.analytics.revenueSeries}
                revenueByRoomType={finance.analytics.revenueByRoomType}
                bookingStatuses={finance.analytics.bookingStatuses}
                granularity={finance.analytics.granularity}
                forecast={finance.analytics.forecast}
              />
              <div className="section-title">
                <h2>{translate("Room category performance")}</h2>
                <button
                  className="button secondary small"
                  disabled={busy}
                  onClick={refresh}
                >{translate("Refresh dashboard")}</button>
              </div>
              <DataTable
                label="Room category performance"
                rows={finance.roomTypes}
                sortValues={{
                  "Room category": (t) => t.type_name,
                  "Total rooms": (t) => t.total_rooms,
                  Occupied: (t) => t.occupied_rooms,
                  Occupancy: (t) => t.total_rooms ? t.occupied_rooms / t.total_rooms : null,
                  Maintenance: (t) => t.maintenance_rooms,
                  "Active bookings": (t) => t.active_bookings,
                  "Booked nights": (t) => t.booked_nights,
                  "Average active rate / night": (t) => Number(t.average_nightly_rate),
                  "Booking value": (t) => Number(t.active_booking_value),
                }}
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
                    <SortableHeader column="Room category" />
                    <SortableHeader column="Total rooms" />
                    <SortableHeader column="Occupied" />
                    <SortableHeader column="Occupancy" />
                    <SortableHeader column="Maintenance" />
                    <SortableHeader column="Active bookings" />
                    <SortableHeader column="Booked nights" />
                    <SortableHeader column="Average active rate / night" />
                    <SortableHeader column="Booking value" />
                  </tr>
                }
              >
                {(type) => (
                  <tr key={type.type_code}>
                    <td>
                      {translate(type.type_name)}
                      <small>{type.type_code}</small>
                    </td>
                    <td>{type.total_rooms}</td>
                    <td>{type.occupied_rooms}</td>
                    <td>
                      {translate(type.total_rooms
                        ? `${Math.round(
                            (type.occupied_rooms / type.total_rooms) * 100,
                          )}%`
                        : "—")}
                    </td>
                    <td>{type.maintenance_rooms}</td>
                    <td>{type.active_bookings}</td>
                    <td>{type.booked_nights}</td>
                    <td>{money(type.average_nightly_rate, locale)}</td>
                    <td>{money(type.active_booking_value, locale)}</td>
                  </tr>
                )}
              </DataTable>
              <div className="section-title">
                <h2>{translate("Recent payments")}</h2>
                <span className="muted">{translate("Latest 25 records")}</span>
              </div>
              <DataTable
                label="Recent payments"
                rows={finance.payments}
                defaultCompare={newestEvent}
                defaultOrderLabel="Newest first"
                sortValues={{
                  Date: (p) => Date.parse(p.created_at),
                  "Booking / room": (p) => p.booking_id,
                  Guest: (p) => p.full_name,
                  Method: (p) => p.method,
                  Status: (p) => p.status,
                  Amount: (p) => Number(p.amount),
                }}
                searchValues={(p) => [
                  p.created_at,
                  dateTimeLabel(p.created_at, hotelTimeZone),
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
                    <SortableHeader column="Date" />
                    <SortableHeader column="Booking / room" />
                    <SortableHeader column="Guest" />
                    <SortableHeader column="Method" />
                    <SortableHeader column="Status" />
                    <SortableHeader column="Amount" />
                  </tr>
                }
              >
                {(payment) => (
                  <tr key={payment.payment_id}>
                    <td>
                      {dateTimeLabel(payment.created_at, hotelTimeZone)}
                    </td>
                    <td>
                      {payment.booking_id}
                      <small>{translate("Room ")}{payment.room_number}</small>
                    </td>
                    <td>{payment.full_name}</td>
                    <td>
                      {translate(payment.method === "kaspi_qr" ? "Kaspi QR" : "Card")}
                    </td>
                    <td>
                      <span
                        className={`badge ${payment.status === "paid" ? "confirmed" : payment.status === "pending" ? "pending" : "cancelled"}`}
                      >
                        {translate(payment.status)}
                      </span>
                    </td>
                    <td>{money(payment.amount, locale)}</td>
                  </tr>
                )}
              </DataTable>
              <div className="section-title">
                <h2>{translate("Monthly bookings and payments")}</h2>
                <span className="muted">{translate("Last 12 months")}</span>
              </div>
              <p className="muted">{translate("Bookings and payment records are grouped by their creation month.")}</p>
              <DataTable
                label="Monthly bookings and payments"
                rows={finance.monthly}
                sortValues={{
                  Month: (m) => m.month,
                  Bookings: (m) => m.booking_count,
                  Cancelled: (m) => m.cancelled_bookings,
                  "Booked nights": (m) => m.booked_nights,
                  "Booking value": (m) => Number(m.booked_value),
                  Paid: (m) => Number(m.paid_amount),
                  "Awaiting payment": (m) => Number(m.pending_amount),
                }}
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
                    <SortableHeader column="Month" />
                    <SortableHeader column="Bookings" />
                    <SortableHeader column="Cancelled" />
                    <SortableHeader column="Booked nights" />
                    <SortableHeader column="Booking value" />
                    <SortableHeader column="Paid" />
                    <SortableHeader column="Awaiting payment" />
                  </tr>
                }
              >
                {(month) => (
                  <tr key={month.month}>
                    <td>{translate(month.month.slice(5))}/{translate(month.month.slice(0, 4))}</td>
                    <td>{month.booking_count}</td>
                    <td>{month.cancelled_bookings}</td>
                    <td>{month.booked_nights}</td>
                    <td>{money(month.booked_value, locale)}</td>
                    <td>{money(month.paid_amount, locale)}</td>
                    <td>{money(month.pending_amount, locale)}</td>
                  </tr>
                )}
              </DataTable>
              <p className="notice finance-note">{translate("Payments are simulated in this demo; no money is collected. Pending amounts are not counted as collected revenue.")}</p>
            </>
          )}
          {tab === "cancellations" &&
            (user?.role === "reception" || (canManage && tableTarget)) &&
            !dataLoading && (
              <>
                <div className="profile-actions">
                  <button className="button secondary small" disabled={busy} onClick={refresh}>{translate("Refresh requests")}</button>
                  {user?.role === "reception" && (
                    <button
                      className="button secondary small"
                      onClick={() => {
                        setTableTarget(undefined);
                        setShowCancellationHistory((show) => !show);
                      }}
                    >
                      {translate(showCancellationHistory ? "Back to working requests" : "View request history")}
                    </button>
                  )}
                </div>
                <DataTable
                  key={`${tableVersion}/${showCancellationHistory}`}
                  label="Cancellation requests"
                  className="staff-table cancellation-table"
                  rows={requests.filter((b) => showCancellationHistory
                    ? b.cancellation_status !== "pending"
                    : b.cancellation_status === "pending" || b.cancellation_status === "approved")}
                  emptyMessage="No cancellation requests."
                  rowId={(b) => b.booking_id}
                  focus={tableTarget}
                  defaultCompare={upcomingArrivals(today)}
                  defaultOrderLabel="Upcoming arrivals first"
                  sortValues={{ Stay: (b) => b.check_in, Guest: (b) => b.full_name, Decision: cancellationRequestLabel }}
                  searchValues={(b) => [
                    b.booking_id,
                    b.room_number,
                    b.full_name,
                    b.check_in,
                    b.check_out,
                    dateLabel(b.check_in, locale),
                    dateLabel(b.check_out, locale),
                  ]}
                  filters={{ Decision: cancellationRequestLabel, Arrival: (b) => b.check_in }}
                  filterLabels={{ Arrival: dateLabel }}
                  filterOptions={{ Decision: showCancellationHistory
                    ? [cancellationLabels.approved, cancellationLabels.rejected, cancellationLabels.closed]
                    : [cancellationLabels.pending, cancellationLabels.approved] }}
                  header={
                    <tr>
                      <th>{translate("Booking / room")}</th>
                      <SortableHeader column="Guest" />
                      <SortableHeader column="Stay" />
                      <th>{translate("Reason")}</th>
                      <SortableHeader column="Decision">{translate("Request status")}</SortableHeader>
                      <th>{translate("Refund")}</th>
                      <th>{translate("Actions")}</th>
                    </tr>
                  }
                >
                  {(b, highlighted) => {
                    const refund = b.cancellation_payment?.refund_status;
                    const canProcessRefund = canReceive && demoRefundEnabled &&
                      b.cancellation_status === "approved" &&
                      (refund === "pending" || refund === "failed");
                    return (
                      <tr key={b.booking_id} data-highlighted={highlighted || undefined}>
                        <td>
                          <strong>№ {b.room_number}</strong>
                          <small>{b.booking_id}</small>
                        </td>
                        <td>{b.full_name}</td>
                        <td>
                          {dateLabel(b.check_in, locale)} — {dateLabel(b.check_out, locale)}
                        </td>
                        <td className="request-cell">
                          <CancellationReason request={b} />
                        </td>
                        <td>
                          <span className={`badge ${b.cancellation_status === "approved" ? "confirmed" : b.cancellation_status === "pending" ? "pending" : ""}`}>
                            {translate(cancellationRequestLabel(b))}
                          </span>
                        </td>
                        <td><StaffRefundStatus request={b} needsAction={canProcessRefund} /></td>
                        <td>
                          <div className="table-actions">
                            {user?.role === "reception" && b.cancellation_status === "pending" && (
                              <button
                                className="button small"
                                disabled={busy}
                                onClick={() => {
                                  setError("");
                                  setApproval(b);
                                }}
                              >{translate("Approve cancellation")}</button>
                            )}
                            <button className="button secondary small" onClick={() => viewGuest(b)}>{translate("Contact guest")}</button>
                            {canProcessRefund && (
                                <>
                                  <button
                                    className="button secondary small"
                                    disabled={busy}
                                    onClick={() => processDemoRefund(b.booking_id, "complete")}
                                  >
                                    {translate(refund === "failed" ? "Retry demo refund" : "Complete demo refund")}
                                  </button>
                                  {refund === "pending" && (
                                    <button
                                      className="button secondary small"
                                      disabled={busy}
                                      onClick={() => processDemoRefund(b.booking_id, "fail")}
                                    >{translate("Simulate refund failure")}</button>
                                  )}
                                </>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  }}
                </DataTable>
              </>
            )}
          {tab === "bookings" && !dataLoading && (
            <>
              <div className="toolbar">
                <div>
                  <h2 id="my-bookings">
                    {translate(user?.role === "guest" ? "Your bookings" : "Bookings list")}
                  </h2>
                  <p className="muted">
                    {translate(staff ? staffBookings.length : guestBookings.length)}{translate(" records")}{translate(user?.role === "housekeeping"
                      ? " · Guest contact details are hidden"
                      : "")}
                  </p>
                </div>
                {staff ? (
                  <div className="table-controls booking-date-controls">
                    <DateField label="Arrivals on" value={staffArrival} onChange={setStaffArrival} />
                    {staffArrival && (
                      <button className="button secondary" onClick={() => setStaffArrival("")}>{translate("All dates")}</button>
                    )}
                  </div>
                ) : (
                  <div className="guest-booking-controls">
                    <StayDateFilter dates={guestStayDates} onChange={(dates) => {
                      setGuestStayDates(dates);
                      setTableTarget(undefined);
                    }} />
                    <label>{translate("Order")}<select value={guestBookingOrder} onChange={(event) =>
                        setGuestBookingOrder(event.target.value === "newest" ? "newest" : "upcoming")
                      }>
                        <option value="upcoming">{translate("Upcoming first")}</option>
                        <option value="newest">{translate("Newest first")}</option>
                      </select>
                    </label>
                    {guestFocusedId && (
                      <button className="button secondary small" onClick={() => setTableTarget(undefined)}>{translate("Show all bookings")}</button>
                    )}
                  </div>
                )}
              </div>
              {bookings.length === 0 || (!staff && guestBookings.length === 0) ? (
                <div className="empty">
                  <CalendarDays />
                  {bookings.length
                    ? <h3>{translate("No bookings overlap these stay dates")}</h3>
                    : <><h3>{translate("No bookings yet")}</h3><p>{translate("Your bookings will appear here.")}</p></>}
                </div>
              ) : !staff && !!user ? (
                <div className="guest-booking-grid">
                  {guestBookings.map((b) => (
                    <article
                      className="guest-booking-card panel"
                      key={b.booking_id}
                      data-highlighted={b.booking_id === guestHighlightedId || undefined}
                      ref={b.booking_id === guestHighlightedId ? guestHighlightedCard : undefined}
                    >
                      <div className="booking-card-head">
                        <h3>
                          <button type="button" className="text-button booking-type-link" disabled={busy} onClick={() => viewBookedRoom(b)}>
                            {translate(b.type_name || "Stay")}
                          </button>
                        </h3>
                        <BookingStatusBadge booking={b} />
                      </div>
                      <small className="booking-id">{translate("Booking ")}{b.booking_id}</small>
                      <GuestCancellationSummary booking={b} />
                      {b.room_number && isCurrentStay(b, today) && <p>{translate("Room № ")}{b.room_number}</p>}
                      <dl className="profile-details stay-details">
                        <div><dt>{translate("Check-in")}</dt><dd>{dateLabel(b.check_in, locale)}</dd></div>
                        <div><dt>{translate("Check-out")}</dt><dd>{dateLabel(b.check_out, locale)}</dd></div>
                        <div><dt>{translate("Guest")}</dt><dd>{b.full_name}<small>{b.email}</small></dd></div>
                        <div><dt>{translate("Total")}</dt><dd>{money(b.total || 0, locale)}<small>{money(b.booked_rate, locale)}{translate(" / night")}</small></dd></div>
                      </dl>
                      <p className="booking-id">{translate("Special request: ")}{b.special_request || "—"}</p>
                      <div className="booking-card-actions">
                        <BookingAction
                          label="Pay"
                          busy={busy}
                          unavailable={guestPaymentUnavailable(b)}
                          onClick={() => setPaymentBooking(b)}
                        />
                        {b.cancellation_status ? <GuestCancellation booking={b} /> : (
                          <BookingAction
                            label="Request cancellation"
                            secondary
                            busy={busy}
                            unavailable={guestCancellationUnavailable(b)}
                            onClick={() => {
                              setError("");
                              setCancellationRequest(b);
                            }}
                          />
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <DataTable
                  key={tableVersion}
                  label="Bookings list"
                  rows={staffBookings}
                  emptyMessage="No bookings match these dates."
                  rowId={(b) => b.booking_id}
                  focus={tableTarget}
                  highlightId={newestBookingId}
                  defaultCompare={newestBookingId ? newestBooking : upcomingArrivals(today)}
                  defaultOrderLabel={newestBookingId ? "Newest first" : "Upcoming arrivals first"}
                  sortValues={{
                    "Booking / room": (b) => b.room_number ?? b.booking_id,
                    Guest: (b) => b.full_name ?? b.email,
                    Stay: (b) => b.check_in,
                    Price: (b) => b.total == null ? null : Number(b.total),
                    Status: bookingStatusLabel,
                    Floor: (b) => b.floor,
                  }}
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
                    dateLabel(b.check_in, locale),
                    dateLabel(b.check_out, locale),
                    b.special_request,
                  ]}
                  filters={{
                    Status: bookingStatusLabel,
                    ...(canReceive
                      ? { "Room type": (b: Booking) => b.type_name }
                      : { Floor: (b: Booking) => String(b.floor ?? "Not recorded") }),
                  }}
                  className="booking-table staff-table"
                  header={
                    <tr>
                      <SortableHeader column="Booking / room" />
                      {user?.role === "housekeeping" ? <SortableHeader column="Floor" /> : <SortableHeader column="Guest" />}
                      <SortableHeader column="Stay" />
                      {user?.role !== "housekeeping" && <SortableHeader column="Price" />}
                      <SortableHeader column="Status" />
                      <th>{translate("Special request")}</th>
                      {canReceive && <th>{translate("Cancellation request")}</th>}
                      {(canManage || user?.role === "guest") && (
                        <th>{translate("Actions")}</th>
                      )}
                      {canReceive && <th>{translate("Reception")}</th>}
                    </tr>
                  }
                >
                  {(b, highlighted) => (
                    <tr key={b.booking_id} data-highlighted={highlighted || undefined}>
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
                      {user?.role === "housekeeping" ? (
                        <td>{translate(b.floor ?? "Not recorded")}</td>
                      ) : (
                        <td>
                          {b.full_name}
                          <small>{b.email}</small>
                          {canReceive && (
                            <button className="text-button" onClick={() => viewGuest(b)}>{translate("Contact guest")}</button>
                          )}
                        </td>
                      )}
                      <td>
                        {dateLabel(b.check_in, locale)} — {dateLabel(b.check_out, locale)}
                        <small>
                          {translate(b.type_name || "Stay")}
                          {translate(b.guests
                            ? ` · ${b.guests} ${b.guests === 1 ? "guest" : "guests"}`
                            : "")}
                        </small>
                      </td>
                      {user?.role !== "housekeeping" && (
                        <td>
                          <strong>{money(b.total || 0, locale)}</strong>
                          <small>{money(b.booked_rate, locale)}{translate(" / night")}</small>
                        </td>
                      )}
                      <td>
                        <span className={`badge ${b.status}`}>
                          {translate(bookingStatusLabel(b))}
                        </span>
                      </td>
                      <td className="request-cell">
                        {b.special_request || "—"}
                      </td>
                      {canReceive && (
                         <td>
                           {b.cancellation_status === "pending" || b.cancellation_status === "approved" ? (
                             <button
                               type="button"
                               className={`badge badge-button ${b.cancellation_status === "pending" ? "pending" : "confirmed"}`}
                               onClick={() => navigate("cancellations", { id: b.booking_id, query: b.booking_id })}
                             >
                               {translate(cancellationRequestLabel(b))}
                             </button>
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
                              >{translate("Pay now")}</button>
                            )}
                          {user?.role === "guest" &&
                            (b.cancellation_status === "pending" ? (
                              <small>{translate("Cancellation request pending")}</small>
                            ) : b.cancellation_status ? (
                              <small>{translate("Cancellation request:")}{" "}
                                {translate(cancellationRequestLabel(b))}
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
                                >{translate("Request cancellation")}</button>
                              )
                            ))}
                          {canManage && b.status === "pending" && (
                            <button
                              className="text-button"
                              disabled={busy}
                              onClick={() => setPendingCancellation(b)}
                            >{translate("Cancel booking")}</button>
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
                            >{translate("Edit")}</button>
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
                              >{translate("Check out")}</button>
                            ) : isDuringStay(b, today) && (
                              <button
                                type="button"
                                className="button small"
                                disabled={busy}
                                onClick={() => setCheckInBookingId(b.booking_id)}
                              >{translate("Check in")}</button>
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
              key={tableVersion}
              label="Guests"
              className="staff-table guests-table"
              rows={guests}
              rowId={(g) => g.guest_id}
              focus={tableTarget}
              defaultCompare={(a, b) => a.full_name.localeCompare(b.full_name) || a.guest_id.localeCompare(b.guest_id)}
              defaultOrderLabel="Name A–Z"
              sortValues={{ Name: (g) => g.full_name, Email: (g) => g.email }}
              searchValues={(g) => [g.full_name, g.email, g.phone, g.guest_id]}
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
                  <SortableHeader column="Name" />
                  <SortableHeader column="Email">{translate("Contact information")}</SortableHeader>
                  <th>{translate("ID")}</th>
                  <th>{translate("Actions")}</th>
                </tr>
              }
            >
              {(g, highlighted) => (
                <tr key={g.guest_id} data-highlighted={highlighted || undefined}>
                  <td>
                    <strong>{g.full_name}</strong>
                  </td>
                  <td><GuestContactInformation guest={g} /></td>
                  <td>
                    <small>{g.guest_id}</small>
                  </td>
                  <td>
                    <div className="table-actions">
                      {(canManage ||
                        (user?.role === "steward" &&
                          g.correction_allowed)) && (
                        <button
                          className="text-button"
                          onClick={() => setEditGuest(g)}
                        >{translate("Edit")}</button>
                      )}
                      {canManage && (
                        <button
                          disabled={busy || !g.correction_authorizable}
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
                          {translate(g.correction_allowed && !g.correction_authorizable
                            ? "Permission active"
                            : "Authorize corrections")}
                        </button>
                      )}
                      {user?.role === "steward" && !g.correction_allowed && (
                        <small>{translate("Manager permission required")}</small>
                      )}
                      {user?.role === "reception" && (
                        <span className="muted">{translate("View only")}</span>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </DataTable>
          )}
          {tab === "inventory" && !dataLoading && (
            <>
              <div className="section-title">
                <h2>{translate("Room types and rates")}</h2>
                <span className="muted">{translate("Rate changes apply to new bookings")}</span>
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
                    <h3>{translate(t.type_name)}</h3>
                    <p className="muted">{translate("Up to ")}{t.capacity}{translate(" guests · ")}{t.type_code}
                    </p>
                    <label>{translate("Nightly rate (KZT)")}<input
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
                      />{translate("Available for booking")}</label>
                    {canManage && (
                      <button className="button secondary" disabled={busy}>{translate("Save rate")}</button>
                    )}
                  </form>
                ))}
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
                  <label>{translate("New room number")}<input
                      required
                      maxLength={10}
                      placeholder={translate("e.g. 302")}
                      value={newRoom}
                      onChange={(e) => setNewRoom(e.target.value)}
                    />
                  </label>
                  <label>{translate("Room type")}<select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value)}
                    >
                      {inventory.map((t) => (
                        <option key={t.type_code} value={t.type_code}>
                          {translate(t.type_name)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button disabled={busy} className="button">{translate("Add room")}</button>
                </form>
              )}
              <div className="section-title">
                <h2>{translate("Physical rooms")}</h2>
                <span className="muted">{rooms.length}{translate(" rooms")}</span>
              </div>
              <DataTable
                key={tableVersion}
                label="Physical rooms"
                rowId={(r) => String(r.room_id)}
                focus={tableTarget}
                rows={rooms}
                sortValues={{
                  Room: (r) => r.room_number,
                  "Room type": (r) => r.type_code,
                  Condition: (r) => r.operational_status,
                }}
                searchValues={(r) => [r.room_number, r.type_code]}
                filters={{
                  "Room type": (r) => r.type_code,
                  Condition: (r) => r.operational_status,
                }}
                header={
                  <tr>
                    <SortableHeader column="Room" />
                    <SortableHeader column="Room type" />
                    <SortableHeader column="Condition" />
                    {canManage && <th>{translate("Action")}</th>}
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
                        {translate(r.operational_status === "ready"
                          ? "Ready"
                          : "Maintenance")}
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
                          {translate(r.operational_status === "ready"
                            ? "Set maintenance"
                            : "Set ready")}
                        </button>
                        {user?.role === "admin" && <button className="text-button room-delete" disabled={busy}
                          onClick={() => setDeleteRoom(r)}>{translate("Delete room")}</button>}
                      </td>
                    )}
                  </tr>
                )}
              </DataTable>
            </>
          )}
          {tab === "quality" && quality && !dataLoading && (
            <>
              <div className="panel">
                <h2>{translate("Duplicate contacts")}</h2>
                <p className="muted">{translate("Matching emails may need a manual review. Guest records are not merged automatically.")}</p>
                {quality.duplicates.length ? (
                  quality.duplicates.map((d) => (
                    <p key={d.email}>
                      {d.email} <strong>· {d.count}{translate(" records")}</strong>
                    </p>
                  ))
                ) : (
                  <p className="quality-ok">
                    <Check size={18} />{translate(" No duplicate emails")}</p>
                )}
              </div>
              <div className="section-title">
                <h2>{translate("Change log")}</h2>
                <span className="muted">{translate("Last 100 events")}</span>
              </div>
              <DataTable
                label="Change log"
                rows={quality.audit}
                defaultCompare={newestEvent}
                defaultOrderLabel="Newest first"
                sortValues={{
                  Time: (a) => Date.parse(a.created_at),
                  Action: (a) => a.action,
                  Record: (a) => a.entity_id,
                  Role: (a) => roles[a.role as keyof typeof roles] || a.role,
                }}
                searchValues={(a) => [a.created_at, dateTimeLabel(a.created_at, hotelTimeZone), a.action, a.entity_id]}
                filters={{
                  Role: (a) => roles[a.role as keyof typeof roles] || a.role,
                  Action: (a) => a.action,
                }}
                emptyMessage="No changes yet."
                header={
                  <tr>
                    <SortableHeader column="Time" />
                    <SortableHeader column="Action" />
                    <SortableHeader column="Record" />
                    <SortableHeader column="Role" />
                  </tr>
                }
              >
                {(a) => (
                  <tr key={a.id}>
                    <td>
                      {dateTimeLabel(a.created_at, hotelTimeZone)}
                    </td>
                    <td>{translate(a.action)}</td>
                    <td>{a.entity_id}</td>
                    <td>{translate(roles[a.role as keyof typeof roles] || a.role)}</td>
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
                setGuestStayDates(emptyStayDates);
                navigate("bookings");
              }}
              onFindRoom={() => navigate("search")}
            />
          )}
          {tab === "profile" && user && user.role !== "guest" && (
            <section className="panel profile-form staff-profile">
              <div className="profile-banner"><span className="profile-avatar"><UserRound size={28} /></span><div><h2>{translate(roles[user.role])}</h2><p>{translate("Staff account")}</p></div></div>
              <dl className="profile-details">
                <div>
                  <dt>{translate("Account email")}</dt>
                  <dd>{user.email}</dd>
                </div>
                <div>
                  <dt>{translate("Role")}</dt>
                  <dd>{translate(roles[user.role])}</dd>
                </div>
              </dl>
              <div className="profile-actions">{passwordButton}</div>
              <h3>{translate("Work shortcuts")}</h3>
              <div className="profile-shortcuts">{nav.filter((n) => n.show && n.id !== "profile").map((n) => <button key={n.id} type="button" className="button secondary" onClick={() => navigate(n.id)}><n.icon size={18} />{translate(n.label)}<ChevronRight size={16} /></button>)}</div>
            </section>
          )}
          <footer>{translate("BIS project · Hotel Booking System")}</footer>
        </main>
      </div>
      {auth && (
        <Dialog
          title={translate(authTitles[auth])}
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
            {translate(auth === "login"
              ? "Sign in to view or create bookings."
              : auth === "register"
                ? "We’ll email you a link to finish creating your guest account."
                : auth === "forgot"
                  ? "Enter your account email to request a password reset."
                  : "Choose a password for your hotel account.")}
          </p>
          <form className="stack" onSubmit={authenticate}>
            {error && (
              <div className="notice error" role="alert">
                {translate(error)}
              </div>
            )}
            {auth === "register" && (
              <label>{translate("Full name")}<input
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
              <label>{translate("Email")}<input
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
                {translate(auth === "login" ? "Password" : "New password")}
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
                <small>{translate("At least 12 characters")}</small>
              </label>
            )}
            {(auth === "verify" || auth === "reset") && (
              <label>{translate("Confirm new password")}<input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>
            )}
            <button disabled={busy} className="button">
              {translate(busy
                ? "Please wait…"
                : auth === "forgot"
                  ? "Send reset link"
                  : authTitles[auth])}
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
              >{translate("Forgot password?")}</button>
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
              {translate(auth === "login"
                ? "No account? Register"
                : "Already registered? Sign in")}
            </button>
          </form>
        </Dialog>
      )}
      {details && (
        <Dialog title={translate(details.room.type_name)} onClose={() => setDetails(null)}>
          <div className="stack">
            {details.booking && (
              <dl className="profile-details stay-details">
                <div><dt>{translate("Booking")}</dt><dd>{details.booking.booking_id}</dd></div>
                <div><dt>{translate("Status")}</dt><dd><BookingStatusBadge booking={details.booking} /></dd></div>
                <div><dt>{translate("Check-in")}</dt><dd>{dateLabel(details.booking.check_in, locale)}</dd></div>
                <div><dt>{translate("Check-out")}</dt><dd>{dateLabel(details.booking.check_out, locale)}</dd></div>
                {details.booking.room_number && isCurrentStay(details.booking, today) && (
                  <>
                    <div><dt>{translate("Room number")}</dt><dd>{details.booking.room_number}</dd></div>
                    <div><dt>{translate("Floor")}</dt><dd>{translate(details.booking.floor ?? "Not available")}</dd></div>
                  </>
                )}
              </dl>
            )}
            <RoomGallery key={details.room.type_code} room={details.room} />
            <p>
              {translate(details.room.description ||
                `${details.room.type_name} for up to ${details.room.capacity} guests.`)}
            </p>
            <p>
              <Users size={16} />{translate(" Up to ")}{details.room.capacity}{translate(" guests")}</p>
            <h3>{translate("Room facilities")}</h3>
            <RoomFacts room={details.room} full />
            <div className="price">
              {money(details.booking?.booked_rate ?? details.room.base_rate, locale)} <small>{translate("/ night")}</small>
            </div>
            {!details.booking && <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                setDetails(null);
                if (!user) {
                  setAuth("login");
                  return;
                }
                setSelection(details.room);
                setSpecial("");
              }}
            >{translate("Select room ")}<ArrowRight size={15} />
            </button>}
          </div>
        </Dialog>
      )}
      {selection && (
        <Dialog
          title={translate("Booking details")}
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
                {translate(error)}
              </div>
            )}
            <RoomGallery key={selection.type_code} room={selection} />
            <RoomFacts room={selection} />
            <div className="booking-summary">
              <BedDouble size={28} />
              <div>
                <h3>{translate(selection.type_name)}</h3>
                <p>
                  {dateLabel(checkIn, locale)} — {dateLabel(checkOut, locale)} · {count}{translate(" guests")}</p>
              </div>
            </div>
            {staff && (
              <>
                <label>{translate("Guest")}<select
                    value={guestId}
                    onChange={(e) => setGuestId(e.target.value)}
                  >
                    <option value="">{translate("New guest")}</option>
                    {guests.map((g) => (
                      <option key={g.guest_id} value={g.guest_id}>
                        {g.full_name} · {g.email}
                      </option>
                    ))}
                  </select>
                </label>
                {!guestId && (
                  <>
                    <label>{translate("Full name")}<input
                        required
                        minLength={2}
                        maxLength={100}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                      />
                    </label>
                    <label>{translate("Email")}<input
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
            <label>{translate("Special request ")}<small>{translate("Optional · visible to hotel staff")}</small>
              <textarea
                maxLength={500}
                rows={3}
                value={special}
                onChange={(e) => setSpecial(e.target.value)}
                placeholder={translate("e.g. a quiet room")}
              />
            </label>
            <div className="total">
              <span>{translate("Estimated total for the stay")}<small>{money(selection.base_rate, locale)}{translate(" / night")}</small>
              </span>
              <strong>
                {money(
                  Number(selection.base_rate) *
                    Math.round(
                      (Date.parse(checkOut) - Date.parse(checkIn)) / 86400000,
                    ),
                  locale,
                )}
              </strong>
            </div>
            <p className="muted">
              {translate(user?.role === "guest"
                ? "The room is reserved when you book. Continue to demo payment from My bookings."
                : "A physical room is assigned when you confirm.")}
            </p>
            <button disabled={busy} className="button">
              {translate(busy
                ? "Booking…"
                : user?.role === "guest"
                  ? "Book room"
                  : "Confirm booking")}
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
          title={translate("Request cancellation")}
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
                {translate(error)}
              </div>
            )}
            <p>{translate("Booking ")}{cancellationRequest.booking_id}</p>
            <dl className="profile-details stay-details">
              <div>
                <dt>{translate("Room type")}</dt>
                <dd>{translate(cancellationRequest.type_name)}</dd>
              </div>
              <div>
                <dt>{translate("Check-in")}</dt>
                <dd>
                  <time dateTime={cancellationRequest.check_in}>
                    {dateLabel(cancellationRequest.check_in, locale)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>{translate("Check-out")}</dt>
                <dd>
                  <time dateTime={cancellationRequest.check_out}>
                    {dateLabel(cancellationRequest.check_out, locale)}
                  </time>
                </dd>
              </div>
            </dl>
            <CancellationReasonFields />
            <p className="muted">{translate("Your booking stays active while the request is reviewed.")}</p>
            <button className="button" disabled={busy}>
              {translate(busy ? "Sending request…" : "Send request")}
            </button>
          </form>
        </Dialog>
      )}
      {approval && (
        <Dialog
          title={translate("Approve cancellation")}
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
            {error && <p className="notice error" role="alert">{translate(error)}</p>}
            <CancellationRefundPreview booking={approval} />
            <CancellationDetails request={approval} />
            <button className="button" disabled={busy}>{translate("Approve cancellation")}</button>
          </form>
        </Dialog>
      )}
      {pendingCancellation && (
        <Dialog
          title={translate("Cancel booking")}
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
                {translate(error)}
              </div>
            )}
            <p>{translate("Cancel booking ")}{pendingCancellation.booking_id}{translate(" and release the room?")}</p>
            {pendingCancellation.cancellation_status && (
              <div>
                <strong>{translate("Cancellation request ")}{translate(cancellationRequestLabel(pendingCancellation))}</strong>
                <CancellationDetails request={pendingCancellation} />
                <CancellationRefundPreview booking={pendingCancellation} />
              </div>
            )}
            <button className="button" disabled={busy}>{translate("Cancel booking")}</button>
          </form>
        </Dialog>
      )}
      {edit && (
        <Dialog
          title={translate(`Booking ${edit.booking_id}`)}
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
                {translate(error)}
              </div>
            )}
            {edit.cancellation_status && (
              <div>
                <strong>{translate("Cancellation request ")}{translate(cancellationRequestLabel(edit))}</strong>
                <CancellationDetails request={edit} />
              </div>
            )}
            <DateField label="Check-in" required value={edit.check_in}
              onChange={(check_in) => setEdit({ ...edit, check_in })} />
            <DateField label="Check-out" required min={plusDay(edit.check_in, 1)}
              value={edit.check_out} onChange={(check_out) => setEdit({ ...edit, check_out })} />
            <label>{translate("Physical room")}<select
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
                      {translate(r.operational_status === "maintenance"
                        ? " · maintenance"
                        : "")}
                    </option>
                  ))}
              </select>
            </label>
            <label>{translate("Status")}<select
                value={edit.status}
                onChange={(e) => setEdit({ ...edit, status: e.target.value })}
              >
                {(["confirmed", "cancelled", "completed"] as const).map(
                  (id) => (
                    <option key={id} value={id}>
                      {translate(statuses[id])}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label>{translate("Special request")}<textarea
                maxLength={500}
                value={edit.special_request || ""}
                onChange={(e) =>
                  setEdit({ ...edit, special_request: e.target.value })
                }
              />
            </label>
            <p className="muted">{translate("The booked rate of ")}{money(edit.booked_rate, locale)}{translate(" / night is kept. Cancellation and completion are final.")}</p>
            {edit.status === "cancelled" && edit.cancellation_status === "pending" && (
              <CancellationRefundPreview booking={edit} />
            )}
            <button className="button" disabled={busy}>{translate("Save changes")}</button>
          </form>
        </Dialog>
      )}
      {editGuest && (
        <Dialog
          title={translate("Edit guest details")}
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
                const { changed } = await api<{ changed: boolean }>(`guests/${editGuest.guest_id}`, "PATCH", {
                  fullName: editGuest.full_name,
                  email: editGuest.email,
                });
                setEditGuest(null);
                refresh();
                setMessage(changed ? "Contact details updated" : "No changes to save");
              });
            }}
          >
            {error && (
              <div className="notice error" role="alert">
                {translate(error)}
              </div>
            )}
            <label>{translate("Name")}<input
                required
                minLength={2}
                maxLength={100}
                value={editGuest.full_name}
                onChange={(e) =>
                  setEditGuest({ ...editGuest, full_name: e.target.value })
                }
              />
            </label>
            <label>{translate("Contact email")}<input
                type="email"
                required
                value={editGuest.email}
                onChange={(e) =>
                  setEditGuest({ ...editGuest, email: e.target.value })
                }
              />
            </label>
            <p className="muted">{translate("This is the booking contact. The account sign-in email is not changed.")}</p>
            <button disabled={busy} className="button">{translate("Save corrections")}</button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
