import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDevtoolsTargets } from "@/lib/devtools";
import { readLogs } from "@/lib/app-logs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const selected = (await cookies()).get("devtools-target")?.value;
    const targets = getDevtoolsTargets();
    const target = targets.find(item => item.id === (selected || targets[0]?.id));
    if (!target) return NextResponse.json({ error: "No target configured" }, { status: 404 });
    const limit = Number(request.nextUrl.searchParams.get("limit") || 300);
    const logs = await readLogs(target.id, Number.isFinite(limit) ? limit : 300);
    const severity = request.nextUrl.searchParams.get("severity");
    const search = (request.nextUrl.searchParams.get("q") || "").toLowerCase().slice(0, 200);
    const filtered = logs.filter(log =>
      (!severity || severity === "ALL" || log.severity === severity) &&
      (!search || log.message.toLowerCase().includes(search) || log.context?.toLowerCase().includes(search) || log.stack?.toLowerCase().includes(search))
    );
    return NextResponse.json({ target, logs: filtered }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load logs";
    return NextResponse.json({ error: message }, { status: message.includes("not configured") ? 503 : 500 });
  }
}
