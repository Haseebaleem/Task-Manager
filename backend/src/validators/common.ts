import { z } from "zod";

export const uuid = z.uuid("Invalid id");

/** 10+ characters with upper case, lower case and a digit. */
export const password = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128)
  .regex(/[a-z]/, "Password needs a lower-case letter")
  .regex(/[A-Z]/, "Password needs an upper-case letter")
  .regex(/\d/, "Password needs a digit");

export const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"));
export const personName = z.string().trim().min(2, "Enter a name").max(60);
export const hue = z.coerce.number().int().min(0).max(359);
