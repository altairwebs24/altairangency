import { z } from "zod";

const referralCodeSchema = z
  .string()
  .trim()
  .max(32)
  .regex(/^[A-Za-z0-9-]{4,32}$/)
  .nullable()
  .optional()
  .transform((value) => value || null);

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
  phone: z.string().trim().max(40).default(""),
  message: z.string().trim().min(10).max(1500),
  referral_code: referralCodeSchema,
});

export const affiliateSignupSchema = z.object({
  display_name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
  phone: z.string().trim().min(6).max(40),
  payout_method: z.enum(["bank_transfer", "paypal", "other"]),
  promotion_channel: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(72),
});