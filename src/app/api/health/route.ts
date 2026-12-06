import { NextResponse } from "next/server";
import { fetchDevtoolsSnapshot } from "@/lib/devtools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const checkedAt = new Date().toISOString();
  const startedAt = performance.now();
  try {
    const snapshot = await fetchDevtoolsSnapshot();
    return NextResponse.json({ status: "healthy", target: snapshot.target, latencyMs: Math.round(performance.now() - startedAt), nodeCount: snapshot.graph.nodes.length, edgeCount: snapshot.graph.edges.length, checkedAt }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    return NextResponse.json({ status: "unavailable", error: cause instanceof Error ? cause.message : "Unable to reach Devtools target", latencyMs: Math.round(performance.now() - startedAt), checkedAt }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
