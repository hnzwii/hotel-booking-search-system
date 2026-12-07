import { paymentCancellationBlock } from "@/lib/payment-availability";
import type { CancellationReason } from "@/lib/cancellation-reasons";

export type User = {
  account_id: string;
  email: string;
  role:
    "admin" | "guest" | "reception" | "manager" | "housekeeping" | "steward";
  guest_id: string | null;
};
export type RoomType = {
  type_code: string;
  type_name: string;
  capacity: number;
  base_rate: string;
  is_active: boolean;
  available: number;
  room_numbers?: string[];
};
export type Room = {
  room_id: number;
  room_number: string;
  floor: number | null;
  type_code: string;
  operational_status: "ready" | "maintenance";
};
export const cancellationLabels = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Declined",
  closed: "Closed — stay already started or completed",
};
export type CancellationPayment = {
  status: "paid" | "refunded";
  method: "card" | "kaspi_qr";
  amount: string;
  refund_status: "pending" | "failed" | "demo_completed" | "issued" | null;
};
export type Booking = {
  cancellation_status: keyof typeof cancellationLabels | null;
  cancellation_reason?: CancellationReason | null;
  cancellation_details?: string | null;
  cancellation_payment?: CancellationPayment | null;
  has_paid_payment?: boolean | null;
  checked_in_at: string | null;
  checked_out_at: string | null;
  booking_id: string;
  created_at: string;
  guest_id: string;
  room_id: number | null;
  check_in: string;
  check_out: string;
  status: string;
  booked_rate: string;
  special_request: string | null;
  guests?: number | null;
  room_number: string | null;
  floor: number | null;
  type_code: string;
  type_name: string;
  full_name?: string;
  email?: string;
  phone?: string | null;
  total?: string;
};
export function cancellationRequestLabel(booking: Pick<Booking, "cancellation_status">) {
  return booking.cancellation_status
    ? cancellationLabels[booking.cancellation_status]
    : "None";
}
export function canRequestCancellation(booking: Booking) {
  return (
    (booking.status === "confirmed" || booking.status === "pending") &&
    !booking.checked_in_at &&
    !booking.cancellation_status
  );
}
export function canPayBooking(booking: Booking) {
  return (
    booking.status === "pending" &&
    !paymentCancellationBlock(booking.cancellation_status)
  );
}
export type Guest = {
  guest_id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  correction_allowed: boolean;
  correction_authorizable?: boolean;
};
export type Quality = {
  duplicates: { email: string; count: number }[];
  audit: {
    id: string;
    action: string;
    entity_id: string;
    role: string;
    created_at: string;
  }[];
};
export const money = (value: string | number, locale = "en-GB") =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "KZT",
    maximumFractionDigits: 2,
  }).format(Number(value));
export function dateLabel(value: string, locale?: string) {
  if (locale && value) return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value.slice(0, 10) + "T00:00:00Z"));
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

export function dateTimeLabel(value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timeZone || "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.day}/${values.month}/${values.year} · ${values.hour}:${values.minute}:${values.second}`;
}
export const roles = {
  admin: "Administrator",
  guest: "Guest",
  reception: "Reception",
  manager: "Manager",
  housekeeping: "Housekeeping",
  steward: "Data quality",
};
export const statuses: Record<string, string> = {
  pending: "Awaiting payment",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
};
export function bookingStatusLabel(booking: Booking) {
  return booking.status === "confirmed" && booking.checked_in_at
    ? "Checked in"
    : statuses[booking.status];
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  headers?: Record<string, string>,
): Promise<T> {
  const result = await fetch(`/api/${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || "Request failed");
  return data;
}
