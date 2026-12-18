import { NextResponse } from "next/server";
import { z } from "zod";
import { clearPinSession, createPinSession, hasPinSession } from "@/lib/auth";

const loginSchema = z.object({
  pin: z.string().min(1).max(64),
});

export async function GET() {
  const unlocked = await hasPinSession();
  const pinConfigured = Boolean(process.env.APP_ACCESS_PIN);
  return NextResponse.json({ unlocked, pinConfigured });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "PIN is required." }, { status: 400 });
  }

  const ok = await createPinSession(parsed.data.pin);
  if (!ok) {
    return NextResponse.json({ error: "Invalid PIN." }, { status: 401 });
  }

  return NextResponse.json({ unlocked: true });
}

export async function DELETE() {
  await clearPinSession();
  return NextResponse.json({ unlocked: false });
}
