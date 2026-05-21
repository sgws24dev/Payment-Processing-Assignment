import { Request, Response, NextFunction } from "express";

export function idempotencyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const key = req.headers["idempotency-key"] as string;

  if (!key) {
    res.status(400).json({ error: "Idempotency-Key header is required" });
    return;
  }

  (req as any).idempotencyKey = key;
  next();
}
