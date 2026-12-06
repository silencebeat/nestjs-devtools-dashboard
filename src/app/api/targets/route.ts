import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDevtoolsTargets } from "@/lib/devtools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const targets = getDevtoolsTargets();
    const selectedTargetId = (await cookies()).get("devtools-target")?.value ?? targets[0]?.id ?? "";
    return NextResponse.json({ targets, selectedTargetId });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid target configuration" }, { status: 500 });
  }
}
