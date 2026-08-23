import { z } from "zod";

const optionalText = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max)]).optional();

const optionalDate = z.union([
  z.literal(""),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
]).optional();

export const myProfileSchema = z.object({
  phone: optionalText(50),
  gender: optionalText(50),
  date_of_birth: optionalDate,
  nationality: optionalText(100),
  address_line1: optionalText(255),
  city: optionalText(100),
  country: optionalText(100),
  emergency_contact_name: optionalText(200),
  emergency_contact_phone: optionalText(50),
});

export type MyProfileInput = z.infer<typeof myProfileSchema>;
