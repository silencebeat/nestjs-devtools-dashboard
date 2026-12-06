import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { Request, Response, NextFunction } from "express";

type Bucket = {
  method: string;
  route: string;
  requestCount: number;
  errorCount: number;
  durationTotalMs: number;
  latencySamples: number[];
};

@Injectable()
export class NestLensMetricsMiddleware implements NestMiddleware {
  private readonly buckets = new Map<string, Bucket>();
  private readonly endpoint = process.env.NESTLENS_METRICS_URL;
  private readonly token = process.env.NESTLENS_METRICS_TOKEN;
  private readonly targetId = process.env.NESTLENS_TARGET_ID || "default";
  private readonly timer: ReturnType<typeof setInterval>;

  constructor() {
    this.timer = setInterval(() => void this.flush(), 10_000);
    this.timer.unref?.();
  }

  use(request: Request, response: Response, next: NextFunction) {
    const startedAt = process.hrtime.bigint();
    response.once("finish", () => {
      const routePath = request.route?.path;
      const route = typeof routePath === "string"
        ? `${request.baseUrl || ""}${routePath}`
        : request.path.split("/").map(segment =>
            /^[0-9]+$/.test(segment) || /^[0-9a-f-]{8,}$/i.test(segment) ? ":id" : segment
          ).join("/");
      const method = request.method.toUpperCase();
      const key = `${method} ${route}`;
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const bucket = this.buckets.get(key) ?? {
        method, route, requestCount: 0, errorCount: 0, durationTotalMs: 0, latencySamples: []
      };
      bucket.requestCount += 1;
      if (response.statusCode >= 500) bucket.errorCount += 1;
      bucket.durationTotalMs += durationMs;
      if (bucket.latencySamples.length < 200) bucket.latencySamples.push(Math.round(durationMs * 100) / 100);
      this.buckets.set(key, bucket);
    });
    next();
  }

  private async flush() {
    if (!this.endpoint || !this.token || this.buckets.size === 0) return;
    const batch = [...this.buckets.values()];
    this.buckets.clear();
    try {
      const response = await fetch(this.endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ targetId: this.targetId, capturedAt: new Date().toISOString(), metrics: batch }),
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) throw new Error(`NestLens ingestion returned HTTP ${response.status}`);
    } catch (error) {
      // Keep the app request path non-blocking; failed telemetry is dropped rather than retried indefinitely.
      console.warn("[NestLens] Metrics batch was not delivered", error);
    }
  }
}
