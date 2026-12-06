import { NextRequest, NextResponse } from "next/server";
import { fetchDevtoolsRoutes } from "@/lib/devtools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const targetId = request.nextUrl.searchParams.get("target") || undefined;
    const result = await fetchDevtoolsRoutes(targetId);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to fetch OpenAPI routes";
    return NextResponse.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
