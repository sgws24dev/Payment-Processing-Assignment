import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { config } from "./config";
import { swaggerSpec } from "./config/swagger";
import { PaymentRepository } from "./repositories/payment.repository";
import { PaymentService } from "./services/payment.service";
import { WebhookService } from "./services/webhook.service";
import { PaymentController } from "./controllers/payment.controller";
import { createPaymentRoutes } from "./routes/payment.routes";
import { createWebhookRoutes } from "./routes/webhook.routes";
import { logger } from "./logger";
import "./workers/payment.worker";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customSiteTitle: "Payment Processing System API",
}));

app.get("/api-docs.json", (_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.json(swaggerSpec);
});

const repo = new PaymentRepository();
const paymentService = new PaymentService(repo);
const webhookService = new WebhookService(repo);
const controller = new PaymentController(paymentService, webhookService);

app.use("/api/payments", createPaymentRoutes(controller));
app.use("/api/webhooks", createWebhookRoutes(controller));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.listen(config.port, () => {
  logger.info(`Payment API running on port ${config.port}`);
  logger.info(`Swagger docs available at http://localhost:${config.port}/api-docs`);
});

export { app };
