import { z } from "zod";
import {
  cancellationDetailsLimit,
  cancellationReasons,
  type CancellationReason,
} from "../cancellation-reasons";
import { hotelDateFormatter } from "../stays";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const dateValue = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
    );
  }, "Invalid date");
export const hotelTimeZone = process.env.HOTEL_TIMEZONE || "Asia/Almaty";
const hotelDate = hotelDateFormatter(hotelTimeZone);
export const hotelToday = () => hotelDate.format(new Date());
export function checkDates(checkIn: string, checkOut: string, future = true) {
  if (checkOut <= checkIn)
    throw new HttpError(400, "Check-out must be after check-in");
  if (future && checkIn < hotelToday())
    throw new HttpError(400, "Check-in cannot be in the past");
}
export const guestFields = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
});
const namePart = z.string().trim().min(1).max(100);
const profileContactFields = {
  country: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || null)
    .nullish(),
  phone: z
    .string()
    .trim()
    .max(40)
    .transform((value) => value || null)
    .nullish()
    .refine((value) => {
      if (value == null) return true;
      const digits = value.replace(/\D/g, "").length;
      return (
        digits >= 7 &&
        digits <= 15 &&
        /^\+[1-9](?:\d|\(\d+\)|[ .-]+(?=[\d(]))*$/.test(value)
      );
    }, "Enter an international phone number starting with +"),
};
export const profileUpdateFields = z.union([
  z
    .strictObject({
      firstName: namePart,
      lastName: namePart,
      ...profileContactFields,
    })
    .refine(
      ({ firstName, lastName }) => firstName.length + lastName.length < 100,
      "First and last name together must be at most 100 characters",
    ),
  guestFields.pick({ fullName: true }).extend(profileContactFields).strict(),
  z
    .strictObject(profileContactFields)
    .refine(
      ({ country, phone }) => country !== undefined || phone !== undefined,
    ),
]);
export const stayFields = z.object({
  checkIn: dateValue,
  checkOut: dateValue,
  typeCode: z.enum(["STD", "DLX", "STE"]),
  guests: z.coerce.number().int().min(1).max(4),
});
export const roomFloor = z.number().int().min(-2147483648).max(2147483647);
export const cancellationRequestFields = z
  .object({
    reason: z.enum(Object.keys(cancellationReasons) as CancellationReason[], {
      error: "Choose a reason for cancellation",
    }),
    additionalDetails: z
      .string({ error: "Additional details must be text" })
      .trim()
      .max(cancellationDetailsLimit, "Additional details must be at most 500 characters")
      .refine((value) => !value.includes("\0"), "Additional details contain invalid text")
      .default("")
      .transform((value) => value || null),
  })
  .refine(({ reason, additionalDetails }) => reason !== "other" || additionalDetails, {
    path: ["additionalDetails"],
    message: "Enter additional details when the reason is Other",
  });
export const roomAvailabilityFields = stayFields.extend({
  floor: z
    .union([
      z.literal("unknown").transform(() => null),
      z
        .string()
        .regex(/^-?\d+$/)
        .transform(Number)
        .pipe(roomFloor),
    ])
    .optional(),
});
export const bookingFields = stayFields.extend({
  guestId: z.string().max(12).optional(),
  fullName: z.string().trim().min(2).max(100).optional(),
  email: z.email().max(254).optional(),
  specialRequest: z.string().trim().max(500).default(""),
});
