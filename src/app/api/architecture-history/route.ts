import { NextRequest, NextResponse } from "next/server";
import { fetchDevtoolsSnapshot } from "@/lib/devtools";
import { compareArchitectureSnapshots, listArchitectureSnapshots, saveArchitectureSnapshot } from "@/lib/architecture-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const targetId = request.nextUrl.searchParams.get("target") || undefined;
    const current = await fetchDevtoolsSnapshot(targetId);
    const snapshots = await listArchitectureSnapshots(current.target.id);
    return NextResponse.json({ target: current.target, snapshots }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load architecture history";
    return NextResponse.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  try {
    const targetId = request.nextUrl.searchParams.get("target") || undefined;
    const current = await fetchDevtoolsSnapshot(targetId);
    const saved = await saveArchitectureSnapshot(current.target, current.graph);
    const history = await listArchitectureSnapshots(current.target.id);
    const previous = history.find(item => item.id !== saved.id) ?? null;
    const comparison = previous ? compareArchitectureSnapshots(previous, saved) : null;
    return NextResponse.json({ snapshot: saved, comparison }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to capture architecture snapshot";
    const status = message.includes("not configured") ? 503 : 502;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
