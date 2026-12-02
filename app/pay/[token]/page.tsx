"use client";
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
        <span>
          Hotel Booking System<small>Comfort in every stay</small>
        </span>
      </a>
      <section className="panel pay-card">
        <h1>Kaspi QR payment</h1>
        <p className="muted">Demo payment. No money is collected.</p>
        {loading ? (
          <p role="status" className="muted">
            Loading payment…
          </p>
        ) : unavailable ? (
          <p role="alert" className="notice error">
            {unavailable}
          </p>
        ) : payment ? (
          <div className="stack">
            <dl className="profile-details">
              <div>
                <dt>Booking</dt>
                <dd>{payment.booking_id}</dd>
              </div>
              <div>
                <dt>Room type</dt>
                <dd>{payment.type_name}</dd>
              </div>
              <div>
                <dt>Stay</dt>
                <dd>
                  {dateLabel(payment.check_in)} – {dateLabel(payment.check_out)}
                </dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>
                  <strong>{money(payment.amount)}</strong>
                </dd>
              </div>
            </dl>
            {error && (
              <p role="alert" className="notice error">
                {error}
              </p>
            )}
            {confirmed ? (
              <>
                <button className="button" type="button" disabled>
                  Payment confirmed
                </button>
                <p role="status" className="notice success">
                  Payment confirmed. The booking is now confirmed.
                </p>
              </>
            ) : expired ? (
              <p role="alert" className="notice error">
                This payment link has expired. Open Pay again to get a new QR.
              </p>
            ) : (
              <>
                <button
                  className="button"
                  type="button"
                  disabled={confirming}
                  onClick={() => void confirm()}
                >
                  {confirming ? "Confirming…" : "Confirm QR payment"}
                </button>
                <p className="muted">
                  Link expires in {formatRemaining(remaining)}.
                </p>
              </>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
