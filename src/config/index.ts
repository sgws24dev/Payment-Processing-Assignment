import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "5000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  payment: {
    maxRetries: 3,
    backoffDelay: 2000,
    gatewayTimeout: 5000,
  },
};
