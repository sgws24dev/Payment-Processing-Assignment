import { Request, Response } from "express";
import { PaymentService } from "../services/payment.service";
import { WebhookService } from "../services/webhook.service";
import { PaymentStatus } from "../types/payment";
import { createPaymentSchema, webhookSchema } from "../validators/payment.validator";

export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly webhookService: WebhookService
  ) {}

  async create(req: Request, res: Response): Promise<void> {
    const parsed = createPaymentSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.format() });
      return;
    }

    const result = await this.paymentService.createPayment({
      ...parsed.data,
      idempotencyKey: (req as any).idempotencyKey,
    });

    res.status(201).json(result);
  }

  async get(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const payment = await this.paymentService.getPayment(id);

    if (!payment) {
      res.status(404).json({ error: "Payment not found" });
      return;
    }

    res.json(payment);
  }

  async retry(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const payment = await this.paymentService.retryPayment(id);

    if (!payment) {
      res.status(404).json({ error: "Payment not found" });
      return;
    }

    res.json(payment);
  }

  async handleWebhook(req: Request, res: Response): Promise<void> {
    const parsed = webhookSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "Invalid webhook payload", details: parsed.error.format() });
      return;
    }

    const result = await this.webhookService.handleWebhook({
      paymentId: parsed.data.paymentId,
      status: parsed.data.status as PaymentStatus,
      transactionId: parsed.data.transactionId,
      timestamp: parsed.data.timestamp,
    });

    if (result.accepted) {
      res.sendStatus(200);
    } else {
      res.status(409).json(result);
    }
  }
}
