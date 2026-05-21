export enum PaymentStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
}

export interface CreatePaymentDto {
  amount: number;
  currency: string;
  customerId: string;
  idempotencyKey: string;
}

export interface GatewayResponse {
  success: boolean;
  transactionId?: string;
  error?: string;
}

export interface PaymentResponse {
  id: string;
  idempotencyKey: string;
  amount: number;
  currency: string;
  customerId: string;
  status: PaymentStatus;
  retryCount: number;
  externalTransactionId?: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookPayload {
  paymentId: string;
  status: PaymentStatus;
  transactionId?: string;
  timestamp: string;
}
