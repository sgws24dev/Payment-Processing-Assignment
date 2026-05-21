import { WebhookService } from "../src/services/webhook.service";
import { PaymentRepository } from "../src/repositories/payment.repository";
import { PaymentStatus } from "../src/types/payment";

jest.mock("../src/repositories/payment.repository");

describe("WebhookService", () => {
  let service: WebhookService;
  let repo: jest.Mocked<PaymentRepository>;

  beforeEach(() => {
    repo = new PaymentRepository() as jest.Mocked<PaymentRepository>;
    service = new WebhookService(repo);
  });

  it("should reject webhook for unknown payment", async () => {
    repo.findById.mockResolvedValue(null);

    const result = await service.handleWebhook({
      paymentId: "unknown",
      status: PaymentStatus.SUCCESS,
      timestamp: new Date().toISOString(),
    });

    expect(result.accepted).toBe(false);
    expect(result.message).toBe("Payment not found");
  });

  it("should ignore duplicate SUCCESS webhook", async () => {
    repo.findById.mockResolvedValue({
      id: "p-1",
      status: PaymentStatus.SUCCESS,
      version: 2,
    } as any);

    const result = await service.handleWebhook({
      paymentId: "p-1",
      status: PaymentStatus.SUCCESS,
      timestamp: new Date().toISOString(),
    });

    expect(result.accepted).toBe(true);
    expect(result.message).toContain("already succeeded");
  });

  it("should reject FAILED -> SUCCESS transition", async () => {
    repo.findById.mockResolvedValue({
      id: "p-1",
      status: PaymentStatus.FAILED,
      version: 3,
    } as any);

    const result = await service.handleWebhook({
      paymentId: "p-1",
      status: PaymentStatus.SUCCESS,
      timestamp: new Date().toISOString(),
    });

    expect(result.accepted).toBe(false);
    expect(result.message).toBe("Cannot transition from FAILED to SUCCESS");
  });

  it("should apply valid webhook update", async () => {
    repo.findById.mockResolvedValue({
      id: "p-1",
      status: PaymentStatus.PROCESSING,
      version: 1,
    } as any);

    repo.updateStatus.mockResolvedValue(true);

    const result = await service.handleWebhook({
      paymentId: "p-1",
      status: PaymentStatus.SUCCESS,
      transactionId: "txn-1",
      timestamp: new Date().toISOString(),
    });

    expect(repo.updateStatus).toHaveBeenCalledWith(
      "p-1",
      PaymentStatus.SUCCESS,
      1,
      "txn-1"
    );
    expect(result.accepted).toBe(true);
  });
});
