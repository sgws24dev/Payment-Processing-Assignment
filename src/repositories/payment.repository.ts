import { store } from "../config/dataStore";
import { PaymentStatus } from "../types/payment";

export class PaymentRepository {
  async create(data: {
    idempotencyKey: string;
    amount: number;
    currency: string;
    customerId: string;
  }) {
    const payment = store.createPayment(data);
    return {
      ...payment,
      attempts: () => Promise.resolve(store.getAttempts(payment.id)),
    };
  }

  async findById(id: string) {
    const payment = store.findById(id);
    if (!payment) return null;
    return {
      ...payment,
      attempts: () => Promise.resolve(store.getAttempts(payment.id)),
    };
  }

  async findByIdempotencyKey(key: string) {
    const payment = store.findByIdempotencyKey(key);
    if (!payment) return null;
    return {
      ...payment,
      attempts: () => Promise.resolve(store.getAttempts(payment.id)),
    };
  }

  async updateStatus(
    id: string,
    status: PaymentStatus,
    expectedVersion: number,
    externalTransactionId?: string
  ) {
    return store.updateStatus(id, status, expectedVersion, externalTransactionId);
  }

  async incrementRetry(id: string) {
    const payment = store.incrementRetry(id);
    if (!payment) return null;
    return {
      ...payment,
      attempts: () => Promise.resolve(store.getAttempts(payment.id)),
    };
  }

  async addAttempt(data: {
    paymentId: string;
    attemptNo: number;
    status: string;
    response?: string;
  }) {
    const attempt = store.addAttempt(data);
    return {
      ...attempt,
      payment: async () => store.findById(attempt.paymentId),
    };
  }
}
