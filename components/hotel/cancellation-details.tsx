import { useState } from "react";
import {
  cancellationDetailsLimit,
  cancellationReasons,
} from "@/lib/cancellation-reasons";
import { money, type Booking, type CancellationPayment } from "./types";

const refundLabels = {
  pending: "Refund pending",
  failed: "Refund failed",
  demo_completed: "Demo refund completed",
  issued: "Refund issued",
};
const paymentMethod = { card: "Card", kaspi_qr: "Kaspi QR" };
const noRefund = "No payment was collected. No refund is needed";

export function CancellationDetails({
  request,
}: {
  request: Pick<
    Booking,
    "cancellation_reason" | "cancellation_details" | "cancellation_payment"
  > &
    Partial<Pick<Booking, "cancellation_status">>;
}) {
  const { cancellation_reason, cancellation_details, cancellation_payment } =
    request;
  return (
    <div className="cancellation-details">
      <div>
        {cancellation_reason
          ? cancellationReasons[cancellation_reason]
          : "Reason not provided"}
      </div>
      {cancellation_details && (
        <div className="cancellation-comment">{cancellation_details}</div>
      )}
      {request.cancellation_status === "approved" && (
        <div className="cancellation-refund">
          {cancellation_payment ? (
            <>
              <strong>
                {cancellation_payment.refund_status
                  ? refundLabels[cancellation_payment.refund_status]
                  : "Refund status unavailable"}
              </strong>
              <div>
                {money(cancellation_payment.amount)} ·{" "}
                {paymentMethod[cancellation_payment.method]}
              </div>
            </>
          ) : (
            noRefund
          )}
        </div>
      )}
    </div>
  );
}

export function CancellationRefundPreview({
  booking,
}: {
  booking: {
    booking_id: string;
    cancellation_payment?: CancellationPayment | null;
  };
}) {
  const payment = booking.cancellation_payment;
  return (
    <dl className="profile-details stay-details">
      <div>
        <dt>Booking</dt>
        <dd>{booking.booking_id}</dd>
      </div>
      <div>
        <dt>Payment status</dt>
        <dd>
          {payment
            ? payment.status === "paid"
              ? "Paid"
              : "Refunded"
            : "Unpaid"}
        </dd>
      </div>
      {payment ? (
        <>
          <div>
            <dt>Refund amount</dt>
            <dd>{money(payment.amount)}</dd>
          </div>
          <div>
            <dt>Original payment method</dt>
            <dd>{paymentMethod[payment.method]}</dd>
          </div>
        </>
      ) : (
        <div>{noRefund}</div>
      )}
    </dl>
  );
}

export function ContactCancellationGuest({
  guest,
}: {
  guest: Pick<Booking, "email" | "phone">;
}) {
  if (!guest.email && !guest.phone) return null;
  return (
    <details>
      <summary>Contact guest</summary>
      {guest.email && (
        <div>
          <a
            href={`mailto:${encodeURIComponent(guest.email).replace("%40", "@")}`}
          >
            {guest.email}
          </a>
        </div>
      )}
      {guest.phone && (
        <div>
          <a href={`tel:${guest.phone.replace(/[^\d+]/g, "")}`}>
            {guest.phone}
          </a>
        </div>
      )}
    </details>
  );
}

export function CancellationReasonFields() {
  const [reason, setReason] = useState("");
  return (
    <>
      <label>
        Reason for cancellation
        <select
          name="reason"
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        >
          <option value="">Choose a reason</option>
          {Object.entries(cancellationReasons).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Additional details
        <textarea
          name="additionalDetails"
          rows={3}
          maxLength={cancellationDetailsLimit}
          required={reason === "other"}
        />
      </label>
    </>
  );
}
