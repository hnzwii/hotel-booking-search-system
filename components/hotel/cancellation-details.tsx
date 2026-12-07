
import { useI18n } from "@/components/hotel/i18n";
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
  const { t } = useI18n();
  return (
    <span
      className={`badge ${booking.status}`}
      role="group"
      aria-label={t("Booking status")}
    >
      {t(bookingStatusLabel(booking))}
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
  const { t } = useI18n();
  const status = booking.cancellation_status;
  if (!status) return null;
  return (
    <div className="guest-cancellation-summary">
      <span className={`badge ${status === "pending" ? "pending" : status === "approved" ? "confirmed" : ""}`}>{t("Cancellation ")}{t(cancellationRequestLabel(booking)).toLocaleLowerCase()}
      </span>
      {status === "approved" && (
        <span className="muted">{t(refundStatusLabel(booking.cancellation_payment))}</span>
      )}
    </div>
  );
}

export function GuestCancellation({ booking }: { booking: Booking }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const status = booking.cancellation_status;
  if (!status) return null;
  const trigger = (descriptionId?: string) => (
    <button
      type="button"
      className="button inactive-action cancellation-status-button"
      aria-describedby={descriptionId}
      onClick={() => setOpen(true)}
    >{t("Cancellation status")}</button>
  );
  return (
    <>
      {status === "pending" ? (
        <ActionHint hint="You already requested cancellation">{trigger}</ActionHint>
      ) : trigger()}
      {open && (
        <Dialog title={t("Cancellation details")} onClose={() => setOpen(false)}>
          <dl className="profile-details stay-details">
            <div>
              <dt>{t("Booking")}</dt>
              <dd>{booking.booking_id}</dd>
            </div>
            <div>
              <dt>{t("Cancellation request")}</dt>
              <dd>{t(cancellationRequestLabel(booking))}</dd>
            </div>
            <div>
              <dt>{t("Check-in")}</dt>
              <dd>{dateLabel(booking.check_in, locale)}</dd>
            </div>
            <div>
              <dt>{t("Check-out")}</dt>
              <dd>{dateLabel(booking.check_out, locale)}</dd>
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
  const { t } = useI18n();
  return (
    <>
      <div>
        {t(request.cancellation_reason
          ? cancellationReasons[request.cancellation_reason]
          : "Reason not provided")}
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
  const { t, locale } = useI18n();
  if (request.cancellation_status !== "approved") return "—";
  const payment = request.cancellation_payment;
  if (!payment) return <span className="muted">{t("No refund needed")}</span>;
  return (
    <>
      <span className={needsAction ? "badge refund-needs-action" : undefined}>
        {t(refundStatusLabel(payment))}
      </span>
      <small>
        {money(payment.amount, locale)} · {t(paymentMethod[payment.method])}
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
  const { t, locale } = useI18n();
  const { cancellation_payment } = request;
  return (
    <div className="cancellation-details">
      <CancellationReason request={request} />
      {request.cancellation_status === "approved" && (
        <div className="cancellation-refund">
          {cancellation_payment ? (
            <>
              <strong className={emphasizeRefund && cancellation_payment.refund_status ? "badge cancelled staff-refund-badge" : undefined}>
                {t(refundStatusLabel(cancellation_payment))}
              </strong>
              <div>
                {money(cancellation_payment.amount, locale)} ·{" "}
                {t(paymentMethod[cancellation_payment.method])}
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
  const { t, locale } = useI18n();
  const payment = booking.cancellation_payment;
  return (
    <dl className="profile-details stay-details">
      <div>
        <dt>{t("Booking")}</dt>
        <dd>{booking.booking_id}</dd>
      </div>
      <div>
        <dt>{t("Payment status")}</dt>
        <dd>
          {t(payment
            ? payment.status === "paid"
              ? "Paid"
              : "Refunded"
            : "Unpaid")}
        </dd>
      </div>
      {payment ? (
        <>
          <div>
            <dt>{t("Refund amount")}</dt>
            <dd>{money(payment.amount, locale)}</dd>
          </div>
          <div>
            <dt>{t("Original payment method")}</dt>
            <dd>{t(paymentMethod[payment.method])}</dd>
          </div>
        </>
      ) : (
        <div>{t(noRefund)}</div>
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
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  return (
    <>
      <label>{t("Reason for cancellation")}<select
          name="reason"
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        >
          <option value="">{t("Choose a reason")}</option>
          {Object.entries(cancellationReasons).map(([value, label]) => (
            <option value={value} key={value}>
              {t(label)}
            </option>
          ))}
        </select>
      </label>
      <label>{t("Additional details")}<textarea
          name="additionalDetails"
          rows={3}
          maxLength={cancellationDetailsLimit}
          required={reason === "other"}
        />
      </label>
    </>
  );
}
