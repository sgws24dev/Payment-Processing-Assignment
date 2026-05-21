import { z } from "zod";

export const createPaymentSchema = z.object({
  amount: z.number().positive("Amount must be positive"),
  currency: z.string().min(3).max(3, "Currency must be a 3-letter code"),
  customerId: z.string().min(1, "Customer ID is required"),
});

export const webhookSchema = z.object({
  paymentId: z.string().uuid("Invalid payment ID"),
  status: z.enum(["SUCCESS", "FAILED"]),
  transactionId: z.string().optional(),
  timestamp: z.string(),
});
