import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDevtoolsTargets } from "@/lib/devtools";
import { aggregateMetrics, readMetricsBatches, storeMetricsBatch, type MetricsBatch } from "@/lib/api-metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const expected = process.env.NESTLENS_METRICS_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\\s+/i, "") ?? "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET() {
  try {
    const selected = (await cookies()).get("devtools-target")?.value;
    const targets = getDevtoolsTargets();
    const target = targets.find((item) => item.id === (selected || targets[0]?.id));
    if (!target) return NextResponse.json({ error: "No target configured" }, { status: 404 });
    const batches = await readMetricsBatches(target.id);
    return NextResponse.json({ target, summary: aggregateMetrics(batches) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load API metrics";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
