import { PaymentProcessor } from "../src/services/payment.processor";
import { PaymentRepository } from "../src/repositories/payment.repository";
import { FakeGateway } from "../src/gateways/fake.gateway";
import { PaymentStatus } from "../src/types/payment";

jest.mock("../src/repositories/payment.repository");

describe("PaymentProcessor", () => {
  let processor: PaymentProcessor;
  let repo: jest.Mocked<PaymentRepository>;
  let gateway: FakeGateway;

  beforeEach(() => {
    repo = new PaymentRepository() as jest.Mocked<PaymentRepository>;
    gateway = new FakeGateway();
    processor = new PaymentProcessor(repo, gateway);
  });

  it("should skip processing if payment not found", async () => {
    repo.findById.mockResolvedValue(null);

    await processor.process("nonexistent");

    expect(repo.updateStatus).not.toHaveBeenCalled();
  });

  it("should skip processing if payment already SUCCESS", async () => {
    repo.findById.mockResolvedValue({
      id: "p-1",
      status: PaymentStatus.SUCCESS,
      version: 2,
    } as any);

    await processor.process("p-1");

    expect(repo.updateStatus).not.toHaveBeenCalled();
  });

  it("should skip if concurrency lock not acquired", async () => {
    repo.findById.mockResolvedValue({
      id: "p-1",
      status: PaymentStatus.PENDING,
      version: 1,
    } as any);

    repo.updateStatus.mockResolvedValue(false);

    await processor.process("p-1");

    expect(repo.addAttempt).not.toHaveBeenCalled();
  });
});
