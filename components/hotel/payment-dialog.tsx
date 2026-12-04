import { useEffect, useState, type FormEvent } from "react";
import qrcode from "qrcode-generator";
import { Dialog } from "./dialog";
import { api, money, type Booking } from "./types";
import { useI18n } from "./i18n";

type Method = "kaspi_qr" | "card";
type Payment = {
  payment_id: string;
  amount: string;
  method: Method;
  status: string;
};

function DemoQr({ paymentId }: { paymentId: string }) {
  const { t } = useI18n();
  const qr = qrcode(0, "M");
  qr.addData(`BIS Hotel demo payment: ${paymentId}`);
  qr.make();
  return <img src={qr.createDataURL(5)} alt={t("Demo QR")} />;
}

function DemoCardDetails({ editable = false }: { editable?: boolean }) {
  const { t } = useI18n();
  return (
    <fieldset className="demo-card">
      <legend>{t("Card information · Demo only")}</legend>
      <label>
        {t("Cardholder name")}
        <input
          defaultValue={editable ? undefined : "Demo Customer"}
          placeholder={t("Demo Customer")}
          readOnly={!editable}
          required={editable}
          minLength={2}
          maxLength={100}
        />
      </label>
      <label>
        {t("Card number")}
        <input
          defaultValue={editable ? undefined : "•••• •••• •••• 0000"}
          placeholder={t("0000 0000 0000 0000")}
          readOnly={!editable}
          required={editable}
          inputMode="numeric"
          maxLength={19}
          pattern="(?:0000000000000000|0000 0000 0000 0000)"
          title={t("Use the demo number 0000 0000 0000 0000")}
        />
      </label>
      <div className="inline-form">
        <label>
          {t("Expiry date")}
          <input
            defaultValue={editable ? undefined : "12/30"}
            placeholder={t("12/30")}
            readOnly={!editable}
            required={editable}
            maxLength={5}
            pattern="(?:0[1-9]|1[0-2])/[0-9]{2}"
            title={t("Enter a future date in MM/YY format")}
            onInput={(event) => {
              const input = event.currentTarget;
              const [month, year] = input.value.split("/").map(Number);
              const now = new Date();
              input.setCustomValidity(
                input.value.length === 5 && new Date(2000 + year, month) <= now
                  ? t("Enter an expiry date that has not passed.")
                  : "",
              );
            }}
          />
        </label>
        <label>
          {t("CVV")}
          <input
            type="password"
            defaultValue={editable ? undefined : "000"}
            placeholder={t("123")}
            readOnly={!editable}
            required={editable}
            inputMode="numeric"
            maxLength={3}
            pattern="[0-9]{3}"
            title={t("Enter a three-digit demo CVV")}
          />
        </label>
      </div>
    </fieldset>
  );
}

export function PaymentDialog({
  booking,
  onClose,
}: {
  booking: Booking;
  onClose: () => void;
}) {
  const { locale, t } = useI18n();
  const [method, setMethod] = useState<Method>("kaspi_qr");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api<{ payments: Payment[] }>(
      `payments?bookingId=${encodeURIComponent(booking.booking_id)}`,
    )
      .then(({ payments }) => {
        if (active)
          setPayment(
            payments.find(
              (item) => item.status === "pending" || item.status === "paid",
            ) ?? null,
          );
      })
      .catch(() => {
        if (active)
          setError(
            "Could not load the existing payment. You can retry by selecting a method.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [booking.booking_id]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await api<{ payment: Payment }>("payments", "POST", {
        bookingId: booking.booking_id,
        method,
      });
      setPayment(result.payment);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start payment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog title={t("Payment")} onClose={onClose}>
      <div className="booking-summary">
        <div>
          <p>
            {t("Booking")} {booking.booking_id}
          </p>
          <strong>
            {money(payment?.amount ?? booking.total ?? 0, locale)}
          </strong>
        </div>
      </div>
      {error && (
        <p className="notice error" role="alert">
          {t(error)}
        </p>
      )}
      {loading ? (
        <p className="muted" role="status">
          {t("Loading payment…")}
        </p>
      ) : payment ? (
        <div className="stack">
          {payment.status === "pending" ? (
            <>
              <h3 role="status">{t("Awaiting payment")}</h3>
              {payment.method === "kaspi_qr" ? (
                <div>
                  <h4>{t("Kaspi QR · Demo QR")}</h4>
                  <DemoQr paymentId={payment.payment_id} />
                </div>
              ) : (
                <DemoCardDetails />
              )}
              <p className="muted">
                {t(
                  "This demo leaves the booking and payment pending. No money is collected.",
                )}
              </p>
            </>
          ) : (
            <p role="status">{t("This payment is no longer pending.")}</p>
          )}
          <p className="muted payment-reference">
            {t("Payment ID")} {payment.payment_id}
          </p>
          <button className="button secondary" type="button" onClick={onClose}>
            {t("Back to bookings")}
          </button>
        </div>
      ) : (
        <form className="stack" autoComplete="off" onSubmit={submit}>
          <label>
            {t("Payment method")}
            <select
              value={method}
              onChange={(e) =>
                setMethod(e.target.value === "card" ? "card" : "kaspi_qr")
              }
            >
              <option value="kaspi_qr">{t("Kaspi QR")}</option>
              <option value="card">{t("Card")}</option>
            </select>
          </label>
          {method === "card" && <DemoCardDetails editable />}
          <p className="muted">
            {method === "card"
              ? t(
                  "Use the sample values shown in the form. Only the demo card number is accepted.",
                )
              : t("Demo payment. No money is collected.")}
          </p>
          <button className="button" disabled={submitting}>
            {submitting
              ? t("Starting payment…")
              : method === "card"
                ? t("Confirm payment")
                : t("Continue")}
          </button>
        </form>
      )}
    </Dialog>
  );
}
