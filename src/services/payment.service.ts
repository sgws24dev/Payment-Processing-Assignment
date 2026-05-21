import { PaymentRepository } from "../repositories/payment.repository";
import { paymentQueue } from "../queues/payment.queue";
import { CreatePaymentDto, PaymentResponse, PaymentStatus } from "../types/payment";
import { logger } from "../logger";

export class PaymentService {
  constructor(private readonly repo: PaymentRepository) {}

  async createPayment(dto: CreatePaymentDto): Promise<PaymentResponse> {
    const existing = await this.repo.findByIdempotencyKey(dto.idempotencyKey);

    if (existing) {
      logger.info(
        { idempotencyKey: dto.idempotencyKey, paymentId: existing.id },
        "Idempotency hit: returning existing payment"
      );
      return this.toResponse(existing);
    }

    const payment = await this.repo.create({
      idempotencyKey: dto.idempotencyKey,
      amount: dto.amount,
      currency: dto.currency,
      customerId: dto.customerId,
    });

    logger.info(
      { paymentId: payment.id, amount: payment.amount },
      "Payment created"
    );

    paymentQueue.add(payment.id);

    return this.toResponse(payment);
  }

  async getPayment(id: string): Promise<PaymentResponse | null> {
    const payment = await this.repo.findById(id);

    if (!payment) return null;

    return this.toResponse(payment);
  }

  async retryPayment(id: string): Promise<PaymentResponse | null> {
    const payment = await this.repo.findById(id);

    if (!payment) return null;

    if (payment.status === PaymentStatus.SUCCESS) {
      logger.info({ paymentId: id }, "Cannot retry already succeeded payment");
      return this.toResponse(payment);
    }

    paymentQueue.add(id);

    logger.info({ paymentId: id }, "Retry job enqueued");

    return this.toResponse(payment);
  }

  private toResponse(payment: any): PaymentResponse {
    return {
      id: payment.id,
      idempotencyKey: payment.idempotencyKey,
      amount: payment.amount,
      currency: payment.currency,
      customerId: payment.customerId,
      status: payment.status as PaymentStatus,
      retryCount: payment.retryCount,
      externalTransactionId: payment.externalTransactionId,
      version: payment.version,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }
}
