import { NextResponse } from "next/server";
import { getEverydayTechTips } from "@/lib/everyday-feed";

export async function GET() {
  const result = await getEverydayTechTips();
  return NextResponse.json(result);
}
