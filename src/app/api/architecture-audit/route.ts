import { NextRequest, NextResponse } from "next/server";
import { fetchDevtoolsSnapshot } from "@/lib/devtools";
import { analyzeArchitecture } from "@/lib/architecture-audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const targetId = request.nextUrl.searchParams.get("target") || undefined;
    const snapshot = await fetchDevtoolsSnapshot(targetId);
    const findings = analyzeArchitecture(snapshot.graph);
    return NextResponse.json({
      target: snapshot.target,
      summary: {
        total: findings.length,
        critical: findings.filter((item) => item.severity === "critical").length,
        warning: findings.filter((item) => item.severity === "warning").length,
        info: findings.filter((item) => item.severity === "info").length
      },
      findings,
      nodeCount: snapshot.graph.nodes.length,
      edgeCount: snapshot.graph.edges.length,
      fetchedAt: new Date().toISOString()
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to analyze architecture";
    return NextResponse.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
