//
import { z } from "zod";

const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
    "Invalid GSTIN format.",
  )
  .optional()
  .or(z.literal(""));

export const createClientSchema = z.object({
  clientCode: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  gstin: gstinSchema,
  address: z.string().trim().max(500).optional().or(z.literal("")),
});

export const updateClientSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    phone: z.string().trim().max(20).optional().or(z.literal("")),
    gstin: gstinSchema,
    address: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });

export const clientIdSchema = z.object({
  id: z.string().uuid(),
});

export const assignClientSchema = z.object({
  employeeId: z.string().uuid(),
  notes: z.string().trim().max(500).optional(),
});

// Employee work-history validation
export const createWorkHistorySchema = z.object({
  action: z.enum([
    "DOCUMENT_REVIEW",
    "BANK_RECONCILIATION",
    "INVOICE_VERIFICATION",
    "GST_REVIEW",
    "LEDGER_VERIFICATION",
    "OTHER",
  ]),
  description: z.string().trim().min(5).max(1000),
});
export const updateClientStatusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]),
  reason: z.string().trim().max(500).optional(),
});
