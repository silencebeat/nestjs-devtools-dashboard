import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDevtoolsTargets } from "@/lib/devtools";
import { storeMetricsBatch, type MetricsBatch } from "@/lib/api-metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const expected = process.env.NESTLENS_METRICS_TOKEN;
  const authorization = request.headers.get("authorization") ?? "";
  const supplied = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 256_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  try {
    const body = await request.json() as Partial<MetricsBatch>;
    if (typeof body.targetId !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(body.targetId) ||
        typeof body.capturedAt !== "string" || !Number.isFinite(Date.parse(body.capturedAt)) ||
        !Array.isArray(body.metrics) || body.metrics.length > 100) {
      return NextResponse.json({ error: "Invalid metrics payload" }, { status: 400 });
    }
    if (!getDevtoolsTargets().some((target) => target.id === body.targetId)) {
      return NextResponse.json({ error: "Unknown targetId" }, { status: 404 });
    }
    const metrics = body.metrics.map((item) => {
      if (!item || typeof item.method !== "string" || !/^[A-Z]{3,10}$/.test(item.method) ||
          typeof item.route !== "string" || !item.route.startsWith("/") || item.route.length > 200 ||
          !Number.isInteger(item.requestCount) || item.requestCount < 0 ||
          !Number.isInteger(item.errorCount) || item.errorCount < 0 || item.errorCount > item.requestCount ||
          !Number.isFinite(item.durationTotalMs) || item.durationTotalMs < 0 ||
          !Array.isArray(item.latencySamples) || item.latencySamples.length > 200 ||
          item.latencySamples.some((sample) => !Number.isFinite(sample) || sample < 0 || sample > 300_000)) {
        throw new Error("Invalid endpoint metric");
      }
      return { ...item, latencySamples: item.latencySamples };
    });
    await storeMetricsBatch({ targetId: body.targetId, capturedAt: body.capturedAt, metrics });
    return NextResponse.json({ accepted: metrics.length }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to store metrics";
    const status = message.includes("not configured") ? 503 : 400;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}

