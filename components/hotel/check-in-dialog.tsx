"use client";

import { useEffect, useState } from "react";
import { Dialog } from "./dialog";
import { api, dateLabel } from "./types";

type CheckInBooking = {
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  check_in: string;
  check_out: string;
  type_name: string;
};

export function CheckInDialog({
  bookingId,
  today,
  onClose,
  onConfirmed,
}: {
  bookingId: string;
  today: string;
  onClose: () => void;
  onConfirmed: () => void;
}) {
  const endpoint = `bookings/${encodeURIComponent(bookingId)}/check-in`;
  const [booking, setBooking] = useState<CheckInBooking | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ booking: CheckInBooking }>(endpoint)
      .then((data) => {
        if (active) setBooking(data.booking);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [endpoint]);

  async function confirm() {
    setSaving(true);
    setError("");
    try {
      await api(endpoint, "POST");
      onConfirmed();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check-in failed");
    } finally {
      setSaving(false);
    }
  }

  const duringStay =
    booking && today >= booking.check_in && today < booking.check_out;
  return (
    <Dialog
      title={`Check in · ${bookingId}`}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <div className="stack">
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {!booking && !error && <p role="status">Loading booking…</p>}
        {booking && (
          <>
            <dl className="profile-details stay-details">
              {booking.first_name && booking.last_name ? (
                <>
                  <div>
                    <dt>First name</dt>
                    <dd>{booking.first_name}</dd>
                  </div>
                  <div>
                    <dt>Last name</dt>
                    <dd>{booking.last_name}</dd>
                  </div>
                </>
              ) : (
                <div>
                  <dt>Full name</dt>
                  <dd>{booking.full_name}</dd>
                </div>
              )}
              {booking.email && (
                <div>
                  <dt>Contact email</dt>
                  <dd>{booking.email}</dd>
                </div>
              )}
              {booking.phone && (
                <div>
                  <dt>Phone</dt>
                  <dd>{booking.phone}</dd>
                </div>
              )}
              {booking.country && (
                <div>
                  <dt>Country</dt>
                  <dd>{booking.country}</dd>
                </div>
              )}
              <div>
                <dt>Check-in</dt>
                <dd>{dateLabel(booking.check_in, true)}</dd>
              </div>
              <div>
                <dt>Check-out</dt>
                <dd>{dateLabel(booking.check_out, true)}</dd>
              </div>
              <div>
                <dt>Room type</dt>
                <dd>{booking.type_name}</dd>
              </div>
            </dl>
            {!duringStay && (
              <p className="muted">
                Check-in is available during the booked stay.
              </p>
            )}
            <button
              className="button"
              disabled={!duringStay || saving}
              onClick={confirm}
            >
              {saving ? "Checking in…" : "Confirm check-in"}
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}
