# VeriPulse AI: Judge Guide

Zyrelyx Global AI Hackathon. Everything below can be checked from a browser or `curl`, with no wallet and no API key.

**Live app:** https://veripulse-ai-five.vercel.app

## What it is

A four-agent supply-chain audit for GitHub repositories and dependency manifests. It grounds CVEs in Google OSV.dev, computes the minimum safe version from OSV range events, and returns a unified diff patch. The same tools are exposed over MCP.

## Check it in a few minutes

1. Open the Repo Studio, enter an `owner/repo`, and watch the four agents (recon, vulnerability scan, pulse intel, arbiter) run as a two-stage parallel graph with per-agent latency.
2. Open the Manifest Patch Lab, paste a `package.json` or `requirements.txt`, and read the CVEs found and the generated diff and upgrade command.
3. Call `GET /api/mcp` (above) for the tool list; `POST` JSON-RPC `initialize`, `tools/list` and `tools/call` work as in any MCP client.

```bash
curl -s https://veripulse-ai-five.vercel.app/api/health
curl -s https://veripulse-ai-five.vercel.app/api/mcp
```

## Data sources

- **Google OSV.dev** (`api.osv.dev/v1/querybatch`), the **npm and PyPI registries**, and the **GitHub API** with a `raw.githubusercontent.com` fallback when rate limited.

## What is live and what is only built

| Part | Status |
|---|---|
| Repo audit, manifest patching and MCP server against live OSV.dev and registry data | **Live** |
| Optional Gemini executive summary | **Built**: only runs when a user supplies their own key |
| Automated tests | **None.** The repository has no test suite; CI runs a type check and a production build |

## Where to look in the code

- [`app/api/audit/repo/route.ts`](app/api/audit/repo/route.ts): Repository audit pipeline
- [`app/api/audit/manifest/route.ts`](app/api/audit/manifest/route.ts): Manifest patch generation
- [`app/api/mcp/route.ts`](app/api/mcp/route.ts): MCP JSON-RPC server

## Build locally

```bash
npm ci
npx tsc --noEmit
npm run build
```

GitHub Actions runs the same steps on every push. License: MIT.
