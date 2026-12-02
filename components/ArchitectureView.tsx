"use client";

import React from "react";
import { GitBranch, ShieldCheck, Workflow, Zap } from "lucide-react";

export function ArchitectureView() {
  const pillars = [
    {
      icon: <Workflow className="w-5 h-5 text-cyanPulse" />,
      title: "Fault-Isolated 4-Agent DAG",
      desc: "ReconAgent and PulseIntelAgent launch concurrently in Stage 1 via Promise.allSettled. As soon as Recon extracts the pinned manifest, VulnScannerAgent executes Google OSV batch scanning before ArbiterSynthesizerAgent scores 4 weighted risk pillars and builds the SHA-256 audit receipt.",
    },
    {
      icon: <Zap className="w-5 h-5 text-amber-400" />,
      title: "Rate-Limit Circuit Breakers",
      desc: "If api.github.com hits unauthenticated REST rate limits (403/429), ReconAgent automatically fails over to raw.githubusercontent.com for raw manifests and registry.npmjs.org for maintainer & license telemetry, recording fallbackUsed telemetry cleanly.",
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-emeraldPulse" />,
      title: "Zero-Hallucination OSV Patching",
      desc: "Unlike wrapper prompts that guess dependency upgrades, ArbiterSynthesizerAgent computes the highest required patched semver from Google OSV affected[].ranges[].events and outputs an exact unified diff + npm/pip CLI upgrade command.",
    },
    {
      icon: <GitBranch className="w-5 h-5 text-violetPulse" />,
      title: "Open-Source & API Attribution",
      desc: "Built on Next.js 15, React 18, TypeScript, Tailwind CSS, and Lucide Icons. Live data grounded via Google OSV.dev (Apache-2.0 advisory database), GitHub REST/Raw APIs, npm Registry API, Hacker News Algolia Search API, and optional BYOK Gemini 2.5 Flash.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-borderSubtle bg-surface p-6">
        <h2 className="text-lg font-bold text-white mb-2">
          System Architecture &amp; Reliability Engineering
        </h2>
        <p className="text-xs text-slate-300 leading-relaxed mb-5">
          VeriPulse AI is engineered to withstand real-world API rate limits, malformed
          manifests, and partial upstream failures while running completely key-free for
          evaluators (or with optional BYOK Gemini synthesis).
        </p>

        <pre className="rounded-xl bg-obsidian border border-borderSubtle p-4 font-mono text-xs text-cyan-200 overflow-x-auto leading-relaxed">{`User Request / MCP JSON-RPC 2.0 (/api/audit/repo | /api/mcp)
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
                                 └── SHA-256 Audit Digest`}</pre>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pillars.map((p) => (
          <div
            key={p.title}
            className="rounded-2xl border border-borderSubtle bg-surface p-5 space-y-2"
          >
            <div className="flex items-center gap-2">
              {p.icon}
              <h3 className="font-bold text-sm text-white">{p.title}</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{p.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
