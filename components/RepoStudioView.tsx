"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  GitFork,
  KeyRound,
  Layers,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import type { AuditRunResult } from "@/lib/types";

const PRESET_REPOS = [
  { label: "expressjs/express", repo: "expressjs/express", overlay: false },
  { label: "axios/axios", repo: "axios/axios", overlay: false },
  { label: "lodash/lodash (Legacy Lockfile)", repo: "lodash/lodash", overlay: true },
  { label: "vercel/next.js", repo: "vercel/next.js", overlay: false },
];

const LEGACY_OVERLAY_MANIFEST = JSON.stringify(
  {
    name: "legacy-saas-service",
    version: "1.4.0",
    dependencies: {
      lodash: "4.17.15",
      axios: "0.21.1",
      express: "4.17.1",
      minimist: "1.2.5",
      jsonwebtoken: "8.5.1",
    },
  },
  null,
  2
);

export function RepoStudioView() {
  const [repoInput, setRepoInput] = useState("expressjs/express");
  const [useLegacyOverlay, setUseLegacyOverlay] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [showByok, setShowByok] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditRunResult | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);

  async function runAudit(targetRepo?: string, overlayOverride?: boolean) {
    const repo = (targetRepo ?? repoInput).trim();
    const overlay = overlayOverride ?? useLegacyOverlay;
    if (!repo) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit/repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo,
          extraManifestJson: overlay ? LEGACY_OVERLAY_MANIFEST : undefined,
          geminiApiKey: geminiApiKey.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Audit failed");
      setResult(json as AuditRunResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to run multi-agent audit");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runAudit("expressjs/express", false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function copyCliCommand() {
    if (!result?.remediation?.cliCommand) return;
    navigator.clipboard?.writeText(result.remediation.cliCommand).catch(() => {});
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 1800);
  }

  function downloadMarkdownReport() {
    if (!result) return;
    const lines = [
      `# VeriPulse AI Audit Report — ${result.targetRepo}`,
      `- **Run ID:** \`${result.runId}\` · **SHA-256 Receipt:** \`${result.auditHash}\``,
      `- **Overall Production Readiness:** **${result.overallScore}/100** (${result.riskTier})`,
      `- **Total DAG Runtime:** ${result.totalDurationMs} ms`,
      ``,
      `## Executive Brief`,
      result.executiveBrief,
      ``,
      `## 4-Pillar Score Breakdown`,
      ...result.dimensions.map(
        (d) => `- **${d.name} (${d.weightPct}%):** ${d.score}/100 [${d.verdict}] — ${d.rationale}`
      ),
      ``,
      `## Detected OSV Vulnerabilities (${result.vulnerabilities.length})`,
      ...(result.vulnerabilities.length === 0
        ? ["No vulnerabilities found."]
        : result.vulnerabilities.map(
            (v) =>
              `- **${v.severity}** \`${v.packageName}@${v.installedVersion}\` · ${v.cve || v.id} -> Fixed: \`${v.fixedVersion || "Manual review"}\` — ${v.summary}`
          )),
      ``,
      `## Auto-Remediation Command`,
      `\`\`\`bash`,
      result.remediation?.cliCommand || "# None",
      `\`\`\``,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `veripulse-${result.targetRepo.replace("/", "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const maxSpan = result
    ? Math.max(
        1,
        ...result.agentTraces.map((t) => t.startOffsetMs + t.durationMs),
        result.totalDurationMs
      )
    : 1;

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="rounded-2xl border border-borderSubtle bg-gradient-to-br from-surface via-card to-surface p-5 sm:p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyanPulse">
            <Sparkles className="w-4 h-4" />
            <span>4-Agent Parallel Supply-Chain &amp; Repository Audit</span>
          </div>
          <button
            type="button"
            onClick={() => setShowByok((s) => !s)}
            className="text-xs text-slate-400 hover:text-cyanPulse flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{showByok ? "Hide Optional BYOK LLM" : "Optional Gemini BYOK Synthesis"}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {PRESET_REPOS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setRepoInput(p.repo);
                setUseLegacyOverlay(p.overlay);
                void runAudit(p.repo, p.overlay);
              }}
              className="text-xs px-3 py-1.5 rounded-lg border border-borderSubtle bg-obsidian/80 hover:border-cyanPulse/50 hover:text-cyanPulse text-slate-300 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-6">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Target GitHub Repository (<code className="text-slate-300">owner/repo</code>)
            </label>
            <input
              type="text"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="e.g. expressjs/express or https://github.com/axios/axios"
              className="w-full h-11 rounded-xl bg-obsidian border border-borderSubtle px-3.5 text-sm font-mono text-white focus:outline-none focus:border-cyanPulse"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="flex items-center gap-2.5 h-11 px-3.5 rounded-xl bg-obsidian border border-borderSubtle cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useLegacyOverlay}
                onChange={(e) => setUseLegacyOverlay(e.target.checked)}
                className="rounded accent-cyanPulse"
              />
              <span className="text-xs text-slate-200">
                Simulate Legacy Vulnerable Lockfile
              </span>
            </label>
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAudit()}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-cyanPulse to-emeraldPulse text-obsidian font-bold text-sm flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-60 transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Executing 4-Agent DAG...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Run Multi-Agent Audit</span>
                </>
              )}
            </button>
          </div>
        </div>

        {showByok && (
          <div className="mt-3 pt-3 border-t border-borderSubtle">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Optional Gemini API Key (BYOK — sent once for `gemini-2.5-flash` executive memo, never stored)
            </label>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="AIza... (leave empty for deterministic OSV-grounded brief)"
              className="w-full max-w-md h-9 rounded-lg bg-obsidian border border-borderSubtle px-3 text-xs font-mono text-white focus:outline-none focus:border-cyanPulse"
            />
          </div>
        )}

        {error && (
          <div className="mt-3 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {result && (
        <>
          {/* Summary + 4 Pillars */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-5 rounded-2xl border border-borderSubtle bg-surface p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-white">
                        {result.targetRepo}
                      </h2>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-card border border-borderSubtle font-mono text-slate-300">
                        {result.telemetry.licenseSpdx || "No License"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {result.telemetry.description}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-3xl font-black font-mono ${
                        result.overallScore >= 80
                          ? "text-emeraldPulse"
                          : result.overallScore >= 60
                          ? "text-amber-400"
                          : "text-rose-400"
                      }`}
                    >
                      {result.overallScore}
                      <span className="text-sm font-normal text-slate-400">/100</span>
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      {result.riskTier.replace("_", " ")}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mb-3">
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                    {result.telemetry.stars.toLocaleString("en-US")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <GitFork className="w-3.5 h-3.5 text-cyanPulse" />
                    {result.telemetry.forks.toLocaleString("en-US")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-emeraldPulse" />
                    {result.telemetry.dependencies.length} deps ({result.telemetry.manifestFound})
                  </span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed bg-obsidian/80 border border-borderSubtle rounded-xl p-3.5">
                  {result.executiveBrief}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-borderSubtle text-[11px] text-slate-400">
                <span className="font-mono">
                  SHA-256: {result.auditHash.slice(0, 18)}... · {result.totalDurationMs}ms
                </span>
                <button
                  type="button"
                  onClick={downloadMarkdownReport}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-borderSubtle hover:border-cyanPulse/40 text-xs font-semibold text-white"
                >
                  <Download className="w-3.5 h-3.5 text-cyanPulse" />
                  <span>Export Markdown Report</span>
                </button>
              </div>
            </div>

            {/* 4-Agent Parallel DAG Execution Timeline */}
            <div className="xl:col-span-7 rounded-2xl border border-borderSubtle bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-cyanPulse" />
                  <h2 className="font-bold text-base text-white">
                    Multi-Agent DAG Execution Trace (Live Timing)
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  Source: {result.telemetry.sourceMode}
                </span>
              </div>

              <div className="space-y-3">
                {result.agentTraces.map((trace) => {
                  const leftPct = Math.min(85, (trace.startOffsetMs / maxSpan) * 100);
                  const widthPct = Math.max(8, Math.min(100 - leftPct, (trace.durationMs / maxSpan) * 100));
                  return (
                    <div
                      key={trace.agentId}
                      className="rounded-xl border border-borderSubtle bg-obsidian/80 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-card border border-borderSubtle text-[10px] font-bold text-violetPulse">
                            STAGE {trace.stage}
                          </span>
                          <span className="font-bold text-xs text-white">
                            {trace.agentId}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            · {trace.role}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          {trace.fallbackUsed && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              Fallback Active
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              trace.status === "OK"
                                ? "bg-emeraldPulse/15 text-emeraldPulse"
                                : "bg-amber-500/15 text-amber-300"
                            }`}
                          >
                            {trace.status}
                          </span>
                          <span className="text-slate-300">{trace.durationMs}ms</span>
                        </div>
                      </div>

                      {/* Gantt span */}
                      <div className="w-full h-2 rounded-full bg-surface overflow-hidden relative my-2">
                        <div
                          className={`h-full rounded-full ${
                            trace.stage === 1
                              ? "bg-gradient-to-r from-cyanPulse to-emeraldPulse"
                              : "bg-gradient-to-r from-violetPulse to-cyanPulse"
                          }`}
                          style={{
                            marginLeft: `${leftPct}%`,
                            width: `${widthPct}%`,
                          }}
                        />
                      </div>

                      <p className="text-xs text-slate-300">{trace.summary}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4 Pillar Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {result.dimensions.map((dim) => (
              <div
                key={dim.name}
                className="rounded-2xl border border-borderSubtle bg-surface p-4"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-slate-300">
                    {dim.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {dim.weightPct}%
                  </span>
                </div>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-2xl font-black font-mono text-white">
                    {dim.score}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      dim.verdict === "STRONG"
                        ? "bg-emeraldPulse/15 text-emeraldPulse"
                        : dim.verdict === "MODERATE"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {dim.verdict}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {dim.rationale}
                </p>
              </div>
            ))}
          </div>

          {/* Vulnerabilities + Unified Diff Remediation + Signals */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* CVEs + Patch */}
            <div className="xl:col-span-7 space-y-5">
              <div className="rounded-2xl border border-borderSubtle bg-surface p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    {result.vulnerabilities.length > 0 ? (
                      <ShieldAlert className="w-5 h-5 text-rose-400" />
                    ) : (
                      <ShieldCheck className="w-5 h-5 text-emeraldPulse" />
                    )}
                    <h3 className="font-bold text-sm text-white">
                      Google OSV Advisory Findings ({result.vulnerabilities.length})
                    </h3>
                  </div>
                </div>

                {result.vulnerabilities.length === 0 ? (
                  <div className="rounded-xl bg-emeraldPulse/10 border border-emeraldPulse/25 p-4 text-xs text-emerald-200">
                    Zero known CVEs across {result.telemetry.dependencies.length} scanned
                    manifest packages on api.osv.dev. Tip: enable &ldquo;Simulate Legacy
                    Vulnerable Lockfile&rdquo; above to see live CVE remediation diff generation.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[340px] overflow-auto pr-1">
                    {result.vulnerabilities.map((v) => (
                      <div
                        key={`${v.packageName}-${v.id}`}
                        className="rounded-xl bg-obsidian/90 border border-borderSubtle p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                v.severity === "CRITICAL"
                                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                  : v.severity === "HIGH"
                                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                  : "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                              }`}
                            >
                              {v.severity}
                            </span>
                            <span className="font-mono font-bold text-white">
                              {v.packageName}@{v.installedVersion}
                            </span>
                            <span className="font-mono text-slate-400">
                              {v.cve || v.id}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-emeraldPulse font-semibold">
                              Fix: {v.fixedVersion || "N/A"}
                            </span>
                            <a
                              href={v.referenceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-cyanPulse hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                        <p className="text-slate-300">{v.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {result.remediation && result.remediation.upgradedPackagesCount > 0 && (
                <div className="rounded-2xl border border-cyanPulse/30 bg-surface p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-white">
                      Synthesized Auto-Remediation Patch ({result.remediation.upgradedPackagesCount} packages)
                    </h3>
                    <button
                      type="button"
                      onClick={copyCliCommand}
                      className="px-2.5 py-1 rounded-lg bg-card border border-borderSubtle text-xs text-cyanPulse flex items-center gap-1"
                    >
                      {copiedCli ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCli ? "Copied CLI" : "Copy Upgrade Command"}</span>
                    </button>
                  </div>

                  <div className="rounded-xl bg-obsidian border border-borderSubtle p-3 font-mono text-xs text-emeraldPulse break-all">
                    {result.remediation.cliCommand}
                  </div>

                  <pre className="max-h-[260px] overflow-auto rounded-xl bg-obsidian border border-borderSubtle p-3 font-mono text-[11px] leading-relaxed">
                    {result.remediation.unifiedDiff.split("\n").map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.startsWith("+")
                            ? "text-emeraldPulse"
                            : line.startsWith("-")
                            ? "text-rose-400"
                            : "text-slate-400"
                        }
                      >
                        {line}
                      </div>
                    ))}
                  </pre>
                </div>
              )}
            </div>

            {/* Community Signals */}
            <div className="xl:col-span-5 rounded-2xl border border-borderSubtle bg-surface p-5">
              <h3 className="font-bold text-sm text-white mb-3">
                PulseIntelAgent · Engineering Community Feed ({result.signals.length})
              </h3>
              {result.signals.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No matching engineering threads returned for this repository slug.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {result.signals.map((sig) => (
                    <a
                      key={sig.objectId}
                      href={sig.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-xl bg-obsidian/90 border border-borderSubtle hover:border-cyanPulse/40 p-3 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            sig.category === "SECURITY_ALERT"
                              ? "bg-rose-500/20 text-rose-300"
                              : sig.category === "RELEASE"
                              ? "bg-emeraldPulse/15 text-emeraldPulse"
                              : "bg-card text-slate-300"
                          }`}
                        >
                          {sig.category}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {sig.points} pts · {sig.comments} comments
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white">
                        {sig.title}
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
