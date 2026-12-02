"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Loader2, Play, Server } from "lucide-react";
import type { McpToolDefinition } from "@/lib/types";

export function McpPlaygroundView() {
  const [tools, setTools] = useState<McpToolDefinition[]>([]);
  const [selectedTool, setSelectedTool] = useState("scan_manifest_osv");
  const [argsJson, setArgsJson] = useState(
    JSON.stringify(
      {
        ecosystem: "npm",
        manifestContent: JSON.stringify({
          dependencies: { lodash: "4.17.15", axios: "0.21.1" },
        }),
      },
      null,
      2
    )
  );
  const [loading, setLoading] = useState(false);
  const [outputJson, setOutputJson] = useState("");

  useEffect(() => {
    fetch("/api/mcp")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.tools)) setTools(d.tools);
      })
      .catch(() => {});
  }, []);

  function pickTool(name: string) {
    setSelectedTool(name);
    if (name === "audit_github_repository") {
      setArgsJson(JSON.stringify({ repo: "expressjs/express" }, null, 2));
    } else if (name === "search_operational_signals") {
      setArgsJson(JSON.stringify({ query: "axios" }, null, 2));
    } else if (name === "generate_remediation_patch") {
      setArgsJson(
        JSON.stringify(
          {
            manifestContent: JSON.stringify({
              dependencies: { lodash: "4.17.15", minimist: "1.2.5" },
            }),
          },
          null,
          2
        )
      );
    } else {
      setArgsJson(
        JSON.stringify(
          {
            ecosystem: "npm",
            manifestContent: JSON.stringify({
              dependencies: { lodash: "4.17.15", axios: "0.21.1" },
            }),
          },
          null,
          2
        )
      );
    }
  }

  async function runMcp() {
    setLoading(true);
    try {
      const parsed = JSON.parse(argsJson || "{}");
      const res = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: Date.now(),
          method: "tools/call",
          params: { name: selectedTool, arguments: parsed },
        }),
      });
      const json = await res.json();
      setOutputJson(JSON.stringify(json, null, 2));
    } catch (e) {
      setOutputJson(
        JSON.stringify(
          { error: e instanceof Error ? e.message : "MCP invocation error" },
          null,
          2
        )
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 rounded-2xl border border-borderSubtle bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Server className="w-5 h-5 text-cyanPulse" />
          <div>
            <h2 className="font-bold text-base text-white">
              VeriPulse MCP Server (JSON-RPC 2.0)
            </h2>
            <p className="text-xs text-slate-400">
              Any external AI agent can invoke tools at <code>POST /api/mcp</code>
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {tools.map((tool) => (
            <button
              key={tool.name}
              type="button"
              onClick={() => pickTool(tool.name)}
              className={`w-full text-left rounded-xl border p-3.5 transition-all ${
                selectedTool === tool.name
                  ? "border-cyanPulse/50 bg-card text-white"
                  : "border-borderSubtle bg-obsidian/70 text-slate-300 hover:border-slate-600"
              }`}
            >
              <div className="font-mono text-xs font-bold text-cyanPulse flex items-center gap-1.5 mb-1">
                <Cpu className="w-3.5 h-3.5" />
                <span>{tool.name}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {tool.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-7 rounded-2xl border border-borderSubtle bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-white">
            Invoke JSON-RPC <code className="text-emeraldPulse">tools/call</code>
          </h3>
          <button
            type="button"
            disabled={loading}
            onClick={() => void runMcp()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyanPulse to-emeraldPulse text-obsidian font-bold text-xs flex items-center gap-1.5"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>Execute MCP Tool</span>
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
            Tool Arguments (JSON)
          </label>
          <textarea
            value={argsJson}
            onChange={(e) => setArgsJson(e.target.value)}
            rows={6}
            className="w-full rounded-xl bg-obsidian border border-borderSubtle p-3 font-mono text-xs text-cyan-100 focus:outline-none focus:border-cyanPulse"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
            JSON-RPC 2.0 Output
          </label>
          <pre className="w-full max-h-[360px] overflow-auto rounded-xl bg-obsidian border border-borderSubtle p-3.5 font-mono text-[11px] text-slate-200">
            {outputJson || '// Click "Execute MCP Tool" to invoke /api/mcp live'}
          </pre>
        </div>
      </div>
    </div>
  );
}
