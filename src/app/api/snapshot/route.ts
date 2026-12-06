import { NextRequest, NextResponse } from "next/server";
import { fetchDevtoolsSnapshot } from "@/lib/devtools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const targetId = request.nextUrl.searchParams.get("target") || undefined;
    const result = await fetchDevtoolsSnapshot(targetId);
    return NextResponse.json({
      target: result.target,
      graph: result.graph,
      fetchedAt: new Date().toISOString()
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to fetch Devtools snapshot";
    return NextResponse.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
