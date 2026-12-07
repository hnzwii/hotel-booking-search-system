"use client";
import { LanguageSwitcher, useI18n } from "@/components/hotel/i18n";

import { use, useEffect, useState } from "react";
import { BedDouble } from "lucide-react";
import { api, dateLabel, money } from "@/components/hotel/types";
import {
  deadlineFrom,
  formatRemaining,
  useCountdown,
} from "@/components/hotel/countdown";

type QrPayment = {
  booking_id: string;
  type_name: string;
  check_in: string;
  check_out: string;
  amount: string;
  expires_in: number;
};

// Public page opened from the Kaspi QR code. No sign-in: the link token is the credential.
export default function QrPaymentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { t, locale } = useI18n();
  const { token } = use(params);
  const [payment, setPayment] = useState<QrPayment | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const remaining = useCountdown(deadline);
  const expired = !confirmed && payment !== null && remaining === 0;

  useEffect(() => {
    let active = true;
    api<{ payment: QrPayment }>(`qr-payments/${encodeURIComponent(token)}`)
      .then(({ payment }) => {
        if (!active) return;
        setPayment(payment);
        setDeadline(deadlineFrom(payment.expires_in));
      })
      .catch((e) => {
        if (active)
          setUnavailable(
            e instanceof Error && !(e instanceof TypeError)
              ? e.message
              : "Could not load this payment. Please try again.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function confirm() {
    setConfirming(true);
    setError("");
    try {
      await api(`qr-payments/${encodeURIComponent(token)}/confirm`, "POST");
      setConfirmed(true);
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "Could not confirm the payment. Please try again.",
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="pay-page">
      <a className="brand" href="/">
        <BedDouble size={28} aria-hidden="true" />
        <span>{t("Hotel Booking System")}<small>{t("Comfort in every stay")}</small>
        </span>
      </a>
      <LanguageSwitcher />
      <section className="panel pay-card">
        <h1>{t("Kaspi QR payment")}</h1>
        <p className="muted">{t("Demo payment. No money is collected.")}</p>
        {loading ? (
          <p role="status" className="muted">{t("Loading payment…")}</p>
        ) : unavailable ? (
          <p role="alert" className="notice error">
            {t(unavailable)}
          </p>
        ) : payment ? (
          <div className="stack">
            <dl className="profile-details">
              <div>
                <dt>{t("Booking")}</dt>
                <dd>{payment.booking_id}</dd>
              </div>
              <div>
                <dt>{t("Room type")}</dt>
                <dd>{t(payment.type_name)}</dd>
              </div>
              <div>
                <dt>{t("Stay")}</dt>
                <dd>
                  {dateLabel(payment.check_in, locale)} – {dateLabel(payment.check_out, locale)}
                </dd>
              </div>
              <div>
                <dt>{t("Total")}</dt>
                <dd>
                  <strong>{money(payment.amount, locale)}</strong>
                </dd>
              </div>
            </dl>
            {error && (
              <p role="alert" className="notice error">
                {t(error)}
              </p>
            )}
            {confirmed ? (
              <>
                <button className="button" type="button" disabled>{t("Payment confirmed")}</button>
                <p role="status" className="notice success">{t("Payment confirmed. The booking is now confirmed.")}</p>
              </>
            ) : expired ? (
              <p role="alert" className="notice error">{t("This payment link has expired. Open Pay again to get a new QR.")}</p>
            ) : (
              <>
                <button
                  className="button"
                  type="button"
                  disabled={confirming}
                  onClick={() => void confirm()}
                >
                  {t(confirming ? "Confirming…" : "Confirm QR payment")}
                </button>
                <p className="muted">{t("Link expires in ")}{t(formatRemaining(remaining))}.
                </p>
              </>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
