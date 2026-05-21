import { idempotencyMiddleware } from "../src/middleware/idempotency.middleware";
import { Request, Response, NextFunction } from "express";

describe("IdempotencyMiddleware", () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    next = jest.fn();
  });

  it("should reject requests without Idempotency-Key", () => {
    req = { headers: {} };

    idempotencyMiddleware(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "Idempotency-Key header is required",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("should set idempotencyKey on request and call next", () => {
    req = { headers: { "idempotency-key": "abc-123" } };

    idempotencyMiddleware(req as Request, res as Response, next);

    expect((req as any).idempotencyKey).toBe("abc-123");
    expect(next).toHaveBeenCalled();
  });
});
