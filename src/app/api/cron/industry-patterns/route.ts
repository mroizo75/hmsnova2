import { NextRequest, NextResponse } from "next/server";
import { validateCronRequest } from "@/lib/cron-auth";
import { collectAndStoreIndustryPatterns } from "@/features/intelligence/lib/pattern-snapshot";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function runPatternSnapshot() {
  try {
    const result = await collectAndStoreIndustryPatterns();
    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Mønsterjobben feilet";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const unauthorized = validateCronRequest(request);
  if (unauthorized) return unauthorized;
  return runPatternSnapshot();
}

export async function POST(request: NextRequest) {
  const unauthorized = validateCronRequest(request);
  if (unauthorized) return unauthorized;
  return runPatternSnapshot();
}
