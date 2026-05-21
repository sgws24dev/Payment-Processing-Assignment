import { Router } from "express";
import { PaymentController } from "../controllers/payment.controller";

export function createWebhookRoutes(controller: PaymentController): Router {
  const router = Router();

  router.post("/payment", controller.handleWebhook.bind(controller));

  return router;
}
