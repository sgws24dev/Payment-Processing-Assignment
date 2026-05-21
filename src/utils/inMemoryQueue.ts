import crypto from "crypto";
import { logger } from "../logger";

export interface JobData {
  paymentId: string;
}

type JobHandler = (data: JobData, attempt: number) => Promise<void>;
type JobEventCallback = (data: JobData, attempt?: number, error?: Error) => void;

interface QueuedJob {
  id: string;
  data: JobData;
  attemptsMade: number;
  maxAttempts: number;
  backoffDelay: number;
}

export function createPaymentQueue(
  handler: JobHandler,
  options?: {
    maxAttempts?: number;
    backoffDelay?: number;
    pollIntervalMs?: number;
  }
) {
  const maxAttempts = options?.maxAttempts ?? 3;
  const backoffDelay = options?.backoffDelay ?? 2000;

  const queue: QueuedJob[] = [];
  let processing = false;
  let interval: NodeJS.Timeout | null = null;
  const onCompleteCallbacks: JobEventCallback[] = [];
  const onFailedCallbacks: JobEventCallback[] = [];

  return {
    add(paymentId: string) {
      const job: QueuedJob = {
        id: crypto.randomUUID(),
        data: { paymentId },
        attemptsMade: 0,
        maxAttempts,
        backoffDelay,
      };
      queue.push(job);
      logger.debug({ paymentId }, "Job enqueued");
    },

    start() {
      if (interval) return;

      interval = setInterval(async () => {
        if (processing || queue.length === 0) return;
        processing = true;

        const job = queue.shift()!;
        job.attemptsMade++;

        try {
          await handler(job.data, job.attemptsMade);
          onCompleteCallbacks.forEach((cb) => cb(job.data, job.attemptsMade));
        } catch (error: any) {
          if (job.attemptsMade < maxAttempts) {
            const delay = backoffDelay * Math.pow(2, job.attemptsMade - 1);
            logger.warn(
              { paymentId: job.data.paymentId, attempt: job.attemptsMade, nextDelay: delay },
              "Job failed, scheduling retry"
            );
            setTimeout(() => {
              queue.unshift(job);
            }, delay);
          } else {
            onFailedCallbacks.forEach((cb) =>
              cb(job.data, job.attemptsMade, error)
            );
            logger.error(
              { paymentId: job.data.paymentId, attempts: job.attemptsMade, error: error.message },
              "Job exhausted all retries"
            );
          }
        } finally {
          processing = false;
        }
      }, options?.pollIntervalMs ?? 50);
    },

    onCompleted(cb: JobEventCallback) {
      onCompleteCallbacks.push(cb);
    },

    onFailed(cb: JobEventCallback) {
      onFailedCallbacks.push(cb);
    },

    stop() {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    },

    pendingCount() {
      return queue.length;
    },
  };
}
