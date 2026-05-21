import crypto from "crypto";
import { PaymentStatus } from "../types/payment";

export interface PaymentRecord {
  id: string;
  idempotencyKey: string;
  amount: number;
  currency: string;
  customerId: string;
  status: PaymentStatus;
  retryCount: number;
  externalTransactionId: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AttemptRecord {
  id: string;
  paymentId: string;
  attemptNo: number;
  status: string;
  response: string | null;
  createdAt: Date;
}

class InMemoryDataStore {
  private payments: Map<string, PaymentRecord> = new Map();
  private idempotencyIndex: Map<string, string> = new Map();
  private attempts: Map<string, AttemptRecord[]> = new Map();

  createPayment(data: {
    idempotencyKey: string;
    amount: number;
    currency: string;
    customerId: string;
  }): PaymentRecord {
    const id = crypto.randomUUID();
    const now = new Date();
    const payment: PaymentRecord = {
      id,
      idempotencyKey: data.idempotencyKey,
      amount: data.amount,
      currency: data.currency,
      customerId: data.customerId,
      status: PaymentStatus.PENDING,
      retryCount: 0,
      externalTransactionId: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.payments.set(id, payment);
    this.idempotencyIndex.set(data.idempotencyKey, id);
    return { ...payment };
  }

  findById(id: string): PaymentRecord | null {
    const p = this.payments.get(id);
    return p ? { ...p } : null;
  }

  findByIdempotencyKey(key: string): PaymentRecord | null {
    const id = this.idempotencyIndex.get(key);
    if (!id) return null;
    return this.findById(id);
  }

  updateStatus(
    id: string,
    status: PaymentStatus,
    expectedVersion: number,
    externalTransactionId?: string
  ): boolean {
    const payment = this.payments.get(id);
    if (!payment) return false;
    if (payment.version !== expectedVersion) return false;

    payment.status = status;
    payment.version += 1;
    payment.updatedAt = new Date();
    if (externalTransactionId) {
      payment.externalTransactionId = externalTransactionId;
    }
    return true;
  }

  incrementRetry(id: string): PaymentRecord | null {
    const payment = this.payments.get(id);
    if (!payment) return null;
    payment.retryCount += 1;
    payment.updatedAt = new Date();
    return { ...payment };
  }

  addAttempt(data: {
    paymentId: string;
    attemptNo: number;
    status: string;
    response?: string;
  }): AttemptRecord {
    const attempt: AttemptRecord = {
      id: crypto.randomUUID(),
      paymentId: data.paymentId,
      attemptNo: data.attemptNo,
      status: data.status,
      response: data.response ?? null,
      createdAt: new Date(),
    };
    const existing = this.attempts.get(data.paymentId) || [];
    existing.push(attempt);
    this.attempts.set(data.paymentId, existing);
    return { ...attempt };
  }

  getAttempts(paymentId: string): AttemptRecord[] {
    return (this.attempts.get(paymentId) || []).map((a) => ({ ...a }));
  }

  clear(): void {
    this.payments.clear();
    this.idempotencyIndex.clear();
    this.attempts.clear();
  }
}

export const store = new InMemoryDataStore();
