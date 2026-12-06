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
    const summary = {
      total: findings.length,
      critical: findings.filter((item) => item.severity === "critical").length,
      warning: findings.filter((item) => item.severity === "warning").length,
      info: findings.filter((item) => item.severity === "info").length
    };
    const score = Math.max(0, 100 - Math.min(summary.critical * 15, 45) - Math.min(summary.warning * 5, 30) - Math.min(summary.info, 5));
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      target: snapshot.target,
      metrics: {
        modules: snapshot.graph.nodes.filter((node) => node.kind.includes("module")).length,
        providers: snapshot.graph.nodes.filter((node) => node.kind.includes("provider") || node.kind.includes("injectable") || node.kind.includes("service")).length,
        controllers: snapshot.graph.nodes.filter((node) => node.kind.includes("controller")).length,
        nodes: snapshot.graph.nodes.length,
        relationships: snapshot.graph.edges.length
      },
      intelligence: { score, grade: score >= 90 ? "Excellent" : score >= 75 ? "Healthy" : score >= 55 ? "Needs attention" : score >= 35 ? "At risk" : "Critical" },
      audit: summary,
      findings,
      graph: {
        nodes: snapshot.graph.nodes.map(({ id, label, kind }) => ({ id, label, kind })),
        edges: snapshot.graph.edges.map(({ id, source, target }) => ({ id, source, target }))
      }
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to generate architecture report";
    return NextResponse.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
