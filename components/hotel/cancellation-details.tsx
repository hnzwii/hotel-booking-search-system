import { useState } from "react";
import { ActionHint } from "./action-hint";
import {
  cancellationDetailsLimit,
  cancellationReasons,
} from "@/lib/cancellation-reasons";
import { Dialog } from "./dialog";
import {
  bookingStatusLabel,
  cancellationRequestLabel,
  dateLabel,
  money,
  type Booking,
  type CancellationPayment,
} from "./types";

const refundLabels = {
  pending: "Refund pending",
  failed: "Refund failed",
  demo_completed: "Demo refund completed",
  issued: "Refund issued",
};
const paymentMethod = { card: "Card", kaspi_qr: "Kaspi QR" };
const noRefund = "No payment was collected. No refund is needed";

export function BookingStatusBadge({ booking }: { booking: Booking }) {
  return (
    <span
      className={`badge ${booking.status}`}
      role="group"
      aria-label="Booking status"
    >
      {bookingStatusLabel(booking)}
    </span>
  );
}

function refundStatusLabel(payment?: CancellationPayment | null) {
  if (!payment) return "No refund needed";
  return payment.refund_status
    ? refundLabels[payment.refund_status]
    : "Refund status unavailable";
}

export function GuestCancellationSummary({ booking }: { booking: Booking }) {
  const status = booking.cancellation_status;
  if (!status) return null;
  return (
    <div className="guest-cancellation-summary">
      <span className={`badge ${status === "pending" ? "pending" : status === "approved" ? "confirmed" : ""}`}>
        Cancellation {cancellationRequestLabel(booking).toLowerCase()}
      </span>
      {status === "approved" && (
        <span className="muted">{refundStatusLabel(booking.cancellation_payment)}</span>
      )}
    </div>
  );
}

export function GuestCancellation({ booking }: { booking: Booking }) {
  const [open, setOpen] = useState(false);
  const status = booking.cancellation_status;
  if (!status) return null;
  const trigger = (descriptionId?: string) => (
    <button
      type="button"
      className="button inactive-action cancellation-status-button"
      aria-describedby={descriptionId}
      onClick={() => setOpen(true)}
    >
      Cancellation status
    </button>
  );
  return (
    <>
      {status === "pending" ? (
        <ActionHint hint="You already requested cancellation">{trigger}</ActionHint>
      ) : trigger()}
      {open && (
        <Dialog title="Cancellation details" onClose={() => setOpen(false)}>
          <dl className="profile-details stay-details">
            <div>
              <dt>Booking</dt>
              <dd>{booking.booking_id}</dd>
            </div>
            <div>
              <dt>Cancellation request</dt>
              <dd>{cancellationRequestLabel(booking)}</dd>
            </div>
            <div>
              <dt>Check-in</dt>
              <dd>{dateLabel(booking.check_in)}</dd>
            </div>
            <div>
              <dt>Check-out</dt>
              <dd>{dateLabel(booking.check_out)}</dd>
            </div>
          </dl>
          <CancellationDetails request={booking} emphasizeRefund />
        </Dialog>
      )}
    </>
  );
}

export function CancellationReason({
  request,
}: {
  request: Pick<Booking, "cancellation_reason" | "cancellation_details">;
}) {
  return (
    <>
      <div>
        {request.cancellation_reason
          ? cancellationReasons[request.cancellation_reason]
          : "Reason not provided"}
      </div>
      {request.cancellation_details && (
        <div className="cancellation-comment">{request.cancellation_details}</div>
      )}
    </>
  );
}

export function StaffRefundStatus({
  request,
  needsAction,
}: {
  request: Pick<Booking, "cancellation_status" | "cancellation_payment">;
  needsAction: boolean;
}) {
  if (request.cancellation_status !== "approved") return "—";
  const payment = request.cancellation_payment;
  if (!payment) return <span className="muted">No refund needed</span>;
  return (
    <>
      <span className={needsAction ? "badge refund-needs-action" : undefined}>
        {refundStatusLabel(payment)}
      </span>
      <small>
        {money(payment.amount)} · {paymentMethod[payment.method]}
      </small>
    </>
  );
}

export function CancellationDetails({
  request,
  emphasizeRefund = false,
}: {
  request: Pick<
    Booking,
    "cancellation_reason" | "cancellation_details" | "cancellation_payment"
  > &
    Partial<Pick<Booking, "cancellation_status">>;
  emphasizeRefund?: boolean;
}) {
  const { cancellation_payment } = request;
  return (
    <div className="cancellation-details">
      <CancellationReason request={request} />
      {request.cancellation_status === "approved" && (
        <div className="cancellation-refund">
          {cancellation_payment ? (
            <>
              <strong className={emphasizeRefund && cancellation_payment.refund_status ? "badge cancelled staff-refund-badge" : undefined}>
                {refundStatusLabel(cancellation_payment)}
              </strong>
              <div>
                {money(cancellation_payment.amount)} ·{" "}
                {paymentMethod[cancellation_payment.method]}
              </div>
            </>
          ) : (
            refundStatusLabel()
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

export function GuestContactInformation({
  guest,
}: {
  guest: Pick<Booking, "email" | "phone">;
}) {
  if (!guest.email && !guest.phone) return null;
  return (
    <div>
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
    </div>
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
