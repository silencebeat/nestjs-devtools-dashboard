import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDevtoolsTargets } from "@/lib/devtools";
import { storeLogs, type AppLog } from "@/lib/app-logs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const expected = process.env.NESTLENS_LOGS_TOKEN || process.env.NESTLENS_METRICS_TOKEN;
  const value = request.headers.get("authorization") || "";
  const supplied = value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() : "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 256_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  try {
    const body = await request.json() as { targetId?: unknown; logs?: unknown };
    if (typeof body.targetId !== "string" || !Array.isArray(body.logs) || body.logs.length > 100) {
      return NextResponse.json({ error: "Invalid logs payload" }, { status: 400 });
    }
    if (!getDevtoolsTargets().some(target => target.id === body.targetId)) {
      return NextResponse.json({ error: "Unknown targetId" }, { status: 404 });
    }
    const allowed = new Set(["DEBUG", "INFO", "WARNING", "ERROR", "FATAL"]);
    const logs: AppLog[] = body.logs.map((entry: any) => {
      if (!entry || typeof entry.timestamp !== "string" || !Number.isFinite(Date.parse(entry.timestamp)) ||
          !allowed.has(entry.severity) || typeof entry.message !== "string" || entry.message.length > 8000 ||
          (entry.context !== undefined && (typeof entry.context !== "string" || entry.context.length > 200)) ||
          (entry.stack !== undefined && (typeof entry.stack !== "string" || entry.stack.length > 12000))) {
        throw new Error("Invalid log entry");
      }
      return {
        id: crypto.randomUUID(), targetId: body.targetId as string,
        timestamp: entry.timestamp, severity: entry.severity, message: entry.message,
        context: entry.context, stack: entry.stack
      };
    });
    await storeLogs(body.targetId, logs);
    return NextResponse.json({ accepted: logs.length }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to store logs";
    return NextResponse.json({ error: message }, { status: message.includes("storage is not configured") ? 503 : 400 });
  }
}
