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
const cancellationLabels = {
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
  checked_in_at: string | null;
  checked_out_at: string | null;
  booking_id: string;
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
export function cancellationRequestLabel(booking: Booking) {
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
  correction_allowed: boolean;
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
export const money = (value: string | number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "KZT",
    maximumFractionDigits: 2,
  }).format(Number(value));
export const dateLabel = (value: string, includeYear = false) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: includeYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(value.slice(0, 10) + "T00:00:00Z"));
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
