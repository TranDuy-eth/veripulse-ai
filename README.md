# VeriPulse AI · Autonomous Multi-Agent Supply-Chain Due-Diligence SaaS

[![CI](https://github.com/TranDuy-eth/veripulse-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/TranDuy-eth/veripulse-ai/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**For judges:** [Judge guide (`JUDGES.md`)](JUDGES.md) · [Live app](https://veripulse-ai-five.vercel.app)

Built for **Zyrelyx Global AI Hackathon** (Dec 1 – Dec 7, 2026).

VeriPulse AI is an autonomous **Multi-Agent Orchestration SaaS & MCP Server** that audits open-source GitHub repositories and software dependency manifests (`package.json` / `requirements.txt`), grounds every vulnerability finding against Google's **OSV.dev** database, and synthesizes minimal unified diff remediation patches in real time.

## Multi-Agent DAG Architecture

```text
User Request / MCP JSON-RPC 2.0 (/api/audit/repo | /api/mcp)
   │
   ├── Stage 1A (Parallel) ──▶ [ReconAgent]       GitHub REST + Raw Manifest (Circuit-Breaker -> npm)
   │                       └──▶ [PulseIntelAgent]  HN Algolia Engineering & CVE Signal Miner
   │
   ├── Stage 1B            ──▶ [VulnScannerAgent] Batch Google OSV Query (/v1/querybatch + /v1/vulns)
   │
   └── Stage 2 (Barrier)   ──▶ [ArbiterSynthesizerAgent]
                                 ├── 4-Pillar Weighted Score (Security 40%, Velocity 25%, License 15%, Ops 20%)
                                 ├── Exact Unified Diff Patch (package.json / requirements.txt)
                                 ├── Deterministic Brief or BYOK Gemini 2.5 Flash Synthesis
                                 └── SHA-256 Audit Digest
```

## Core Features

1. **Fault-Isolated 4-Agent Orchestration (`POST /api/audit/repo`):** Runs `ReconAgent`, `PulseIntelAgent`, `VulnScannerAgent`, and `ArbiterSynthesizerAgent` with `Promise.allSettled` isolation, timing telemetry, and automatic fallback from GitHub REST (`403/429`) to `raw.githubusercontent.com` + `registry.npmjs.org`.
2. **Manifest Vulnerability & Patch Diff Lab (`POST /api/audit/manifest`):** Batch-scans npm `package.json` or Python `requirements.txt` files, resolves the highest patched version from OSV ranges, generates a colorized unified diff, patched manifest JSON/text, and one-click CLI upgrade command.
3. **Standards-Compliant MCP Tool Server (`GET/POST /api/mcp`):** Exposes 4 JSON-RPC 2.0 tools (`audit_github_repository`, `scan_manifest_osv`, `search_operational_signals`, `generate_remediation_patch`) for external AI agents.
4. **Zero-Friction Judge Testing + Optional BYOK Gemini 2.5 Flash:** Works out of the box with zero API keys required, while optionally accepting a Gemini key for natural-language executive memos.

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Third-Party Libraries, APIs & Open-Source Attribution

Per hackathon disclosure rules, VeriPulse AI utilizes and credits the following external open-source packages and public APIs:
- **Frameworks & UI:** Next.js 15 (`MIT`), React 18 (`MIT`), TypeScript (`Apache-2.0`), Tailwind CSS (`MIT`), Lucide React (`ISC`).
- **Live Data & Advisory APIs:** Google Open Source Vulnerabilities (`api.osv.dev`), GitHub REST & Raw Content APIs (`api.github.com`, `raw.githubusercontent.com`), npm Registry API (`registry.npmjs.org`), Hacker News Algolia Search API (`hn.algolia.com`), and optional Google Gemini 2.5 Flash REST API.
