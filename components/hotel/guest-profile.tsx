import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import {
  api,
  bookingStatusLabel,
  cancellationLabels,
  canRequestCancellation,
  dateLabel,
  statuses,
  type Booking,
} from "./types";

type Profile = {
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
};

const stayDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const profileCancellationLabels = {
  ...cancellationLabels,
  pending: "Pending",
  rejected: "Rejected",
};

function ProfileCancellation({
  booking,
  onRequested,
}: {
  booking: Booking;
  onRequested: (bookingId: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const status = booking.cancellation_status;

  async function requestCancellation() {
    setSubmitting(true);
    setError("");
    try {
      await api(
        `cancellations/${encodeURIComponent(booking.booking_id)}`,
        "POST",
      );
      onRequested(booking.booking_id);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not request cancellation.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (status) {
    return (
      <p className="profile-cancellation muted" role="status">
        Cancellation request: {profileCancellationLabels[status]}
      </p>
    );
  }
  if (!canRequestCancellation(booking)) return null;

  return (
    <div className="profile-cancellation">
      <button
        className="text-button"
        type="button"
        disabled={submitting}
        onClick={requestCancellation}
      >
        {submitting ? "Sending request…" : "Request cancellation"}
      </button>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function GuestProfile({
  email,
  today,
  passwordButton,
  onViewBookings,
  onFindRoom,
}: {
  email: string;
  today: string;
  passwordButton: ReactNode;
  onViewBookings: () => void;
  onFindRoom: () => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const contactEmail = profile?.email.trim();
  const upcoming = bookings
    ?.filter(
      (booking) =>
        booking.status === "confirmed" &&
        booking.check_in >= today &&
        !booking.checked_in_at,
    )
    .sort((a, b) => a.check_in.localeCompare(b.check_in))[0];
  const isHistoryBooking = (booking: Booking) =>
    booking.status === "completed" ||
    booking.status === "cancelled" ||
    booking.check_out < today;
  const history = bookings?.filter(isHistoryBooking);
  const otherCancellationBookings = bookings?.filter(
    (booking) =>
      booking.booking_id !== upcoming?.booking_id &&
      !isHistoryBooking(booking) &&
      (booking.cancellation_status || canRequestCancellation(booking)),
  );

  useEffect(() => {
    let active = true;
    async function load() {
      const [details, bookingResult] = await Promise.allSettled([
        api<{ profile: Profile | null }>("profile"),
        api<{ bookings: Booking[] }>("bookings"),
      ]);
      if (!active) return;
      if (details.status === "fulfilled") {
        setProfile(details.value.profile);
        setFirstName(details.value.profile?.first_name ?? "");
        setLastName(details.value.profile?.last_name ?? "");
      } else {
        setError("Could not load your guest details.");
      }
      if (bookingResult.status === "fulfilled") {
        setBookings(bookingResult.value.bookings);
      }
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSaved(false);
    setError("");
    const first = firstName.trim();
    const last = lastName.trim();
    try {
      await api("profile", "PATCH", { firstName: first, lastName: last });
      setFirstName(first);
      setLastName(last);
      setProfile({
        ...profile,
        full_name: `${first} ${last}`,
        first_name: first,
        last_name: last,
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  function markCancellationPending(bookingId: string) {
    setBookings(
      (current) =>
        current?.map((booking) =>
          booking.booking_id === bookingId
            ? { ...booking, cancellation_status: "pending" }
            : booking,
        ) ?? null,
    );
  }

  return (
    <div className="profile-grid">
      <form className="panel" onSubmit={save}>
        <h2>Personal details</h2>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="notice success">
            Profile saved
          </p>
        )}
        <dl className="profile-details">
          <div>
            <dt>Account email</dt>
            <dd>{email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>Guest</dd>
          </div>
          {contactEmail &&
            contactEmail.toLowerCase() !== email.trim().toLowerCase() && (
              <div>
                <dt>Contact email</dt>
                <dd>{contactEmail}</dd>
              </div>
            )}
          {profile && profile.first_name == null && (
            <div>
              <dt>Saved name</dt>
              <dd className="profile-saved-name">{profile.full_name}</dd>
            </div>
          )}
        </dl>
        {loading ? (
          <p role="status" className="muted">
            Loading profile…
          </p>
        ) : profile ? (
          <>
            <label>
              First name
              <input
                autoComplete="given-name"
                required
                maxLength={100}
                value={firstName}
                disabled={saving}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  setSaved(false);
                }}
              />
            </label>
            <label>
              Last name
              <input
                autoComplete="family-name"
                required
                maxLength={100}
                value={lastName}
                disabled={saving}
                onChange={(e) => {
                  setLastName(e.target.value);
                  setSaved(false);
                }}
              />
            </label>
          </>
        ) : (
          !error && <p className="muted">Guest details are unavailable.</p>
        )}
        <div className="profile-actions">
          {profile && (
            <button disabled={saving} className="button">
              {saving ? "Saving…" : "Save name"}
            </button>
          )}
          {passwordButton}
        </div>
      </form>
      <section className="panel">
        <h2>Upcoming stay</h2>
        {loading ? (
          <p className="muted">Loading your bookings…</p>
        ) : bookings === null ? (
          <p className="muted">Could not load your bookings.</p>
        ) : upcoming ? (
          <>
            <dl className="profile-details stay-details">
              <div>
                <dt>Check-in</dt>
                <dd>
                  <time dateTime={upcoming.check_in}>
                    {stayDate.format(new Date(upcoming.check_in))}
                  </time>
                </dd>
              </div>
              {upcoming.check_out && (
                <div>
                  <dt>Check-out</dt>
                  <dd>
                    <time dateTime={upcoming.check_out}>
                      {stayDate.format(new Date(upcoming.check_out))}
                    </time>
                  </dd>
                </div>
              )}
              {upcoming.type_name && (
                <div>
                  <dt>Room type</dt>
                  <dd>{upcoming.type_name}</dd>
                </div>
              )}
              <div>
                <dt>Status</dt>
                <dd>
                  <span className="badge confirmed">{statuses.confirmed}</span>
                </dd>
              </div>
            </dl>
            <ProfileCancellation
              key={upcoming.booking_id}
              booking={upcoming}
              onRequested={markCancellationPending}
            />
            <a
              className="text-button"
              href="#my-bookings"
              onClick={(event) => {
                event.preventDefault();
                onViewBookings();
              }}
            >
              View my bookings
            </a>
          </>
        ) : (
          <>
            <p className="muted">No upcoming stays.</p>
            <button
              className="button secondary"
              type="button"
              onClick={onFindRoom}
            >
              Find a room
            </button>
          </>
        )}
      </section>
      <section
        className="panel profile-history"
        aria-labelledby="booking-history"
      >
        <h2 id="booking-history">Booking history</h2>
        {loading ? (
          <p role="status" className="muted">
            Loading booking history…
          </p>
        ) : !history ? (
          <p role="alert" className="muted">
            Could not load your booking history.
          </p>
        ) : history.length === 0 ? (
          <p className="muted">No past or cancelled bookings.</p>
        ) : (
          <div className="table-wrap">
            <table aria-labelledby="booking-history">
              <thead>
                <tr>
                  <th scope="col">Room type</th>
                  <th scope="col">Check-in</th>
                  <th scope="col">Check-out</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((booking) => (
                  <tr key={booking.booking_id}>
                    <td>{booking.type_name}</td>
                    <td>
                      <time dateTime={booking.check_in}>
                        {dateLabel(booking.check_in, true)}
                      </time>
                    </td>
                    <td>
                      <time dateTime={booking.check_out}>
                        {dateLabel(booking.check_out, true)}
                      </time>
                    </td>
                    <td>
                      <span className={`badge ${booking.status}`}>
                        {bookingStatusLabel(booking)}
                      </span>
                      <ProfileCancellation
                        booking={booking}
                        onRequested={markCancellationPending}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {otherCancellationBookings && otherCancellationBookings.length > 0 && (
        <section className="panel profile-history">
          <h2>Cancellation requests</h2>
          <dl className="profile-details">
            {otherCancellationBookings.map((booking) => (
              <div key={booking.booking_id}>
                <dt>
                  {booking.booking_id} · Room {booking.room_number} ·{" "}
                  {dateLabel(booking.check_in, true)} –{" "}
                  {dateLabel(booking.check_out, true)}
                </dt>
                <dd>
                  <span className={`badge ${booking.status}`}>
                    {bookingStatusLabel(booking)}
                  </span>
                  <ProfileCancellation
                    booking={booking}
                    onRequested={markCancellationPending}
                  />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
