import { PaymentRepository } from "../repositories/payment.repository";
import { FakeGateway } from "../gateways/fake.gateway";
import { PaymentStatus, GatewayResponse } from "../types/payment";
import { logger } from "../logger";

export class PaymentProcessor {
  constructor(
    private readonly repo: PaymentRepository,
    private readonly gateway: FakeGateway
  ) {}

  async process(paymentId: string): Promise<void> {
    const payment = await this.repo.findById(paymentId);

    if (!payment) {
      logger.error({ paymentId }, "Payment not found for processing");
      return;
    }

    if (payment.status === PaymentStatus.SUCCESS) {
      logger.info({ paymentId }, "Payment already processed, skipping");
      return;
    }

    const acquired = await this.repo.updateStatus(
      paymentId,
      PaymentStatus.PROCESSING,
      payment.version
    );

    if (!acquired) {
      logger.warn(
        { paymentId },
        "Concurrency conflict: another worker is processing this payment"
      );
      return;
    }

    logger.info({ paymentId }, "Processing payment");

    let response: GatewayResponse;
    try {
      response = await this.gateway.processPayment();
    } catch (error: any) {
      logger.error(
        { paymentId, error: error.message },
        "Gateway threw exception"
      );

      await this.repo.addAttempt({
        paymentId,
        attemptNo: payment.retryCount + 1,
        status: "FAILED",
        response: error.message,
      });

      await this.repo.incrementRetry(paymentId);
      throw error;
    }

    if (response.success) {
      const updated = await this.repo.updateStatus(
        paymentId,
        PaymentStatus.SUCCESS,
        payment.version + 1,
        response.transactionId
      );

      if (!updated) {
        logger.warn(
          { paymentId },
          "Failed to update payment to SUCCESS (version mismatch)"
        );
      }

      await this.repo.addAttempt({
        paymentId,
        attemptNo: payment.retryCount + 1,
        status: "SUCCESS",
        response: JSON.stringify(response),
      });

      logger.info(
        { paymentId, transactionId: response.transactionId },
        "Payment processed successfully"
      );
    } else {
      await this.repo.addAttempt({
        paymentId,
        attemptNo: payment.retryCount + 1,
        status: "FAILED",
        response: response.error || "Gateway declined",
      });

      await this.repo.incrementRetry(paymentId);

      logger.warn(
        { paymentId, error: response.error },
        "Gateway returned failure"
      );

      throw new Error(response.error || "Gateway declined payment");
    }
  }
}
