import crypto from "node:crypto";
import { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "uol_admin_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function getConfiguredPassword(): string {
  return (process.env.ADMIN_PASSWORD || "").trim();
}

function getSigningSecret(password: string): string {
  const extra = process.env.ADMIN_SESSION_SECRET || "uol-opd-portal-session-v1";
  return crypto
    .createHash("sha256")
    .update(`${password}:${extra}`)
    .digest("hex");
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

/** Verify a submitted admin password against ADMIN_PASSWORD from .env.local. */
export function verifyAdminPassword(candidate: string): boolean {
  const configured = getConfiguredPassword();
  if (!configured || !candidate) return false;
  const a = crypto.createHash("sha256").update(candidate).digest();
  const b = crypto.createHash("sha256").update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

/** Check whether ADMIN_PASSWORD is configured in environment. */
export function isAdminPasswordConfigured(): boolean {
  return getConfiguredPassword().length > 0;
}

/** Create a signed session token valid for 12 hours. */
export function createAdminSessionToken(): string {
  const configured = getConfiguredPassword();
  const secret = getSigningSecret(configured);
  const exp = Date.now() + SESSION_TTL_MS;
  const payloadB64 = Buffer.from(JSON.stringify({ role: "admin", exp })).toString(
    "base64url"
  );
  const sig = signPayload(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

/** Validate a signed admin session cookie token. */
export function verifyAdminSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const configured = getConfiguredPassword();
  if (!configured) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, providedSig] = parts;

  const secret = getSigningSecret(configured);
  const expectedSig = signPayload(payloadB64, secret);

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf-8")
    ) as { role?: string; exp?: number };
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

/** Check whether the incoming request carries a valid admin session cookie. */
export function isRequestAdmin(req: NextRequest): boolean {
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}
