import { NextRequest, NextResponse } from "next/server";
import { runRepoAudit } from "@/lib/orchestrator";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const repo = String(body?.repo ?? "").trim();
    if (!repo) {
      return NextResponse.json(
        { error: "Repository slug (owner/repo) is required" },
        { status: 400 }
      );
    }

    const extraManifestJson =
      typeof body?.extraManifestJson === "string"
        ? body.extraManifestJson
        : undefined;
    const geminiApiKey =
      typeof body?.geminiApiKey === "string" ? body.geminiApiKey : undefined;

    const result = await runRepoAudit({
      repo,
      extraManifestJson,
      geminiApiKey,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Multi-agent audit failed",
      },
      { status: 400 }
    );
  }
}
