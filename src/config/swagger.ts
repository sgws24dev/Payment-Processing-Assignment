import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Payment Processing System API",
      version: "1.0.0",
      description: "A production-grade payment processing system with idempotency, retry logic, concurrency control, and webhook handling.",
    },
    servers: [
      {
        url: "http://localhost:5000",
        description: "Local development",
      },
    ],
    components: {
      schemas: {
        CreatePaymentRequest: {
          type: "object",
          required: ["amount", "currency", "customerId"],
          properties: {
            amount: {
              type: "number",
              description: "Payment amount",
              minimum: 0.01,
            },
            currency: {
              type: "string",
              description: "Three-letter currency code",
              minLength: 3,
              maxLength: 3,
            },
            customerId: {
              type: "string",
              description: "Unique identifier for the customer",
            },
          },
        },
        PaymentResponse: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            idempotencyKey: { type: "string" },
            amount: { type: "number" },
            currency: { type: "string" },
            customerId: { type: "string" },
            status: {
              type: "string",
              enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED"],
            },
            retryCount: { type: "integer" },
            externalTransactionId: {
              type: "string",
              nullable: true,
            },
            version: { type: "integer" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        WebhookPayload: {
          type: "object",
          required: ["paymentId", "status", "timestamp"],
          properties: {
            paymentId: {
              type: "string",
              format: "uuid",
              description: "ID of the payment to update",
            },
            status: {
              type: "string",
              enum: ["SUCCESS", "FAILED"],
              description: "New status from the gateway",
            },
            transactionId: {
              type: "string",
              description: "External transaction ID from the gateway",
            },
            timestamp: {
              type: "string",
              format: "date-time",
              description: "ISO timestamp of the webhook event",
            },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            error: { type: "string" },
            details: { type: "object" },
          },
        },
        HealthResponse: {
          type: "object",
          properties: {
            status: { type: "string" },
            timestamp: { type: "string", format: "date-time" },
          },
        },
      },
    },
    paths: {
      "/api/payments": {
        post: {
          tags: ["Payments"],
          summary: "Create a new payment",
          description: "Creates a payment in PENDING state and enqueues it for async processing. Idempotent — same key returns the existing payment.",
          parameters: [
            {
              in: "header",
              name: "Idempotency-Key",
              required: true,
              schema: { type: "string", format: "uuid" },
              description: "Unique key to ensure idempotent payment creation",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/CreatePaymentRequest",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Payment created successfully",
            },
            400: {
              description: "Validation error or missing Idempotency-Key",
            },
          },
        },
      },
      "/api/payments/{id}": {
        get: {
          tags: ["Payments"],
          summary: "Get payment by ID",
          parameters: [
            {
              in: "path",
              name: "id",
              required: true,
              schema: { type: "string", format: "uuid" },
              description: "Payment ID",
            },
          ],
          responses: {
            200: {
              description: "Payment details",
            },
            404: {
              description: "Payment not found",
            },
          },
        },
      },
      "/api/payments/{id}/retry": {
        post: {
          tags: ["Payments"],
          summary: "Retry a failed payment",
          description: "Re-enqueues a FAILED or PENDING payment for processing. Will not retry a SUCCESS payment.",
          parameters: [
            {
              in: "path",
              name: "id",
              required: true,
              schema: { type: "string", format: "uuid" },
              description: "Payment ID to retry",
            },
          ],
          responses: {
            200: {
              description: "Retry enqueued",
            },
            404: {
              description: "Payment not found",
            },
          },
        },
      },
      "/api/webhooks/payment": {
        post: {
          tags: ["Webhooks"],
          summary: "Receive payment status update from external gateway",
          description: "Handles asynchronous webhook callbacks. Validates state transitions and ignores duplicates.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/WebhookPayload",
                },
              },
            },
          },
          responses: {
            200: {
              description: "Webhook accepted (or ignored as duplicate)",
            },
            400: {
              description: "Invalid webhook payload",
            },
            404: {
              description: "Payment not found",
            },
            409: {
              description: "Conflict — invalid state transition",
            },
          },
        },
      },
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Health check endpoint",
          responses: {
            200: {
              description: "Server is healthy",
            },
          },
        },
      },
    },
  },
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);
