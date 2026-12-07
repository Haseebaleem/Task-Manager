import { z } from "zod";
import { email, hue, password, personName } from "./common.js";

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(128) });
export const registerSchema = z.object({ name: personName, email, password });
export const updateMeSchema = z.object({ name: personName.optional(), avatarHue: hue.optional() });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password });
