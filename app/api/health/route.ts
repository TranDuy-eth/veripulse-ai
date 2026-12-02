import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    service: "VeriPulse AI",
    status: "operational",
    agents: [
      "ReconAgent",
      "VulnScannerAgent",
      "PulseIntelAgent",
      "ArbiterSynthesizerAgent",
    ],
    upstreams: {
      osv: "https://api.osv.dev/v1/querybatch",
      github: "https://api.github.com (with raw.githubusercontent + npm fallback)",
      hackerNews: "https://hn.algolia.com/api/v1/search",
    },
    llmByokSupported: true,
    timestamp: new Date().toISOString(),
  });
}
