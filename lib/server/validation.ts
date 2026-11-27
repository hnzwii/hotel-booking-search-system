import { z } from "zod";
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
export function hotelToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.HOTEL_TIMEZONE || "Asia/Almaty",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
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
export const profileNameFields = z.union([
  z
    .strictObject({ firstName: namePart, lastName: namePart })
    .refine(
      ({ firstName, lastName }) => firstName.length + lastName.length < 100,
      "First and last name together must be at most 100 characters",
    ),
  guestFields.pick({ fullName: true }).strict(),
]);
export const stayFields = z.object({
  checkIn: dateValue,
  checkOut: dateValue,
  typeCode: z.enum(["STD", "DLX", "STE"]),
  guests: z.coerce.number().int().min(1).max(4),
});
export const bookingFields = stayFields.extend({
  guestId: z.string().max(12).optional(),
  fullName: z.string().trim().min(2).max(100).optional(),
  email: z.email().max(254).optional(),
  specialRequest: z.string().trim().max(500).default(""),
});
