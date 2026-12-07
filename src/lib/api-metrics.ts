import "server-only";

export type EndpointMetric = {
  method: string;
  route: string;
  requestCount: number;
  errorCount: number;
  durationTotalMs: number;
  latencySamples: number[];
};

export type MetricsBatch = {
  targetId: string;
  capturedAt: string;
  metrics: EndpointMetric[];
};

function redisConfig() {
  const configuredUrl = process.env.UPSTASH_REDIS_REST_URL;
  const url = configuredUrl ? (configuredUrl.endsWith("/") ? configuredUrl.slice(0, -1) : configuredUrl) : undefined;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Metrics storage is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
  return { url, token };
}

async function redisCommand<T>(command: (string | number)[]) {
  const { url, token } = redisConfig();
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error(`Metrics storage returned HTTP ${response.status}`);
  const payload = await response.json() as { result?: T; error?: string };
  if (payload.error) throw new Error(payload.error);
  return payload.result as T;
}

function metricsKey(targetId: string) { return `nestlens:api-metrics:${targetId}`; }

export async function storeMetricsBatch(batch: MetricsBatch) {
  const key = metricsKey(batch.targetId);
  await redisCommand(["LPUSH", key, JSON.stringify(batch)]);
  await redisCommand(["LTRIM", key, 0, 999]);
}

export async function readMetricsBatches(targetId: string, limit = 500) {
  const rows = await redisCommand<string[]>(["LRANGE", metricsKey(targetId), 0, Math.max(0, Math.min(limit, 1000) - 1)]);
  return (rows ?? []).flatMap((row) => {
    try {
      const value = JSON.parse(row) as MetricsBatch;
      return value && value.targetId === targetId && Array.isArray(value.metrics) ? [value] : [];
    } catch { return []; }
  });
}

export function aggregateMetrics(batches: MetricsBatch[]) {
  const byEndpoint = new Map<string, { method: string; route: string; requests: number; errors: number; durationTotalMs: number; samples: number[] }>();
  for (const batch of batches) {
    for (const metric of batch.metrics) {
      const key = `${metric.method} ${metric.route}`;
      const current = byEndpoint.get(key) ?? { method: metric.method, route: metric.route, requests: 0, errors: 0, durationTotalMs: 0, samples: [] };
      current.requests += metric.requestCount;
      current.errors += metric.errorCount;
      current.durationTotalMs += metric.durationTotalMs;
      current.samples.push(...metric.latencySamples);
      byEndpoint.set(key, current);
    }
  }
  const percentile = (values: number[], p: number) => {
    if (!values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  };
  const endpoints = [...byEndpoint.values()].map((item) => ({
    method: item.method,
    route: item.route,
    requests: item.requests,
    errors: item.errors,
    errorRate: item.requests ? item.errors / item.requests * 100 : 0,
    avgMs: item.requests ? item.durationTotalMs / item.requests : 0,
    p50: percentile(item.samples, 0.5),
    p95: percentile(item.samples, 0.95),
    p99: percentile(item.samples, 0.99),
    samples: item.samples.length
  })).sort((a, b) => b.p95 - a.p95);
  const totalRequests = endpoints.reduce((sum, item) => sum + item.requests, 0);
  const totalErrors = endpoints.reduce((sum, item) => sum + item.errors, 0);
  const allSamples = endpoints.flatMap((item) => {
    const batchesForEndpoint = batches.flatMap(batch => batch.metrics.filter(metric => metric.method === item.method && metric.route === item.route).flatMap(metric => metric.latencySamples));
    return batchesForEndpoint;
  });
  const latest = batches[0]?.capturedAt ?? null;
  const oldest = batches[batches.length - 1]?.capturedAt ?? null;
  const elapsedSeconds = latest && oldest ? Math.max(1, (new Date(latest).getTime() - new Date(oldest).getTime()) / 1000) : 0;
  return {
    totalRequests,
    totalErrors,
    errorRate: totalRequests ? totalErrors / totalRequests * 100 : 0,
    avgMs: totalRequests ? endpoints.reduce((sum, item) => sum + item.avgMs * item.requests, 0) / totalRequests : 0,
    p50: percentile(allSamples, 0.5),
    p95: percentile(allSamples, 0.95),
    p99: percentile(allSamples, 0.99),
    requestsPerSecond: elapsedSeconds ? totalRequests / elapsedSeconds : 0,
    endpoints,
    batches: batches.length,
    latest,
    oldest
  };
}
