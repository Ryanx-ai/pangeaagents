import { NextRequest, NextResponse } from "next/server";
import {
  CHALLENGE_COOKIE,
  CHALLENGE_SECONDS,
  SESSION_COOKIE,
  SESSION_SECONDS,
  cookieOptions,
  demoConfig,
  hasDemoSession,
  issueToken,
  matchesCredential,
  validToken,
} from "../../../lib/demo-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 1024;

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      Pragma: "no-cache",
      Vary: "Cookie",
    },
  });
}

function acceptsMutation(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (
    !origin ||
    contentType !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return false;
  try {
    const parsedOrigin = new URL(origin);
    // Next may normalize the internal URL hostname (e.g. 127.0.0.1 to localhost).
    // The Host header is the browser-visible authority, including its port.
    return (
      parsedOrigin.origin === origin &&
      parsedOrigin.host === request.headers.get("host") &&
      (parsedOrigin.protocol === "https:" ||
        (process.env.NODE_ENV !== "production" &&
          parsedOrigin.protocol === "http:"))
    );
  } catch {
    return false;
  }
}

async function readBody(
  request: NextRequest,
): Promise<Record<string, unknown> | null> {
  const claimedSize = request.headers.get("content-length");
  if (claimedSize && Number(claimedSize) > MAX_BODY_BYTES) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function GET() {
  return json({ authenticated: await hasDemoSession() });
}

export async function POST(request: NextRequest) {
  if (!acceptsMutation(request))
    return json({ error: "Request not allowed." }, 403);
  const body = await readBody(request);
  if (!body) return json({ error: "Invalid request." }, 400);
  let config;
  try {
    config = demoConfig();
  } catch {
    return json({ error: "Demo access is temporarily unavailable." }, 503);
  }

  if (body.action === "identify") {
    const accepted =
      typeof body.identifier === "string" &&
      body.identifier.length <= 128 &&
      matchesCredential(body.identifier, config.identifier);
    const response = accepted
      ? json({ step: "verify" })
      : json({ error: "Check your test ID and try again." }, 401);
    response.cookies.set(
      CHALLENGE_COOKIE,
      accepted ? issueToken("challenge", config) : "",
      cookieOptions(accepted ? CHALLENGE_SECONDS : 0),
    );
    return response;
  }
  if (body.action === "verify") {
    const accepted =
      validToken(
        request.cookies.get(CHALLENGE_COOKIE)?.value,
        "challenge",
        config,
      ) &&
      typeof body.code === "string" &&
      body.code.length <= 128 &&
      matchesCredential(body.code, config.code);
    if (!accepted)
      return json(
        { error: "Check your code, or start again with your test ID." },
        401,
      );
    const response = json({ authenticated: true });
    response.cookies.set(
      SESSION_COOKIE,
      issueToken("session", config),
      cookieOptions(SESSION_SECONDS),
    );
    response.cookies.set(CHALLENGE_COOKIE, "", cookieOptions(0));
    return response;
  }
  return json({ error: "Invalid request." }, 400);
}

export async function DELETE(request: NextRequest) {
  if (!acceptsMutation(request))
    return json({ error: "Request not allowed." }, 403);
  const response = json({ authenticated: false });
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  response.cookies.set(CHALLENGE_COOKIE, "", cookieOptions(0));
  return response;
}
