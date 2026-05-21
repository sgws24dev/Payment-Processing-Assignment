import { paymentQueue } from "../queues/payment.queue";
import { logger } from "../logger";

paymentQueue.onCompleted((data, attempt) => {
  logger.info({ paymentId: data.paymentId, attempt }, "Payment processed successfully");
});

paymentQueue.onFailed((data, attempt, error) => {
  logger.error(
    { paymentId: data.paymentId, attempt, error: error?.message },
    "Payment processing failed after all retries"
  );
});

paymentQueue.start();

logger.info("Payment worker started");
