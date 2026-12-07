import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();

  const username = process.env.DASHBOARD_USERNAME;
  const password = process.env.DASHBOARD_PASSWORD;
  if (!username || !password) {
    return new NextResponse("Dashboard access is not configured. Set DASHBOARD_USERNAME and DASHBOARD_PASSWORD.", { status: 503 });
  }

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Basic ")) {
    return new NextResponse("Authentication required", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="NestLens Dashboard"' }
    });
  }

  let credentials = "";
  try { credentials = atob(authorization.slice(6)); } catch { /* invalid base64 */ }
  const separator = credentials.indexOf(":");
  const suppliedUser = separator >= 0 ? credentials.slice(0, separator) : "";
  const suppliedPassword = separator >= 0 ? credentials.slice(separator + 1) : "";
  if (suppliedUser !== username || suppliedPassword !== password) {
    return new NextResponse("Invalid credentials", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="NestLens Dashboard"' }
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/metrics/ingest|api/logs/ingest).*)"]
};
