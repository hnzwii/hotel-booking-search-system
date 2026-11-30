export const cancellationUpdatesChannel = "hotel-cancellation-updates";

export function paymentCancellationBlock(status: string | null) {
  if (status === "pending")
    return "Payment is temporarily unavailable while your cancellation request is pending.";
  if (status === "approved")
    return "Payment is unavailable because this booking was cancelled.";
  return null;
}
