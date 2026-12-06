import { NextResponse } from "next/server";
import { getDevtoolsTargets } from "@/lib/devtools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ targets: getDevtoolsTargets() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid target configuration" }, { status: 500 });
  }
}
