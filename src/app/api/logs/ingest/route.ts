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
    const logs: AppLog[] = body.logs.map((entry: unknown) => {
      if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
        throw new Error("Invalid log entry");
      }

      const candidate = entry as Record<string, unknown>;
      const { timestamp, severity, message, context, stack } = candidate;

      if (typeof timestamp !== "string" || !Number.isFinite(Date.parse(timestamp)) ||
          typeof severity !== "string" || !allowed.has(severity) ||
          typeof message !== "string" || message.length > 8000 ||
          (context !== undefined && (typeof context !== "string" || context.length > 200)) ||
          (stack !== undefined && (typeof stack !== "string" || stack.length > 12000))) {
        throw new Error("Invalid log entry");
      }

      return {
        id: crypto.randomUUID(),
        targetId: body.targetId as string,
        timestamp,
        severity: severity as AppLog["severity"],
        message,
        context: context as string | undefined,
        stack: stack as string | undefined,
      };
    });
    await storeLogs(body.targetId, logs);
    return NextResponse.json({ accepted: logs.length }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to store logs";
    return NextResponse.json({ error: message }, { status: message.includes("storage is not configured") ? 503 : 400 });
  }
}
