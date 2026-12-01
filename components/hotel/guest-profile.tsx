import { DataTable } from "./data-table";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { isCurrentStay } from "@/lib/stays";
import { CancellationDetails } from "./cancellation-details";
import {
  api,
  bookingStatusLabel,
  cancellationRequestLabel,
  dateLabel,
  statuses,
  type Booking,
} from "./types";

type Profile = {
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  country: string | null;
  phone: string | null;
};

function profileDetails(profile: Profile | null) {
  return {
    firstName: profile?.first_name ?? "",
    lastName: profile?.last_name ?? "",
    country: profile?.country ?? "",
    phone: profile?.phone ?? "",
  };
}

const stayDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function GuestProfile({
  email,
  today,
  hotelTimeZone,
  passwordButton,
  onViewBookings,
  onFindRoom,
}: {
  email: string;
  today: string;
  hotelTimeZone: string;
  passwordButton: ReactNode;
  onViewBookings: () => void;
  onFindRoom: () => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [details, setDetails] = useState(() => profileDetails(null));
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const contactEmail = profile?.email.trim();
  const namesRequired = Boolean(
    profile?.first_name || details.firstName || details.lastName,
  );
  const hasCurrentRoom = (booking: Booking) =>
    booking.room_number !== null && isCurrentStay(booking, today);
  const currentStays = bookings?.filter(hasCurrentRoom) ?? [];
  const upcoming = bookings
    ?.filter(
      (booking) =>
        booking.status === "confirmed" &&
        booking.check_in >= today &&
        !booking.checked_in_at &&
        !booking.checked_out_at &&
        booking.cancellation_status !== "approved",
    )
    .sort((a, b) => a.check_in.localeCompare(b.check_in))[0];
  const isHistoryBooking = (booking: Booking) =>
    booking.status === "completed" ||
    booking.status === "cancelled" ||
    booking.check_out <= today;
  const history = bookings?.filter(isHistoryBooking);
  const otherCancellationBookings = bookings?.filter(
    (booking) =>
      booking.cancellation_status &&
      booking.booking_id !== upcoming?.booking_id &&
      !hasCurrentRoom(booking) &&
      !isHistoryBooking(booking),
  );

  useEffect(() => {
    let active = true;
    let fetchingBookings = false;
    async function loadBookings() {
      if (fetchingBookings) return;
      fetchingBookings = true;
      try {
        const data = await api<{ bookings: Booking[] }>("bookings");
        if (active) setBookings(data.bookings);
      } catch {
        if (active) setBookings(null);
      } finally {
        fetchingBookings = false;
      }
    }
    async function load() {
      const [profileResult] = await Promise.allSettled([
        api<{ profile: Profile | null }>("profile"),
        loadBookings(),
      ]);
      if (!active) return;
      if (profileResult.status === "fulfilled") {
        setProfile(profileResult.value.profile);
        setDetails(profileDetails(profileResult.value.profile));
      } else {
        setError("Could not load your guest details.");
      }
      setLoading(false);
    }
    void load();
    function refreshBookings() {
      if (!document.hidden) void loadBookings();
    }
    const timer = window.setInterval(refreshBookings, 30_000);
    window.addEventListener("focus", refreshBookings);
    document.addEventListener("visibilitychange", refreshBookings);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshBookings);
      document.removeEventListener("visibilitychange", refreshBookings);
    };
  }, []);

  function changeDetail(field: keyof typeof details, value: string) {
    setDetails((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSaved(false);
    setError("");
    const { firstName, lastName, country, phone } = details;
    const nameChanged =
      firstName !== (profile.first_name ?? "") ||
      lastName !== (profile.last_name ?? "");
    try {
      const { profile: updated } = await api<{ profile: Profile }>(
        "profile",
        "PATCH",
        {
          ...(nameChanged ? { firstName, lastName } : {}),
          country,
          phone,
        },
      );
      setProfile(updated);
      setDetails(profileDetails(updated));
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-grid">
      <section className="profile-banner guest-profile-banner"><span className="profile-avatar" aria-hidden="true">{(profile?.full_name || email).trim().slice(0, 1).toUpperCase()}</span><div><h2>{profile?.full_name || "Your guest account"}</h2><p>Manage your details and stays</p></div></section>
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
                required={namesRequired}
                maxLength={100}
                value={details.firstName}
                disabled={saving}
                onChange={(e) => changeDetail("firstName", e.target.value)}
              />
            </label>
            <label>
              Last name
              <input
                autoComplete="family-name"
                required={namesRequired}
                maxLength={100}
                value={details.lastName}
                disabled={saving}
                onChange={(e) => changeDetail("lastName", e.target.value)}
              />
            </label>
            <label>
              Country
              <input
                autoComplete="country-name"
                maxLength={100}
                value={details.country}
                disabled={saving}
                onChange={(e) => changeDetail("country", e.target.value)}
              />
            </label>
            <label>
              Phone
              <input
                type="tel"
                autoComplete="tel"
                aria-describedby="profile-phone-format"
                maxLength={40}
                value={details.phone}
                disabled={saving}
                onChange={(e) => changeDetail("phone", e.target.value)}
              />
              <small id="profile-phone-format">
                Use + and the country code, e.g. +7 701 123 45 67.
              </small>
            </label>
          </>
        ) : (
          !error && <p className="muted">Guest details are unavailable.</p>
        )}
        <div className="profile-actions">
          {profile && (
            <button disabled={saving} className="button">
              {saving ? "Saving…" : "Save details"}
            </button>
          )}
          {passwordButton}
        </div>
      </form>
      <div className="profile-stays">
        {currentStays.map((booking) => (
          <section className="panel" key={booking.booking_id}>
            <h2>Current stay</h2>
            <dl className="profile-details stay-details">
              <div>
                <dt>Booking status</dt>
                <dd>
                  <span className="badge confirmed">Checked in</span>
                </dd>
              </div>
              {booking.checked_in_at && (
                <div>
                  <dt>Checked in at</dt>
                  <dd>
                    <time dateTime={booking.checked_in_at}>
                      {new Date(booking.checked_in_at).toLocaleString("en-GB", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: hotelTimeZone,
                      })}
                    </time>
                  </dd>
                </div>
              )}
              <div>
                <dt>Room type</dt>
                <dd>{booking.type_name}</dd>
              </div>
              <div>
                <dt>Check-in</dt>
                <dd>
                  <time dateTime={booking.check_in}>
                    {dateLabel(booking.check_in, true)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Check-out</dt>
                <dd>
                  <time dateTime={booking.check_out}>
                    {dateLabel(booking.check_out, true)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Room number</dt>
                <dd>{booking.room_number}</dd>
              </div>
              <div>
                <dt>Floor</dt>
                <dd>{booking.floor ?? "Not available"}</dd>
              </div>
              {booking.cancellation_status && (
                <div>
                  <dt>Cancellation request</dt>
                  <dd>
                    {cancellationRequestLabel(booking)}
                    <CancellationDetails request={booking} />
                  </dd>
                </div>
              )}
            </dl>
          </section>
        ))}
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
                  <dt>Booking status</dt>
                  <dd>
                    <span className={`badge ${upcoming.status}`}>
                      {bookingStatusLabel(upcoming)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Cancellation request</dt>
                  <dd>
                    {cancellationRequestLabel(upcoming)}
                    {upcoming.cancellation_status && <CancellationDetails request={upcoming} />}
                  </dd>
                </div>
              </dl>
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
      </div>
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
          <DataTable
            label="Booking history"
            rows={history}
            searchValues={(b) => [
              b.type_name,
              b.check_in,
              b.check_out,
              dateLabel(b.check_in, true),
              dateLabel(b.check_out, true),
            ]}
            filters={{
              "Room type": (b) => b.type_name,
              Status: (b) => statuses[b.status],
              "Cancellation request": cancellationRequestLabel,
            }}
            header={
              <tr>
                <th scope="col">Room type</th>
                <th scope="col">Check-in</th>
                <th scope="col">Check-out</th>
                <th scope="col">Booking status</th>
                <th scope="col">Cancellation request</th>
              </tr>
            }
          >
            {(booking) => (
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
                    {statuses[booking.status]}
                  </span>
                </td>
                <td>
                  {cancellationRequestLabel(booking)}
                  {booking.cancellation_status && (
                    <CancellationDetails request={booking} />
                  )}
                </td>
              </tr>
            )}
          </DataTable>
        )}
      </section>
      {otherCancellationBookings && otherCancellationBookings.length > 0 && (
        <section className="panel profile-history">
          <h2>Cancellation requests</h2>
          <dl className="profile-details">
            {otherCancellationBookings.map((booking) => (
              <div key={booking.booking_id}>
                <dt>
                  {booking.booking_id} · {dateLabel(booking.check_in, true)} –{" "}
                  {dateLabel(booking.check_out, true)}
                </dt>
                <dd>
                  Cancellation request: {cancellationRequestLabel(booking)}
                  <CancellationDetails request={booking} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
