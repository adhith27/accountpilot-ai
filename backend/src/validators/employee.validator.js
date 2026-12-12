import { z } from "zod";

export const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(100),

  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),

  password: z.string().min(8).max(72),

  role: z.enum(["ADMIN", "ACCOUNTANT", "REVIEWER"]),
});

export const updateEmployeeRoleSchema = z.object({
  role: z.enum(["ADMIN", "ACCOUNTANT", "REVIEWER"]),
});

export const employeeIdSchema = z.object({
  id: z.string().uuid(),
});
