import { PaymentService } from "../src/services/payment.service";
import { PaymentRepository } from "../src/repositories/payment.repository";
import { PaymentStatus } from "../src/types/payment";

jest.mock("../src/repositories/payment.repository");
jest.mock("../src/queues/payment.queue", () => ({
  paymentQueue: {
    add: jest.fn().mockResolvedValue(undefined),
  },
}));

describe("PaymentService", () => {
  let service: PaymentService;
  let repo: jest.Mocked<PaymentRepository>;

  beforeEach(() => {
    repo = new PaymentRepository() as jest.Mocked<PaymentRepository>;
    service = new PaymentService(repo);
  });

  describe("createPayment", () => {
    it("should create a payment and enqueue processing", async () => {
      const mockPayment = {
        id: "abc-123",
        idempotencyKey: "key-1",
        amount: 100,
        currency: "USD",
        customerId: "cus-1",
        status: PaymentStatus.PENDING,
        retryCount: 0,
        externalTransactionId: null,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        attempts: () => Promise.resolve([]),
      };

      repo.findByIdempotencyKey.mockResolvedValue(null);
      repo.create.mockResolvedValue(mockPayment);

      const result = await service.createPayment({
        amount: 100,
        currency: "USD",
        customerId: "cus-1",
        idempotencyKey: "key-1",
      });

      expect(repo.findByIdempotencyKey).toHaveBeenCalledWith("key-1");
      expect(repo.create).toHaveBeenCalledTimes(1);
      expect(result.id).toBe("abc-123");
      expect(result.status).toBe(PaymentStatus.PENDING);
    });

    it("should return existing payment on idempotency hit", async () => {
      const mockPayment = {
        id: "abc-123",
        idempotencyKey: "key-1",
        amount: 100,
        currency: "USD",
        customerId: "cus-1",
        status: PaymentStatus.PENDING,
        retryCount: 0,
        externalTransactionId: null,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        attempts: () => Promise.resolve([]),
      };

      repo.findByIdempotencyKey.mockResolvedValue(mockPayment);

      const result = await service.createPayment({
        amount: 200,
        currency: "USD",
        customerId: "cus-1",
        idempotencyKey: "key-1",
      });

      expect(repo.create).not.toHaveBeenCalled();
      expect(result.id).toBe("abc-123");
      expect(result.amount).toBe(100);
    });
  });

  describe("getPayment", () => {
    it("should return null for missing payment", async () => {
      repo.findById.mockResolvedValue(null);
      const result = await service.getPayment("nonexistent");
      expect(result).toBeNull();
    });

    it("should return payment if found", async () => {
      const mockPayment = {
        id: "abc-123",
        idempotencyKey: "key-1",
        amount: 100,
        currency: "USD",
        customerId: "cus-1",
        status: PaymentStatus.SUCCESS,
        retryCount: 1,
        externalTransactionId: "txn-1",
        version: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
        attempts: () => Promise.resolve([]),
      };

      repo.findById.mockResolvedValue(mockPayment);
      const result = await service.getPayment("abc-123");
      expect(result).not.toBeNull();
      expect(result!.status).toBe(PaymentStatus.SUCCESS);
    });
  });

  describe("retryPayment", () => {
    it("should not retry a succeeded payment", async () => {
      const mockPayment = {
        id: "abc-123",
        idempotencyKey: "key-1",
        amount: 100,
        currency: "USD",
        customerId: "cus-1",
        status: PaymentStatus.SUCCESS,
        retryCount: 1,
        externalTransactionId: "txn-1",
        version: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
        attempts: () => Promise.resolve([]),
      };

      repo.findById.mockResolvedValue(mockPayment);

      const { paymentQueue } = require("../src/queues/payment.queue");
      const result = await service.retryPayment("abc-123");

      expect(paymentQueue.add).not.toHaveBeenCalled();
      expect(result!.status).toBe(PaymentStatus.SUCCESS);
    });
  });
});
