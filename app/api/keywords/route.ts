import { NextResponse } from "next/server";
import { z } from "zod";
import { hasPinSession } from "@/lib/auth";
import { createSupabaseReadClient, createSupabaseServerClient } from "@/lib/supabase-server";

const createSchema = z.object({
  keyword: z.string().trim().min(1).max(50),
});

const deleteSchema = z.object({
  id: z.string().uuid(),
});

export async function GET() {
  const supabase = createSupabaseReadClient();
  if (!supabase) {
    return NextResponse.json({ keywords: [] });
  }

  const { data, error } = await supabase
    .from("tracked_keywords")
    .select("id,keyword,created_at")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Failed to load keywords." }, { status: 500 });
  }

  return NextResponse.json({ keywords: data ?? [] });
}

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to add keywords." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Keyword must be between 1 and 50 characters." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("tracked_keywords")
      .insert({ keyword: parsed.data.keyword })
      .select("id,keyword,created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "Keyword already exists." }, { status: 409 });
      }
      return NextResponse.json({ error: "Failed to add keyword." }, { status: 500 });
    }

    return NextResponse.json({ keyword: data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add keyword.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to remove keywords." },
      { status: 401 }
    );
  }

  const url = new URL(request.url);
  const queryId = url.searchParams.get("id");
  let candidateId: unknown = queryId;

  if (!candidateId) {
    try {
      const body = (await request.json()) as { id?: unknown };
      candidateId = body?.id;
    } catch {
      return NextResponse.json({ error: "Valid keyword id is required." }, { status: 400 });
    }
  }

  const parsed = deleteSchema.safeParse({ id: candidateId });
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid keyword id is required." }, { status: 400 });
  }

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("tracked_keywords")
      .delete()
      .eq("id", parsed.data.id);

    if (error) {
      return NextResponse.json({ error: "Failed to delete keyword." }, { status: 500 });
    }

    return NextResponse.json({ deleted: true, id: parsed.data.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete keyword.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
