# Zyrelyx Global AI Hackathon — Devpost Submission Cheat Sheet

- **Project Name:** VeriPulse AI
- **Tagline (Elevator Pitch):** Autonomous 4-agent supply-chain due-diligence SaaS & MCP server that audits GitHub repos, grounds CVEs in Google OSV.dev, and synthesizes unified remediation patches.
- **Live URL ("Try It Out"):** https://veripulse-ai-five.vercel.app
- **GitHub Repository:** https://github.com/TranDuy-eth/veripulse-ai
- **Demo Video File:** `demo/veripulse-demo.mp4`
- **Built With Tags:** `next.js`, `typescript`, `react`, `tailwindcss`, `google-osv`, `model-context-protocol`, `multi-agent-systems`, `gemini-api`, `vercel`

---

## Project Story (Ready to Paste on Devpost)

### Inspiration
Modern AI coding assistants add npm and PyPI dependencies in seconds, often pulling legacy versions carrying silent CVEs, restrictive licenses, or stalled maintainers. Generic LLM wrappers frequently hallucinate version numbers when asked how to patch them. We built **VeriPulse AI** to solve this with a deterministic, fault-isolated 4-agent DAG grounded in live registry telemetry and Google OSV.dev.

### What it does
VeriPulse AI lets engineering teams and external AI agents audit any GitHub repository (`owner/repo`) or dependency manifest (`package.json` / `requirements.txt`) in seconds:
1. **Multi-Agent Repo Studio:** Runs 4 specialized agents (`ReconAgent`, `VulnScannerAgent`, `PulseIntelAgent`, `ArbiterSynthesizerAgent`) across a 2-stage parallel DAG and visualizes live execution latency, fallback states, 4-pillar risk scores, CVE findings, and Markdown export.
2. **Manifest Patch Lab:** Scans npm and PyPI manifests via `api.osv.dev/v1/querybatch`, computes the exact minimum safe version from OSV range events, and generates a unified diff patch plus CLI upgrade command.
3. **MCP Tool Server (`/api/mcp`):** Exposes all 4 audit and patching capabilities over JSON-RPC 2.0 Model Context Protocol (`initialize`, `tools/list`, `tools/call`).

### How we built it
- **Next.js 15 App Router + TypeScript + Tailwind CSS** for both the full-stack UI and server-side multi-agent API routes.
- **Fault-Isolated Agent Orchestrator (`Promise.allSettled`)** paired with an in-memory TTL cache and request deduplication layer.
- **GitHub REST Circuit Breaker:** If `api.github.com` encounters unauthenticated rate limits (`403/429`), `ReconAgent` transparently switches to `raw.githubusercontent.com` + `registry.npmjs.org` without failing the run.
- **Grounded Patch Synthesis:** `VulnScannerAgent` batch-queries Google OSV and cross-fetches full advisory payloads, while `ArbiterSynthesizerAgent` calculates semver-ordered upgrades and builds SHA-256 audit digests (with optional BYOK Gemini 2.5 Flash executive synthesis).

### Challenges we ran into
- Avoiding LLM version-number hallucinations when multiple overlapping CVEs hit one package — solved by computing the highest patched semver across all OSV `affected[].ranges[].events` arrays cleanly in code.
- Preventing unauthenticated GitHub REST limits from stalling concurrent evaluations — solved by wiring an automatic `raw.githubusercontent.com` + `registry.npmjs.org` circuit-breaker fallback.

### Accomplishments that we're proud of
- Sub-second to ~1.5s multi-agent DAG execution with zero mandatory API keys for evaluators.
- Accurate multi-CVE detection and unified diff generation across both npm (`package.json`) and PyPI (`requirements.txt`).
- Full Model Context Protocol JSON-RPC 2.0 server tested live end-to-end.

### What we learned
Combining deterministic advisory APIs (`api.osv.dev`) with structured agent boundaries (`Promise.allSettled`, typed schemas, and circuit breakers) produces dramatically more reliable developer security tools than free-form prompting alone.

### What's next for VeriPulse AI
- GitHub App Pull-Request bot that opens automated OSV-grounded remediation PRs whenever a lockfile drifts into a newly disclosed CVE.
- Support for Cargo (`Cargo.toml`) and Go (`go.mod`) OSV ecosystems.
