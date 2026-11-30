import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";

export const ACCESS_PATH = "/pangea-agents";
export const CHALLENGE_COOKIE = "pangea_demo_challenge";
export const SESSION_COOKIE = "pangea_demo_session";
export const CHALLENGE_SECONDS = 5 * 60;
export const SESSION_SECONDS = 8 * 60 * 60;

type Purpose = "challenge" | "session";
type Token = {
  purpose: Purpose;
  issued: number;
  expires: number;
  nonce: string;
};
export type DemoConfig = { identifier: string; code: string; secret: string };

export function demoConfig(): DemoConfig {
  const identifier = process.env.DEMO_ACCESS_ID;
  const code = process.env.DEMO_ACCESS_CODE;
  const secret = process.env.DEMO_SESSION_SECRET;
  if (!identifier || !code || !secret || secret.length < 32) {
    throw new Error("Demo access is not configured.");
  }
  return { identifier, code, secret };
}

// Hashing to a fixed length avoids revealing credential length in comparisons.
export function matchesCredential(input: string, expected: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(input), hash(expected));
}

function signature(payload: string, config: DemoConfig): string {
  // Rotating either access credential also invalidates previously issued tokens.
  return createHmac("sha256", config.secret)
    .update(JSON.stringify([config.identifier, config.code, payload]))
    .digest("base64url");
}

export function issueToken(purpose: Purpose, config: DemoConfig): string {
  const issued = Math.floor(Date.now() / 1000);
  const token: Token = {
    purpose,
    issued,
    expires:
      issued + (purpose === "challenge" ? CHALLENGE_SECONDS : SESSION_SECONDS),
    nonce: randomBytes(18).toString("base64url"),
  };
  const payload = Buffer.from(JSON.stringify(token)).toString("base64url");
  return `${payload}.${signature(payload, config)}`;
}

export function validToken(
  value: string | undefined,
  purpose: Purpose,
  config: DemoConfig,
): boolean {
  if (!value || value.length > 1024) return false;
  const parts = value.split(".");
  if (parts.length !== 2 || !parts.every((part) => /^[\w-]+$/.test(part)))
    return false;
  const [payload, suppliedSignature] = parts;
  if (!matchesCredential(suppliedSignature, signature(payload, config)))
    return false;
  try {
    const token = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Token;
    const now = Math.floor(Date.now() / 1000);
    const ttl = purpose === "challenge" ? CHALLENGE_SECONDS : SESSION_SECONDS;
    return (
      token.purpose === purpose &&
      Number.isInteger(token.issued) &&
      Number.isInteger(token.expires) &&
      token.issued <= now &&
      token.expires > now &&
      token.expires - token.issued === ttl &&
      typeof token.nonce === "string" &&
      token.nonce.length === 24
    );
  } catch {
    return false;
  }
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: ACCESS_PATH,
    maxAge,
  };
}

export async function hasDemoSession(): Promise<boolean> {
  const cookieStore = await cookies();
  try {
    return validToken(
      cookieStore.get(SESSION_COOKIE)?.value,
      "session",
      demoConfig(),
    );
  } catch {
    return false;
  }
}
