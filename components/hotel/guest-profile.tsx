import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { isCurrentStay } from "@/lib/stays";
import {
  api,
  bookingStatusLabel,
  cancellationRequestLabel,
  dateLabel,
  statuses,
  type Booking,
} from "./types";
import { formatDate, t } from "@/lib/i18n";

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

const stayDate = {
  format: (date: Date) =>
    formatDate(date, { dateStyle: "medium", timeZone: "UTC" }),
};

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
        setError(t("Could not load your guest details."));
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
      setError(
        e instanceof Error ? e.message : t("Could not save your profile."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-grid">
      <section className="profile-banner guest-profile-banner">
        <span className="profile-avatar" aria-hidden="true">
          {(profile?.full_name || email).trim().slice(0, 1).toUpperCase()}
        </span>
        <div>
          <h2>{profile?.full_name || t("Your guest account")}</h2>
          <p>{t("Manage your details and stays")}</p>
        </div>
      </section>
      <form className="panel" onSubmit={save}>
        <h2>{t("Personal details")}</h2>
        {error && (
          <p role="alert" className="notice error">
            {t(error)}
          </p>
        )}
        {saved && (
          <p role="status" className="notice success">
            {t("Profile saved")}
          </p>
        )}
        <dl className="profile-details">
          <div>
            <dt>{t("Account email")}</dt>
            <dd>{email}</dd>
          </div>
          <div>
            <dt>{t("Role")}</dt>
            <dd>{t("Guest")}</dd>
          </div>
          {contactEmail &&
            contactEmail.toLowerCase() !== email.trim().toLowerCase() && (
              <div>
                <dt>{t("Contact email")}</dt>
                <dd>{contactEmail}</dd>
              </div>
            )}
          {profile && profile.first_name == null && (
            <div>
              <dt>{t("Saved name")}</dt>
              <dd className="profile-saved-name">{profile.full_name}</dd>
            </div>
          )}
        </dl>
        {loading ? (
          <p role="status" className="muted">
            {t("Loading profile…")}
          </p>
        ) : profile ? (
          <>
            <label>
              {t("First name")}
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
              {t("Last name")}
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
              {t("Country")}
              <input
                autoComplete="country-name"
                maxLength={100}
                value={details.country}
                disabled={saving}
                onChange={(e) => changeDetail("country", e.target.value)}
              />
            </label>
            <label>
              {t("Phone")}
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
                {t("Use + and the country code, e.g. +7 701 123 45 67.")}
              </small>
            </label>
          </>
        ) : (
          !error && (
            <p className="muted">{t("Guest details are unavailable.")}</p>
          )
        )}
        <div className="profile-actions">
          {profile && (
            <button disabled={saving} className="button">
              {saving ? t("Saving…") : t("Save details")}
            </button>
          )}
          {passwordButton}
        </div>
      </form>
      <div className="profile-stays">
        {currentStays.map((booking) => (
          <section className="panel" key={booking.booking_id}>
            <h2>{t("Current stay")}</h2>
            <dl className="profile-details stay-details">
              <div>
                <dt>{t("Booking status")}</dt>
                <dd>
                  <span className="badge confirmed">{t("Checked in")}</span>
                </dd>
              </div>
              <div>
                <dt>{t("Room type")}</dt>
                <dd>{booking.type_name}</dd>
              </div>
              <div>
                <dt>{t("Check-in")}</dt>
                <dd>
                  <time dateTime={booking.check_in}>
                    {dateLabel(booking.check_in, true)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>{t("Check-out")}</dt>
                <dd>
                  <time dateTime={booking.check_out}>
                    {dateLabel(booking.check_out, true)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>{t("Room number")}</dt>
                <dd>{booking.room_number}</dd>
              </div>
              <div>
                <dt>{t("Floor")}</dt>
                <dd>{booking.floor ?? t("Not available")}</dd>
              </div>
              {booking.cancellation_status && (
                <div>
                  <dt>{t("Cancellation request")}</dt>
                  <dd>{cancellationRequestLabel(booking)}</dd>
                </div>
              )}
            </dl>
          </section>
        ))}
        <section className="panel">
          <h2>{t("Upcoming stay")}</h2>
          {loading ? (
            <p className="muted">{t("Loading your bookings…")}</p>
          ) : bookings === null ? (
            <p className="muted">{t("Could not load your bookings.")}</p>
          ) : upcoming ? (
            <>
              <dl className="profile-details stay-details">
                <div>
                  <dt>{t("Check-in")}</dt>
                  <dd>
                    <time dateTime={upcoming.check_in}>
                      {stayDate.format(new Date(upcoming.check_in))}
                    </time>
                  </dd>
                </div>
                {upcoming.check_out && (
                  <div>
                    <dt>{t("Check-out")}</dt>
                    <dd>
                      <time dateTime={upcoming.check_out}>
                        {stayDate.format(new Date(upcoming.check_out))}
                      </time>
                    </dd>
                  </div>
                )}
                {upcoming.type_name && (
                  <div>
                    <dt>{t("Room type")}</dt>
                    <dd>{upcoming.type_name}</dd>
                  </div>
                )}
                <div>
                  <dt>{t("Booking status")}</dt>
                  <dd>
                    <span className={`badge ${upcoming.status}`}>
                      {bookingStatusLabel(upcoming)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>{t("Cancellation request")}</dt>
                  <dd>{cancellationRequestLabel(upcoming)}</dd>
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
                {t("View my bookings")}
              </a>
            </>
          ) : (
            <>
              <p className="muted">{t("No upcoming stays.")}</p>
              <button
                className="button secondary"
                type="button"
                onClick={onFindRoom}
              >
                {t("Find a room")}
              </button>
            </>
          )}
        </section>
      </div>
      <section
        className="panel profile-history"
        aria-labelledby="booking-history"
      >
        <h2 id="booking-history">{t("Booking history")}</h2>
        {loading ? (
          <p role="status" className="muted">
            {t("Loading booking history…")}
          </p>
        ) : !history ? (
          <p role="alert" className="muted">
            {t("Could not load your booking history.")}
          </p>
        ) : history.length === 0 ? (
          <p className="muted">{t("No past or cancelled bookings.")}</p>
        ) : (
          <div className="table-wrap">
            <table aria-labelledby="booking-history">
              <thead>
                <tr>
                  <th scope="col">{t("Room type")}</th>
                  <th scope="col">{t("Check-in")}</th>
                  <th scope="col">{t("Check-out")}</th>
                  <th scope="col">{t("Booking status")}</th>
                  <th scope="col">{t("Cancellation request")}</th>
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
                        {statuses[booking.status]
                          ? t(statuses[booking.status])
                          : booking.status}
                      </span>
                    </td>
                    <td>{cancellationRequestLabel(booking)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {otherCancellationBookings && otherCancellationBookings.length > 0 && (
        <section className="panel profile-history">
          <h2>{t("Cancellation requests")}</h2>
          <dl className="profile-details">
            {otherCancellationBookings.map((booking) => (
              <div key={booking.booking_id}>
                <dt>
                  {booking.booking_id} · {dateLabel(booking.check_in, true)} –{" "}
                  {dateLabel(booking.check_out, true)}
                </dt>
                <dd>
                  {t("Cancellation request:")}{" "}
                  {cancellationRequestLabel(booking)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
