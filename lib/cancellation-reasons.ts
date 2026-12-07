export const cancellationReasons = {
  change_of_plans: "Change of plans",
  booked_by_mistake: "Booked by mistake",
  found_another_accommodation: "Found another accommodation",
  other: "Other",
} as const;

export type CancellationReason = keyof typeof cancellationReasons;
export const cancellationDetailsLimit = 500;
