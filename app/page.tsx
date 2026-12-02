"use client";

import React, { useState } from "react";
import { ArchitectureView } from "@/components/ArchitectureView";
import { Header, type ActiveTab } from "@/components/Header";
import { ManifestLabView } from "@/components/ManifestLabView";
import { McpPlaygroundView } from "@/components/McpPlaygroundView";
import { RepoStudioView } from "@/components/RepoStudioView";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("studio");

  return (
    <div className="min-h-screen flex flex-col bg-obsidian">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === "studio" && <RepoStudioView />}
        {activeTab === "manifest" && <ManifestLabView />}
        {activeTab === "mcp" && <McpPlaygroundView />}
        {activeTab === "architecture" && <ArchitectureView />}
      </main>

      <footer className="border-t border-borderSubtle bg-surface/60 py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            VeriPulse AI · Built for Zyrelyx Global AI Hackathon (Dec 2026)
          </span>
          <span>
            Live Multi-Agent Orchestration · Google OSV.dev + GitHub REST + HN Algolia + MCP JSON-RPC 2.0
          </span>
        </div>
      </footer>
    </div>
  );
}
