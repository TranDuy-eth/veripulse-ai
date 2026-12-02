import { NextRequest, NextResponse } from "next/server";
import { runManifestPatchAudit } from "@/lib/orchestrator";
import type { Ecosystem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const ecoRaw = String(body?.ecosystem ?? "npm").trim();
    const ecosystem: Ecosystem = ecoRaw === "PyPI" ? "PyPI" : "npm";
    const manifestContent = String(body?.manifestContent ?? "").trim();

    if (!manifestContent) {
      return NextResponse.json(
        { error: "manifestContent is required" },
        { status: 400 }
      );
    }

    const result = await runManifestPatchAudit({ ecosystem, manifestContent });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Manifest patch scan failed",
      },
      { status: 400 }
    );
  }
}
