import { PaymentRepository } from "../repositories/payment.repository";
import { PaymentStatus, WebhookPayload } from "../types/payment";
import { logger } from "../logger";

export class WebhookService {
  constructor(private readonly repo: PaymentRepository) {}

  async handleWebhook(payload: WebhookPayload): Promise<{ accepted: boolean; message: string }> {
    const payment = await this.repo.findById(payload.paymentId);

    if (!payment) {
      logger.warn({ paymentId: payload.paymentId }, "Webhook for unknown payment");
      return { accepted: false, message: "Payment not found" };
    }

    if (payment.status === PaymentStatus.SUCCESS) {
      logger.info(
        { paymentId: payload.paymentId, incomingStatus: payload.status },
        "Ignoring webhook: payment already in terminal SUCCESS state"
      );
      return { accepted: true, message: "Ignored: already succeeded" };
    }

    if (
      payment.status === PaymentStatus.FAILED &&
      payload.status === PaymentStatus.SUCCESS
    ) {
      logger.warn(
        { paymentId: payload.paymentId },
        "Rejecting webhook: cannot transition from FAILED to SUCCESS"
      );
      return { accepted: false, message: "Cannot transition from FAILED to SUCCESS" };
    }

    const expectedVersion = payment.version;

    const updated = await this.repo.updateStatus(
      payload.paymentId,
      payload.status as PaymentStatus,
      expectedVersion,
      payload.transactionId
    );

    if (updated) {
      logger.info(
        { paymentId: payload.paymentId, status: payload.status },
        "Webhook applied successfully"
      );
      return { accepted: true, message: "Status updated" };
    }

    logger.warn(
      { paymentId: payload.paymentId },
      "Webhook rejected due to version conflict"
    );
    return { accepted: false, message: "Version conflict" };
  }
}
