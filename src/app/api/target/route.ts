import { NextRequest, NextResponse } from "next/server";
import { getDevtoolsTargets } from "@/lib/devtools";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { id?: string };
    const target = getDevtoolsTargets().find((item) => item.id === body.id);
    if (!target) return NextResponse.json({ error: "Unknown Devtools target" }, { status: 400 });
    const response = NextResponse.json({ selectedTargetId: target.id });
    response.cookies.set("devtools-target", target.id, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid target selection" }, { status: 400 });
  }
}
