import { NextRequest, NextResponse } from "next/server";
import { runWeeklyFeatureCampaign } from "@/lib/campaign";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }
  try {
    const force = req.nextUrl.searchParams.get("force") === "1";
    const result = await runWeeklyFeatureCampaign(force);
    return NextResponse.json({ ok: true, ...result, time: new Date().toISOString() });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "unknown" }, { status: 500 });
  }
}
