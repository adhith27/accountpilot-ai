import { z } from "zod";

export const registerSchema = z.object({
  firmName: z.string().trim().min(2).max(120),

  fullName: z.string().trim().min(2).max(100),

  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),

  password: z.string().min(8).max(72),
});
