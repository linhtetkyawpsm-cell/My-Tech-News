import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "tech_news_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function equal(left: string, right: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

function sign(expires: string, pin: string, secret: string) {
  return createHmac("sha256", secret)
    .update(JSON.stringify([COOKIE_NAME, expires, pin]))
    .digest("base64url");
}

export async function hasPinSession() {
  const pin = process.env.APP_ACCESS_PIN;
  if (!pin) return process.env.NODE_ENV === "development";

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!secret || !token) return false;

  const [expires, signature] = token.split(".");
  if (!/^\d+\.[\w-]+$/.test(token) || Number(expires) <= Date.now()) return false;

  return equal(signature, sign(expires, pin, secret));
}

export async function createPinSession(candidate: string) {
  const pin = process.env.APP_ACCESS_PIN;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!pin || !secret || !equal(candidate, pin)) return false;

  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  (await cookies()).set(COOKIE_NAME, `${expires}.${sign(expires, pin, secret)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });

  return true;
}

export async function clearPinSession() {
  (await cookies()).delete(COOKIE_NAME);
}
