import { createPaymentQueue } from "../utils/inMemoryQueue";

export const paymentQueue = createPaymentQueue(
  async (data, attempt) => {
    const { PaymentProcessor } = await import("../services/payment.processor");
    const { PaymentRepository } = await import("../repositories/payment.repository");
    const { FakeGateway } = await import("../gateways/fake.gateway");

    const processor = new PaymentProcessor(new PaymentRepository(), new FakeGateway());
    await processor.process(data.paymentId);
  },
  {
    maxAttempts: 3,
    backoffDelay: 2000,
  }
);
