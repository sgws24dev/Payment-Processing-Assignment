import crypto from "crypto";
import { delay } from "../utils/delay";
import { GatewayResponse } from "../types/payment";

export class FakeGateway {
  async processPayment(): Promise<GatewayResponse> {
    const processingTime = Math.random() * 4000 + 500;
    await delay(processingTime);

    const random = Math.floor(Math.random() * 100);

    if (random < 60) {
      return {
        success: true,
        transactionId: crypto.randomUUID(),
      };
    }

    if (random < 85) {
      return {
        success: false,
        error: "Insufficient funds",
      };
    }

    throw new Error("Gateway timeout: upstream provider did not respond");
  }
}
