import { Router } from "express";
import { PaymentController } from "../controllers/payment.controller";
import { idempotencyMiddleware } from "../middleware/idempotency.middleware";

export function createPaymentRoutes(controller: PaymentController): Router {
  const router = Router();

  router.post("/", idempotencyMiddleware, controller.create.bind(controller));
  router.get("/:id", controller.get.bind(controller));
  router.post("/:id/retry", controller.retry.bind(controller));

  return router;
}
