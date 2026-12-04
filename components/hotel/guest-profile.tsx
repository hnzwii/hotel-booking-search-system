import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { api, cancellationLabels, statuses, type Booking } from "./types";
import { useI18n } from "./i18n";

type Profile = {
  full_name: string;
  email: string;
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
  const { locale, t } = useI18n();
  const stayDate = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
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

  useEffect(() => {
    let active = true;
    async function load() {
      const [details, history] = await Promise.allSettled([
        api<{ profile: Profile | null }>("profile"),
        api<{ bookings: Booking[] }>("bookings"),
      ]);
      if (!active) return;
      if (details.status === "fulfilled") {
        setProfile(details.value.profile);
        setFullName(details.value.profile?.full_name.trim() ?? "");
      } else {
        setError("Could not load your guest details.");
      }
      if (history.status === "fulfilled") setBookings(history.value.bookings);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    const name = fullName.trim();
    try {
      await api("profile", "PATCH", { fullName: name });
      setFullName(name);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <p role="status" className="muted">
        {t("Loading profile…")}
      </p>
    );
  }

  return (
    <div className="profile-grid">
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
        </dl>
        {profile ? (
          <label>
            {t("Full name")}
            <input
              required
              minLength={2}
              maxLength={100}
              value={fullName}
              disabled={saving}
              placeholder={t("Not provided")}
              onChange={(e) => {
                setFullName(e.target.value);
                setSaved(false);
              }}
            />
          </label>
        ) : (
          !error && (
            <p className="muted">{t("Guest details are unavailable.")}</p>
          )
        )}
        <div className="profile-actions">
          {profile && (
            <button disabled={saving} className="button">
              {saving ? t("Saving…") : t("Save name")}
            </button>
          )}
          {passwordButton}
        </div>
      </form>
      <section className="panel">
        <h2>{t("Upcoming stay")}</h2>
        {bookings === null ? (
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
                <dt>{t("Status")}</dt>
                <dd>
                  <span className="badge confirmed">
                    {t(statuses.confirmed)}
                  </span>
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
      {bookings?.some((b) => b.cancellation_status) && (
        <section className="panel">
          <h2>{t("Cancellation requests")}</h2>
          <dl className="profile-details">
            {bookings.map(
              (b) =>
                b.cancellation_status && (
                  <div key={b.booking_id}>
                    <dt>
                      {b.booking_id} {t("· Room")} {b.room_number} {t("·")}{" "}
                      {b.check_in} {t("–")} {b.check_out}
                    </dt>
                    <dd>{t(cancellationLabels[b.cancellation_status])}</dd>
                  </div>
                ),
            )}
          </dl>
        </section>
      )}
    </div>
  );
}
