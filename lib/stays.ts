export type StayState = {
  status: string;
  cancellation_status: string | null;
  check_in: string;
  check_out: string;
  checked_in_at: string | Date | null;
  checked_out_at: string | Date | null;
};

export function isCurrentStay(booking: StayState, today: string) {
  return (
    booking.status === "confirmed" &&
    booking.cancellation_status !== "approved" &&
    Boolean(booking.checked_in_at) &&
    !booking.checked_out_at &&
    booking.check_in <= today &&
    today < booking.check_out
  );
}

export function hotelDateFormatter(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}
