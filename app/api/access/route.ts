import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function retired() {
  const response = NextResponse.json(
    { authenticated: false, error: "Public test access has closed. Open your private office to sign in." },
    { status: 410, headers: { "Cache-Control": "no-store, max-age=0", "Referrer-Policy": "no-referrer" } },
  );
  // Do not inspect credentials or old cookies; this endpoint can no longer
  // create a demo session. Expire the two old, app-scoped cookies only.
  for (const name of ["pangea_demo_challenge", "pangea_demo_session"]) {
    response.cookies.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/pangea-agents",
      maxAge: 0,
    });
  }
  return response;
}

export const GET = retired;
export const POST = retired;
export const DELETE = retired;
