"use client";

import React, { useState } from "react";
import { Check, Copy, FileCode2, Loader2, Play, ShieldAlert } from "lucide-react";
import type { Ecosystem, ManifestScanResult } from "@/lib/types";

const SAMPLE_NPM = JSON.stringify(
  {
    name: "legacy-fintech-api",
    version: "1.0.0",
    dependencies: {
      lodash: "4.17.15",
      axios: "0.21.1",
      express: "4.17.1",
      jsonwebtoken: "8.5.1",
      minimist: "1.2.5",
    },
  },
  null,
  2
);

const SAMPLE_PYPI = `requests==2.19.1
flask==0.12.2
pyyaml==5.3.1
urllib3==1.24.1`;

export function ManifestLabView() {
  const [ecosystem, setEcosystem] = useState<Ecosystem>("npm");
  const [manifestContent, setManifestContent] = useState(SAMPLE_NPM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ManifestScanResult | null>(null);
  const [copiedPatched, setCopiedPatched] = useState(false);

  async function runScan(customEco?: Ecosystem, customContent?: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit/manifest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ecosystem: customEco ?? ecosystem,
          manifestContent: customContent ?? manifestContent,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Manifest scan failed");
      setScanResult(json as ManifestScanResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setLoading(false);
    }
  }

  function copyPatchedManifest() {
    if (!scanResult?.remediation.patchedManifestText) return;
    navigator.clipboard
      ?.writeText(scanResult.remediation.patchedManifestText)
      .catch(() => {});
    setCopiedPatched(true);
    setTimeout(() => setCopiedPatched(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-borderSubtle bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-cyanPulse" />
            <div>
              <h2 className="font-bold text-base text-white">
                Manifest Vulnerability &amp; Auto-Patch Diff Lab
              </h2>
              <p className="text-xs text-slate-400">
                Paste any npm <code className="text-slate-300">package.json</code> or Python{" "}
                <code className="text-slate-300">requirements.txt</code> to batch-query Google
                OSV.dev and generate an exact unified remediation patch.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEcosystem("npm");
                setManifestContent(SAMPLE_NPM);
                void runScan("npm", SAMPLE_NPM);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                ecosystem === "npm"
                  ? "bg-cyanPulse text-obsidian border-cyanPulse"
                  : "bg-obsidian text-slate-300 border-borderSubtle"
              }`}
            >
              npm (package.json)
            </button>
            <button
              type="button"
              onClick={() => {
                setEcosystem("PyPI");
                setManifestContent(SAMPLE_PYPI);
                void runScan("PyPI", SAMPLE_PYPI);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                ecosystem === "PyPI"
                  ? "bg-cyanPulse text-obsidian border-cyanPulse"
                  : "bg-obsidian text-slate-300 border-borderSubtle"
              }`}
            >
              PyPI (requirements.txt)
            </button>
          </div>
        </div>

        <textarea
          value={manifestContent}
          onChange={(e) => setManifestContent(e.target.value)}
          rows={9}
          className="w-full rounded-xl bg-obsidian border border-borderSubtle p-3.5 font-mono text-xs text-emerald-100 focus:outline-none focus:border-cyanPulse mb-3"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void runScan()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyanPulse to-emeraldPulse text-obsidian font-bold text-xs flex items-center gap-2"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            <span>Scan &amp; Synthesize Patch Diff</span>
          </button>

          {error && <span className="text-xs text-rose-400">{error}</span>}
        </div>
      </div>

      {scanResult && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-borderSubtle bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
                <h3 className="font-bold text-sm text-white">
                  Detected CVEs ({scanResult.vulnerabilities.length} across{" "}
                  {scanResult.vulnerablePackagesCount}/{scanResult.scannedCount} pkgs)
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {scanResult.totalDurationMs}ms
              </span>
            </div>

            <div className="space-y-2.5 max-h-[380px] overflow-auto pr-1">
              {scanResult.vulnerabilities.map((v) => (
                <div
                  key={`${v.packageName}-${v.id}`}
                  className="rounded-xl bg-obsidian border border-borderSubtle p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono font-bold text-white">
                      {v.packageName}@{v.installedVersion}{" "}
                      <span className="text-slate-400">({v.cve || v.id})</span>
                    </span>
                    <span className="font-mono font-semibold text-emeraldPulse">
                      -&gt; {v.fixedVersion || "Manual review"}
                    </span>
                  </div>
                  <p className="text-slate-300">{v.summary}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-cyanPulse/30 bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-white">
                Unified Remediation Diff &amp; Patched Manifest
              </h3>
              <button
                type="button"
                onClick={copyPatchedManifest}
                className="px-2.5 py-1 rounded-lg bg-card border border-borderSubtle text-xs text-cyanPulse flex items-center gap-1"
              >
                {copiedPatched ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedPatched ? "Copied" : "Copy Patched Manifest"}</span>
              </button>
            </div>

            <div className="rounded-xl bg-obsidian border border-borderSubtle p-3 font-mono text-xs text-emeraldPulse break-all">
              {scanResult.remediation.cliCommand}
            </div>

            <pre className="max-h-[300px] overflow-auto rounded-xl bg-obsidian border border-borderSubtle p-3 font-mono text-[11px] leading-relaxed">
              {scanResult.remediation.unifiedDiff.split("\n").map((line, idx) => (
                <div
                  key={idx}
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
        </div>
      )}
    </div>
  );
}
