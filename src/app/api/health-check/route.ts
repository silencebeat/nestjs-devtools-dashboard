import { NextResponse } from "next/server";
import { checkApplicationHealth } from "@/lib/devtools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await checkApplicationHealth();
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
      status: result.status === "down" ? 503 : 200
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to run application health check";
    return NextResponse.json(
      { status: "down", checkedAt: new Date().toISOString(), latencyMs: null, statusCode: null, error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
