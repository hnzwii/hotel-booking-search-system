
import { useI18n } from "@/components/hotel/i18n";
import { useEffect, useState, type FormEvent } from "react";
import qrcode from "qrcode-generator";
import {
  cancellationUpdatesChannel,
  paymentCancellationBlock,
} from "@/lib/payment-availability";
import { deadlineFrom, formatRemaining, useCountdown } from "./countdown";
import { Dialog } from "./dialog";
import { api, dateLabel, money, type Booking } from "./types";

type Method = "kaspi_qr" | "card";
type SavedCard = {
  card_id: string;
  card_holder: string | null;
  card_last4: string;
  card_expiry: string | null;
};
type Payment = {
  payment_id: string;
  amount: string;
  method: Method;
  status: string;
};

function DemoQr({ url }: { url: string }) {
  const { t } = useI18n();
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  return <img src={qr.createDataURL(5)} alt={t("Demo QR")} />;
}

type QrLink = { token: string; url: string; deadline: number };

const errorMessage = (e: unknown, fallback: string) =>
  e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError)
    ? e.message
    : fallback;

// Every time the QR is shown a new one-time payment page is generated; the old
// link stops working. The page and QR expire after ten minutes.
function QrPayment({
  paymentId,
  onConfirmed,
  onBlocked,
}: {
  paymentId: string;
  onConfirmed: () => void;
  onBlocked: (message: string) => void;
}) {
  const { t } = useI18n();
  const [link, setLink] = useState<QrLink | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const remaining = useCountdown(link?.deadline ?? null);
  const expired = link !== null && remaining === 0;

  useEffect(() => {
    let active = true;
    setLink(null);
    setError("");
    // Deferred so React's development double-mount issues only one link;
    // a second, overlapping request would replace the link being shown.
    const start = window.setTimeout(async () => {
      try {
        const { token, url, expiresIn } = await api<{
          token: string;
          url: string;
          expiresIn: number;
        }>(`payments/${paymentId}/qr-link`, "POST");
        if (active) setLink({ token, url, deadline: deadlineFrom(expiresIn) });
      } catch (e) {
        if (!active) return;
        const message = errorMessage(
          e,
          "Could not open the QR. Please try again.",
        );
        if (
          message === paymentCancellationBlock("pending") ||
          message === paymentCancellationBlock("approved")
        )
          onBlocked(message);
        else setError(message);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(start);
    };
  }, [paymentId, attempt, onBlocked]);

  // Notice when the payment is confirmed from the QR page on another device.
  useEffect(() => {
    if (!link || expired) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const { payment } = await api<{ payment: { status: string } }>(
          `payments/${paymentId}`,
        );
        if (active && payment.status === "paid") onConfirmed();
      } catch {
        // Try again on the next tick.
      }
    }, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [link, expired, paymentId, onConfirmed]);

  async function confirmDemo() {
    if (!link) return;
    setConfirming(true);
    setError("");
    try {
      // Same request as the "Confirm QR payment" button on the QR page.
      await api(`qr-payments/${encodeURIComponent(link.token)}/confirm`, "POST");
      onConfirmed();
    } catch (e) {
      setError(errorMessage(e, "Could not confirm the payment. Please try again."));
    } finally {
      setConfirming(false);
    }
  }

  const newQr = (
    <button
      className="button"
      type="button"
      onClick={() => setAttempt((value) => value + 1)}
    >{t("Generate new QR")}</button>
  );

  return (
    <div className="qr-panel">
      {error && (
        <p className="notice error" role="alert">
          {t(error)}
        </p>
      )}
      {!link ? (
        error ? newQr : <p role="status">{t("Opening QR…")}</p>
      ) : expired ? (
        <>
          <p role="alert" className="notice error">{t("This QR has expired.")}</p>
          {newQr}
        </>
      ) : (
        <>
          <DemoQr url={link.url} />
          <p className="muted">{t("Scan to open the payment page, or")}{" "}
            <a href={link.url} target="_blank" rel="noreferrer">{t("open it in a new tab")}</a>
            .
          </p>
          <p className="muted" role="timer">{t("QR expires in ")}{t(formatRemaining(remaining))}
          </p>
          <button
            className="button"
            type="button"
            disabled={confirming}
            onClick={() => void confirmDemo()}
          >
            {t(confirming ? "Confirming…" : "Confirm demo payment")}
          </button>
        </>
      )}
    </div>
  );
}

function DemoCardDetails() {
  const { t } = useI18n();
  return (
    <fieldset className="demo-card">
      <legend>{t("Card information · Demo only")}</legend>
      <label>{t("Cardholder name")}<input
          name="cardHolder"
          placeholder={t("Demo Customer")}
          required
          minLength={2}
          maxLength={100}
        />
      </label>
      <label>{t("Card number")}<input
          name="cardNumber"
          placeholder="0000 0000 0000 0000"
          required
          inputMode="numeric"
          maxLength={19}
          pattern="(?:[0-9]{4} ?){3}[0-9]{4}"
          title={t("Enter a 16-digit card number")}
        />
      </label>
      <div className="inline-form">
        <label>{t("Expiry date")}<input
            name="cardExpiry"
            placeholder="12/30"
            required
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
        <label>{t("CVV")}<input
            type="password"
            placeholder="123"
            required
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
  onConfirmed,
}: {
  booking: Booking;
  onClose: () => void;
  onConfirmed: () => void;
}) {
  const { t, locale } = useI18n();
  const [method, setMethod] = useState<Method | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [demoConfirmation, setDemoConfirmation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [paymentBlock, setPaymentBlock] = useState<string | null>(null);
  const [savedCards, setSavedCards] = useState<SavedCard[]>([]);
  const [cardChoice, setCardChoice] = useState("new");
  const activePayment = payment?.method === method ? payment : null;
  const total = booking.total ?? payment?.amount;

  useEffect(() => {
    let active = true;
    let checking = true;
    let checkAgain = false;
    const getDetails = () =>
      api<{
        payments: Payment[];
        demoConfirmation: boolean;
        paymentBlock: string | null;
        savedCards?: SavedCard[];
      }>(`payments?bookingId=${encodeURIComponent(booking.booking_id)}`);

    getDetails()
      .then(({ payments, demoConfirmation, paymentBlock, savedCards }) => {
        if (!active) return;
        setSavedCards(savedCards ?? []);
        const existing = payments.find(
          (item) => item.status === "pending" || item.status === "paid",
        );
        setPayment(existing ?? null);
        setMethod(existing?.method ?? null);
        setDemoConfirmation(demoConfirmation);
        setPaymentBlock(paymentBlock);
      })
      .catch(() => {
        if (!active) return;
        setLoadFailed(true);
        setError("Could not load payment details. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
        finishCheck();
      });

    function finishCheck() {
      checking = false;
      if (active && checkAgain) {
        checkAgain = false;
        void checkAvailability();
      }
    }

    async function checkAvailability(afterCancellation = false) {
      if (checking) {
        checkAgain ||= afterCancellation;
        return;
      }
      checking = true;
      try {
        const details = await getDetails();
        if (active) setPaymentBlock(details.paymentBlock);
      } catch {
        // Payment mutations still check the current booking under a lock.
      } finally {
        finishCheck();
      }
    }
    function checkOnReturn() {
      if (document.visibilityState === "visible") void checkAvailability();
    }
    const updates =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel(cancellationUpdatesChannel);
    if (updates)
      updates.onmessage = ({ data }) => {
        if (data === booking.booking_id) void checkAvailability(true);
      };
    window.addEventListener("focus", checkOnReturn);
    document.addEventListener("visibilitychange", checkOnReturn);
    return () => {
      active = false;
      updates?.close();
      window.removeEventListener("focus", checkOnReturn);
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, [booking.booking_id, loadAttempt]);

  async function submit(action: () => Promise<void>) {
    setSubmitting(true);
    setError("");
    try {
      await action();
    } catch (e) {
      const message =
        e instanceof Error &&
        !(e instanceof TypeError || e instanceof SyntaxError)
          ? e.message
          : "Could not process the payment. Please try again.";
      if (
        message === paymentCancellationBlock("pending") ||
        message === paymentCancellationBlock("approved")
      ) {
        setPaymentBlock(message);
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function startPayment(
    nextMethod: Method,
    card?:
      | { card: { holder: string; number: string; expiry: string } }
      | { savedCardId: string },
  ) {
    return submit(async () => {
      const result = await api<{ payment: Payment }>("payments", "POST", {
        bookingId: booking.booking_id,
        method: nextMethod,
        changeMethod: true,
        ...card,
      });
      setPayment(result.payment);
    });
  }

  function continueWithCard(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (cardChoice !== "new") {
      void startPayment("card", { savedCardId: cardChoice });
      return;
    }
    // Only the holder, number and expiry go to the server; the CVV stays in the browser.
    const form = new FormData(e.currentTarget);
    void startPayment("card", {
      card: {
        holder: String(form.get("cardHolder") ?? ""),
        number: String(form.get("cardNumber") ?? ""),
        expiry: String(form.get("cardExpiry") ?? ""),
      },
    });
  }

  function choose(nextMethod: Method) {
    setMethod(nextMethod);
    setError("");
    if (nextMethod === "kaspi_qr" && payment?.method !== nextMethod)
      void startPayment(nextMethod);
  }

  return (
    <Dialog
      title={t("Payment")}
      onClose={() => {
        if (!submitting) onClose();
      }}
    >
      <div className="booking-summary">
        <div>
          <p>{t("Booking ")}{booking.booking_id}</p>
          <p>
            {t(booking.type_name)} · {dateLabel(booking.check_in, locale)} –{" "}
            {dateLabel(booking.check_out, locale)}
          </p>
          <strong>
            {t(total === undefined ? "Total unavailable" : money(total, locale))}
          </strong>
        </div>
      </div>
      {error && !paymentBlock && (
        <p className="notice error" role="alert">
          {t(error)}
        </p>
      )}
      {loading ? (
        <p className="muted" role="status">{t("Loading payment…")}</p>
      ) : paymentBlock ? (
        <p className="notice error" role="alert">
          {t(paymentBlock)}
        </p>
      ) : loadFailed ? (
        <button
          className="button secondary"
          type="button"
          onClick={() => {
            setLoading(true);
            setLoadFailed(false);
            setError("");
            setLoadAttempt((attempt) => attempt + 1);
          }}
        >{t("Retry loading payment")}</button>
      ) : payment?.status === "paid" ? (
        <div className="stack">
          <p role="status">{t("Payment confirmed")}</p>
          <button
            className="button secondary"
            type="button"
            onClick={onConfirmed}
          >{t("Back to bookings")}</button>
        </div>
      ) : method === null ? (
        <div className="stack">
          <h3>{t("Choose a payment method")}</h3>
          <div className="profile-actions">
            <button
              className="button"
              type="button"
              onClick={() => choose("card")}
            >{t("Card")}</button>
            <button
              className="button secondary"
              type="button"
              onClick={() => choose("kaspi_qr")}
            >{t("Kaspi QR")}</button>
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="flex items-center justify-between gap-3">
            <h3>{t(method === "card" ? "Card" : "Kaspi QR")}</h3>
            <button
              className="button small secondary"
              type="button"
              disabled={submitting}
              onClick={() => {
                setMethod(null);
                setError("");
              }}
            >{t("Back")}</button>
          </div>
          <p role="status">{t("Awaiting payment")}</p>
          <p className="muted">{t("Demo payment. No money is collected.")}</p>
          {activePayment && method === "kaspi_qr" ? (
            <>
              <QrPayment
                paymentId={activePayment.payment_id}
                onConfirmed={onConfirmed}
                onBlocked={setPaymentBlock}
              />
              <p className="muted payment-reference">{t("Payment ID ")}{t(activePayment.payment_id)}
              </p>
            </>
          ) : activePayment ? (
            <>
              <p className="muted payment-reference">{t("Payment ID ")}{t(activePayment.payment_id)}
              </p>
              {demoConfirmation && (
                <>
                  <p className="muted">{t("Local test mode. This simulates a successful payment.")}</p>
                  <button
                    className="button"
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      void submit(async () => {
                        await api(
                          `payments/${activePayment.payment_id}/demo-confirm`,
                          "POST",
                          { method },
                        );
                        onConfirmed();
                      });
                    }}
                  >
                    {t(submitting ? "Confirming…" : "Confirm demo payment")}
                  </button>
                </>
              )}
            </>
          ) : method === "card" ? (
            <form
              className="stack"
              autoComplete="off"
              onSubmit={continueWithCard}
            >
              {savedCards.length > 0 && (
                <fieldset className="demo-card card-choice">
                  <legend>{t("Pay with")}</legend>
                  <label>
                    <input
                      type="radio"
                      name="cardChoice"
                      value="new"
                      checked={cardChoice === "new"}
                      onChange={() => setCardChoice("new")}
                    />{t("New card")}</label>
                  {savedCards.map((card) => (
                    <label key={card.card_id}>
                      <input
                        type="radio"
                        name="cardChoice"
                        value={card.card_id}
                        checked={cardChoice === card.card_id}
                        onChange={() => setCardChoice(card.card_id)}
                      />
                      •••• {card.card_last4}
                      {t(card.card_holder && ` · ${card.card_holder}`)}
                      {t(card.card_expiry && ` · ${card.card_expiry}`)}
                    </label>
                  ))}
                </fieldset>
              )}
              {cardChoice === "new" && (
                <>
                  <DemoCardDetails />
                  <p className="muted">{t("Any 16-digit card number works. Only the last four digits are saved.")}</p>
                </>
              )}
              <button className="button" disabled={submitting}>
                {t(submitting ? "Starting payment…" : "Continue with Card")}
              </button>
            </form>
          ) : submitting ? (
            <p role="status">{t("Opening QR…")}</p>
          ) : (
            <button
              className="button"
              type="button"
              onClick={() => void startPayment("kaspi_qr")}
            >{t("Retry opening QR")}</button>
          )}
        </div>
      )}
    </Dialog>
  );
}
