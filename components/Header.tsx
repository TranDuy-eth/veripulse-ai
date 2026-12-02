"use client";

import React from "react";
import { Activity, Cpu, FileCode2, GitBranch, ShieldCheck } from "lucide-react";

export type ActiveTab = "studio" | "manifest" | "mcp" | "architecture";

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (t: ActiveTab) => void;
}

export function Header({ activeTab, setActiveTab }: HeaderProps) {
  const tabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    {
      id: "studio",
      label: "Multi-Agent Repo Studio",
      icon: <Activity className="w-4 h-4" />,
    },
    {
      id: "manifest",
      label: "Manifest Patch Lab",
      icon: <FileCode2 className="w-4 h-4" />,
    },
    {
      id: "mcp",
      label: "MCP Tool Server",
      icon: <Cpu className="w-4 h-4" />,
    },
    {
      id: "architecture",
      label: "DAG & Reliability",
      icon: <GitBranch className="w-4 h-4" />,
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-borderSubtle bg-obsidian/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyanPulse/20 via-emeraldPulse/20 to-violetPulse/20 border border-cyanPulse/40 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-cyanPulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-tight text-white">
                VeriPulse AI
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-cyanPulse/15 text-cyanPulse border border-cyanPulse/30">
                4-Agent Supply-Chain SaaS
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Parallel DAG Due-Diligence · OSV.dev CVE Grounding · Auto-Patch Diffs
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5 bg-surface p-1 rounded-xl border border-borderSubtle">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? "bg-card text-cyanPulse border border-cyanPulse/30 shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-card/50"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emeraldPulse/10 border border-emeraldPulse/30 text-[11px] font-semibold text-emeraldPulse">
          <span className="w-2 h-2 rounded-full bg-emeraldPulse animate-pulse" />
          <span>OSV + GitHub Circuit-Breaker Live</span>
        </div>
      </div>
    </header>
  );
}
