import { runPulseIntelAgent } from "./agents/pulseAgent";
import { runManifestPatchAudit, runRepoAudit } from "./orchestrator";
import type { Ecosystem, McpToolDefinition } from "./types";

export const MCP_PROTOCOL_VERSION = "2024-11-05";

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: "audit_github_repository",
    description:
      "Execute the 4-Agent VeriPulse DAG (ReconAgent, VulnScannerAgent, PulseIntelAgent, ArbiterSynthesizerAgent) on a GitHub repository (owner/repo) and return Production Readiness scores, live OSV CVEs, and unified diff patches.",
    inputSchema: {
      type: "object",
      properties: {
        repo: {
          type: "string",
          description: "GitHub repository slug in owner/repo format (e.g. expressjs/express).",
        },
      },
      required: ["repo"],
    },
  },
  {
    name: "scan_manifest_osv",
    description:
      "Batch-scan a package.json or requirements.txt manifest against Google OSV (api.osv.dev) and compute exact patched dependency versions + unified diff.",
    inputSchema: {
      type: "object",
      properties: {
        ecosystem: {
          type: "string",
          description: "Package ecosystem: npm or PyPI.",
        },
        manifestContent: {
          type: "string",
          description: "Raw contents of package.json or requirements.txt.",
        },
      },
      required: ["ecosystem", "manifestContent"],
    },
  },
  {
    name: "search_operational_signals",
    description:
      "Mine live developer and security discussions from Hacker News Algolia for an open-source project or library.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Library or project keyword (e.g. expressjs, axios, nextjs).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "generate_remediation_patch",
    description:
      "Scan an npm package.json manifest and output ONLY the minimal unified diff patch and upgrade CLI command.",
    inputSchema: {
      type: "object",
      properties: {
        manifestContent: {
          type: "string",
          description: "Raw package.json JSON string.",
        },
      },
      required: ["manifestContent"],
    },
  },
];

export async function executeMcpTool(
  name: string,
  args: Record<string, unknown> = {}
): Promise<{ result: unknown; latencyMs: number }> {
  const started = Date.now();
  let result: unknown;

  switch (name) {
    case "audit_github_repository": {
      const repo = String(args.repo ?? "").trim();
      if (!repo) throw new Error("Missing required parameter: repo");
      result = await runRepoAudit({ repo });
      break;
    }
    case "scan_manifest_osv": {
      const ecoRaw = String(args.ecosystem ?? "npm").trim();
      const ecosystem: Ecosystem = ecoRaw === "PyPI" ? "PyPI" : "npm";
      const manifestContent = String(args.manifestContent ?? "").trim();
      if (!manifestContent) throw new Error("Missing required parameter: manifestContent");
      result = await runManifestPatchAudit({ ecosystem, manifestContent });
      break;
    }
    case "search_operational_signals": {
      const query = String(args.query ?? "").trim();
      if (!query) throw new Error("Missing required parameter: query");
      result = await runPulseIntelAgent(query);
      break;
    }
    case "generate_remediation_patch": {
      const manifestContent = String(args.manifestContent ?? "").trim();
      if (!manifestContent) throw new Error("Missing required parameter: manifestContent");
      const scan = await runManifestPatchAudit({
        ecosystem: "npm",
        manifestContent,
      });
      result = {
        vulnerablePackagesCount: scan.vulnerablePackagesCount,
        remediation: scan.remediation,
      };
      break;
    }
    default:
      throw new Error(`Unknown MCP tool: ${name}`);
  }

  return { result, latencyMs: Date.now() - started };
}
