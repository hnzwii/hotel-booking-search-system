
import { useI18n } from "@/components/hotel/i18n";
import { DataTable, SortableHeader } from "./data-table";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { emptyStayDates, isCurrentStay, overlapsStayDates } from "@/lib/stays";
import { BookingStatusBadge, GuestCancellation, GuestCancellationSummary } from "./cancellation-details";
import { StayDateFilter } from "./stay-date-filter";
import {
  api,
  bookingStatusLabel,
  cancellationRequestLabel,
  dateLabel,
  dateTimeLabel,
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

type PaymentCard = {
  card_holder: string | null;
  card_last4: string;
  card_expiry: string | null;
  last_used_at: string;
};

function profileDetails(profile: Profile | null) {
  return {
    firstName: profile?.first_name ?? "",
    lastName: profile?.last_name ?? "",
    country: profile?.country ?? "",
    phone: profile?.phone ?? "",
  };
}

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
  const { t, locale } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [details, setDetails] = useState(() => profileDetails(null));
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [paymentCards, setPaymentCards] = useState<PaymentCard[] | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [stayDates, setStayDates] = useState(emptyStayDates);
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
        if (active) {
          setBookings(data.bookings);
          setBookingsError(false);
        }
      } catch {
        if (active) setBookingsError(true);
      } finally {
        fetchingBookings = false;
        if (active) setBookingsLoading(false);
      }
    }
    async function loadProfile() {
      try {
        const result = await api<{ profile: Profile | null; paymentCards?: PaymentCard[] }>("profile");
        if (!active) return;
        setProfile(result.profile);
        setPaymentCards(result.paymentCards ?? []);
        setDetails(profileDetails(result.profile));
      } catch {
        if (active) setError("Could not load your guest details.");
      } finally {
        if (active) setProfileLoading(false);
      }
    }
    void loadProfile();
    void loadBookings();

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
      <section className="profile-banner guest-profile-banner"><span className="profile-avatar" aria-hidden="true">{t((profile?.full_name || email).trim().slice(0, 1).toUpperCase())}</span><div><h2>{profile?.full_name || t("Your guest account")}</h2><p>{t("Manage your details and stays")}</p></div></section>
      {bookingsError && <p className="notice error" role="status">{t("Could not load your bookings.")}</p>}
      <form className="panel" onSubmit={save}>
        <h2>{t("Personal details")}</h2>
        {error && (
          <p role="alert" className="notice error">
            {t(error)}
          </p>
        )}
        {saved && (
          <p role="status" className="notice success">{t("Profile saved")}</p>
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
                <dd>{t(contactEmail)}</dd>
              </div>
            )}
          {profile && profile.first_name == null && (
            <div>
              <dt>{t("Saved name")}</dt>
              <dd className="profile-saved-name">{profile.full_name}</dd>
            </div>
          )}
        </dl>
        {profileLoading ? (
          <p role="status" className="muted">{t("Loading profile…")}</p>
        ) : profile ? (
          <>
            <label>{t("First name")}<input
                autoComplete="given-name"
                required={namesRequired}
                maxLength={100}
                value={details.firstName}
                disabled={saving}
                onChange={(e) => changeDetail("firstName", e.target.value)}
              />
            </label>
            <label>{t("Last name")}<input
                autoComplete="family-name"
                required={namesRequired}
                maxLength={100}
                value={details.lastName}
                disabled={saving}
                onChange={(e) => changeDetail("lastName", e.target.value)}
              />
            </label>
            <label>{t("Country")}<input
                autoComplete="country-name"
                maxLength={100}
                value={details.country}
                disabled={saving}
                onChange={(e) => changeDetail("country", e.target.value)}
              />
            </label>
            <label>{t("Phone")}<input
                type="tel"
                autoComplete="tel"
                aria-describedby="profile-phone-format"
                maxLength={40}
                value={details.phone}
                disabled={saving}
                onChange={(e) => changeDetail("phone", e.target.value)}
              />
              <small id="profile-phone-format">{t("Use + and the country code, e.g. +7 701 123 45 67.")}</small>
            </label>
          </>
        ) : (
          !error && <p className="muted">{t("Guest details are unavailable.")}</p>
        )}
        <div className="profile-actions">
          {profile && (
            <button disabled={saving} className="button">
              {t(saving ? "Saving…" : "Save details")}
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
              {booking.checked_in_at && (
                <div>
                  <dt>{t("Checked in at")}</dt>
                  <dd>
                    <time dateTime={booking.checked_in_at}>
                      {dateTimeLabel(booking.checked_in_at, hotelTimeZone)}
                    </time>
                  </dd>
                </div>
              )}
              <div>
                <dt>{t("Room type")}</dt>
                <dd>{t(booking.type_name)}</dd>
              </div>
              <div>
                <dt>{t("Check-in")}</dt>
                <dd>
                  <time dateTime={booking.check_in}>
                    {dateLabel(booking.check_in, locale)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>{t("Check-out")}</dt>
                <dd>
                  <time dateTime={booking.check_out}>
                    {dateLabel(booking.check_out, locale)}
                  </time>
                </dd>
              </div>
              <div>
                <dt>{t("Room number")}</dt>
                <dd>{booking.room_number}</dd>
              </div>
              <div>
                <dt>{t("Floor")}</dt>
                <dd>{t(booking.floor ?? "Not available")}</dd>
              </div>
              {booking.cancellation_status && (
                <div>
                  <dt>{t("Cancellation request")}</dt>
                  <dd><GuestCancellation booking={booking} /></dd>
                </div>
              )}
            </dl>
          </section>
        ))}
        <section className="panel">
          <h2>{t("Upcoming stay")}</h2>
          {bookingsLoading ? (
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
                      {dateLabel(upcoming.check_in, locale)}
                    </time>
                  </dd>
                </div>
                {upcoming.check_out && (
                  <div>
                    <dt>{t("Check-out")}</dt>
                    <dd>
                      <time dateTime={upcoming.check_out}>
                        {dateLabel(upcoming.check_out, locale)}
                      </time>
                    </dd>
                  </div>
                )}
                {upcoming.type_name && (
                  <div>
                    <dt>{t("Room type")}</dt>
                    <dd>{t(upcoming.type_name)}</dd>
                  </div>
                )}
                <div>
                  <dt>{t("Booking status")}</dt>
                  <dd>
                    <span className={`badge ${upcoming.status}`}>
                      {t(bookingStatusLabel(upcoming))}
                    </span>
                  </dd>
                </div>
                {upcoming.cancellation_status && (
                  <div>
                    <dt>{t("Cancellation request")}</dt>
                    <dd><GuestCancellation booking={upcoming} /></dd>
                  </div>
                )}
              </dl>
            </>
          ) : (
            <>
              <p className="muted">{t("No upcoming stays.")}</p>
              <button
                className="button secondary"
                type="button"
                onClick={onFindRoom}
              >{t("Find a room")}</button>
            </>
          )}
        </section>
        <section className="panel" aria-labelledby="payment-info">
          <h2 id="payment-info">{t("Payment info")}</h2>
          {profileLoading ? (
            <p role="status" className="muted">{t("Loading payment info…")}</p>
          ) : paymentCards === null ? (
            <p className="muted">{t("Could not load your payment info.")}</p>
          ) : paymentCards.length === 0 ? (
            <p className="muted">{t("No saved cards. Cards you pay with appear here.")}</p>
          ) : (
            paymentCards.map((card) => (
              <dl
                className="profile-details stay-details"
                key={`${card.card_holder}-${card.card_last4}-${card.card_expiry}`}
              >
                <div>
                  <dt>{t("Card")}</dt>
                  <dd>•••• •••• •••• {card.card_last4}</dd>
                </div>
                {card.card_holder && (
                  <div>
                    <dt>{t("Cardholder")}</dt>
                    <dd>{card.card_holder}</dd>
                  </div>
                )}
                {card.card_expiry && (
                  <div>
                    <dt>{t("Expiry")}</dt>
                    <dd>{card.card_expiry}</dd>
                  </div>
                )}
                <div>
                  <dt>{t("Last used")}</dt>
                  <dd>
                    <time dateTime={card.last_used_at}>
                      {dateTimeLabel(card.last_used_at, hotelTimeZone)}
                    </time>
                  </dd>
                </div>
              </dl>
            ))
          )}
        </section>
      </div>
      <section
        className="panel profile-history"
        aria-labelledby="booking-history"
      >
        <h2 id="booking-history">{t("Booking history")}</h2>
        <button type="button" className="text-button" onClick={onViewBookings}>{t("View all bookings")}</button>
        {bookingsLoading ? (
          <p role="status" className="muted">{t("Loading booking history…")}</p>
        ) : !history ? (
          <p role="alert" className="muted">{t("Could not load your booking history.")}</p>
        ) : history.length === 0 ? (
          <p className="muted">{t("No past or cancelled bookings.")}</p>
        ) : (
          <>
          <StayDateFilter dates={stayDates} onChange={setStayDates} />
          <DataTable
            label="Booking history"
            rows={history.filter((booking) => overlapsStayDates(booking, stayDates))}
            emptyMessage="No history matches these stay dates."
            sortValues={{
              "Room type": (b) => b.type_name,
              "Check-in": (b) => Date.parse(b.check_in),
              "Check-out": (b) => Date.parse(b.check_out),
              "Booking status": bookingStatusLabel,
              "Cancellation request": cancellationRequestLabel,
            }}
            searchValues={(b) => [
              b.booking_id,
              b.type_name,
              b.check_in,
              b.check_out,
              dateLabel(b.check_in, locale),
              dateLabel(b.check_out, locale),
            ]}
            filters={{
              "Room type": (b) => b.type_name,
              Status: bookingStatusLabel,
              "Cancellation request": cancellationRequestLabel,
            }}
            header={
              <tr>
                <SortableHeader column="Room type" />
                <SortableHeader column="Check-in" />
                <SortableHeader column="Check-out" />
                <SortableHeader column="Booking status" />
                <SortableHeader column="Cancellation request" />
              </tr>
            }
          >
            {(booking) => (
              <tr key={booking.booking_id}>
                <td>{t(booking.type_name)}</td>
                <td>
                  <time dateTime={booking.check_in}>
                    {dateLabel(booking.check_in, locale)}
                  </time>
                </td>
                <td>
                  <time dateTime={booking.check_out}>
                    {dateLabel(booking.check_out, locale)}
                  </time>
                </td>
                <td>
                  <BookingStatusBadge booking={booking} />
                </td>
                <td>
                  {booking.cancellation_status ? (
                    <div className="history-cancellation">
                      <GuestCancellationSummary booking={booking} />
                      <GuestCancellation booking={booking} />
                    </div>
                  ) : "—"}
                </td>
              </tr>
            )}
          </DataTable>
          </>
        )}
      </section>
      {otherCancellationBookings && otherCancellationBookings.length > 0 && (
        <section className="panel profile-history">
          <h2>{t("Cancellation requests")}</h2>
          <dl className="profile-details">
            {otherCancellationBookings.map((booking) => (
              <div key={booking.booking_id}>
                <dt>
                  {t("Booking {id}", { id: booking.booking_id })} ·{" "}
                  {dateLabel(booking.check_in, locale)} –{" "}
                  {dateLabel(booking.check_out, locale)}
                </dt>
                <dd>
                  <GuestCancellation booking={booking} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
