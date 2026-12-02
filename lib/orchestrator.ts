import { createHash, randomUUID } from "crypto";
import { buildRemediationPatch, runArbiterAgent } from "./agents/arbiterAgent";
import { runPulseIntelAgent } from "./agents/pulseAgent";
import {
  parsePackageJsonDeps,
  parseRepoSlug,
  parseRequirementsTxtDeps,
  runReconAgent,
} from "./agents/reconAgent";
import { runVulnScannerAgent } from "./agents/vulnAgent";
import type {
  AgentNodeTrace,
  AuditRunResult,
  CommunitySignal,
  Ecosystem,
  ManifestScanResult,
  VulnerabilityFinding,
} from "./types";

export async function runRepoAudit(params: {
  repo: string;
  extraManifestJson?: string;
  geminiApiKey?: string;
}): Promise<AuditRunResult> {
  const runId = randomUUID().slice(0, 8);
  const runStart = Date.now();
  const timestamp = new Date().toISOString();
  const { owner, repo } = parseRepoSlug(params.repo);
  const traces: AgentNodeTrace[] = [];

  // Stage 1A: Run ReconAgent + PulseIntelAgent in parallel
  const reconStart = Date.now();
  const pulseStart = Date.now();

  const [reconSettled, pulseSettled] = await Promise.allSettled([
    runReconAgent({
      repoSlug: `${owner}/${repo}`,
      extraManifestJson: params.extraManifestJson,
    }).then((res) => ({ res, end: Date.now() })),
    runPulseIntelAgent(repo === "express" ? "expressjs" : `${owner}/${repo}`).then((res) => ({ res, end: Date.now() })),
  ]);

  if (reconSettled.status !== "fulfilled") {
    throw new Error(
      `ReconAgent failed for ${owner}/${repo}: ${
        reconSettled.reason instanceof Error
          ? reconSettled.reason.message
          : "Unknown error"
      }`
    );
  }

  const { res: reconOut, end: reconEnd } = reconSettled.value;
  traces.push({
    agentId: "ReconAgent",
    role: "Repository & Manifest Discovery",
    stage: 1,
    status: reconOut.fallbackUsed ? "DEGRADED" : "OK",
    startOffsetMs: Math.max(0, reconStart - runStart),
    durationMs: Math.max(1, reconEnd - reconStart),
    fallbackUsed: reconOut.fallbackUsed,
    toolCalls: reconOut.toolCalls,
    summary: `Resolved ${reconOut.telemetry.fullName} via ${reconOut.telemetry.sourceMode}; parsed ${reconOut.telemetry.dependencies.length} dependency entries from ${reconOut.telemetry.manifestFound}.`,
  });

  // Stage 1B: VulnScannerAgent runs immediately upon Recon manifest completion
  const vulnStart = Date.now();
  let findings: VulnerabilityFinding[] = [];
  let vulnToolCalls: string[] = [];
  let vulnStatus: AgentNodeTrace["status"] = "OK";
  try {
    const vRes = await runVulnScannerAgent(reconOut.telemetry.dependencies);
    findings = vRes.findings;
    vulnToolCalls = vRes.toolCalls;
  } catch (err) {
    vulnStatus = "DEGRADED";
    vulnToolCalls = [
      `OSV scan degraded: ${err instanceof Error ? err.message : "timeout"}`,
    ];
  }
  const vulnEnd = Date.now();

  traces.push({
    agentId: "VulnScannerAgent",
    role: "Google OSV Batch CVE Auditor",
    stage: 1,
    status: vulnStatus,
    startOffsetMs: Math.max(0, vulnStart - runStart),
    durationMs: Math.max(1, vulnEnd - vulnStart),
    fallbackUsed: false,
    toolCalls: vulnToolCalls,
    summary: `Batch-queried ${reconOut.telemetry.dependencies.length} package(s) on api.osv.dev; surfaced ${findings.length} security advisory hit(s).`,
  });

  // Record PulseIntelAgent trace cleanly with fault isolation
  let signals: CommunitySignal[] = [];
  if (pulseSettled.status === "fulfilled") {
    const { res: pOut, end: pEnd } = pulseSettled.value;
    signals = pOut.signals;
    traces.push({
      agentId: "PulseIntelAgent",
      role: "Community & Outage Signal Miner",
      stage: 1,
      status: "OK",
      startOffsetMs: Math.max(0, pulseStart - runStart),
      durationMs: Math.max(1, pEnd - pulseStart),
      fallbackUsed: false,
      toolCalls: pOut.toolCalls,
      summary: `Indexed ${signals.length} engineering discussion(s) from Hacker News Algolia for "${repo}".`,
    });
  } else {
    traces.push({
      agentId: "PulseIntelAgent",
      role: "Community & Outage Signal Miner",
      stage: 1,
      status: "DEGRADED",
      startOffsetMs: Math.max(0, pulseStart - runStart),
      durationMs: Math.max(1, Date.now() - pulseStart),
      fallbackUsed: true,
      toolCalls: ["HN Algolia degraded fallback (empty signal set)"],
      summary: "Community signal source timed out; Arbiter continued with fault isolation.",
    });
  }

  // Stage 2: ArbiterSynthesizerAgent consumes all parallel agent outputs
  const arbiterStart = Date.now();
  const arbiterOut = await runArbiterAgent({
    telemetry: reconOut.telemetry,
    findings,
    signals,
    geminiApiKey: params.geminiApiKey,
  });
  const arbiterEnd = Date.now();

  traces.push({
    agentId: "ArbiterSynthesizerAgent",
    role: "Risk Synthesis & Patch Diff Engine",
    stage: 2,
    status: "OK",
    startOffsetMs: Math.max(0, arbiterStart - runStart),
    durationMs: Math.max(1, arbiterEnd - arbiterStart),
    fallbackUsed: false,
    toolCalls: arbiterOut.toolCalls,
    summary: `Scored ${arbiterOut.overallScore}/100 (${arbiterOut.riskTier}) and synthesized ${arbiterOut.remediation?.upgradedPackagesCount ?? 0} remediation upgrade(s).`,
  });

  const auditHash = createHash("sha256")
    .update(
      JSON.stringify({
        runId,
        timestamp,
        repo: reconOut.telemetry.fullName,
        overallScore: arbiterOut.overallScore,
        cves: findings.map((f) => `${f.packageName}:${f.id}`),
      })
    )
    .digest("hex");

  return {
    runId,
    timestamp,
    targetRepo: reconOut.telemetry.fullName,
    overallScore: arbiterOut.overallScore,
    riskTier: arbiterOut.riskTier,
    executiveBrief: arbiterOut.executiveBrief,
    llmSynthesisUsed: arbiterOut.llmSynthesisUsed,
    auditHash,
    totalDurationMs: Math.max(1, Date.now() - runStart),
    telemetry: reconOut.telemetry,
    dimensions: arbiterOut.dimensions,
    vulnerabilities: findings,
    signals,
    remediation: arbiterOut.remediation,
    agentTraces: traces,
  };
}

export async function runManifestPatchAudit(params: {
  ecosystem: Ecosystem;
  manifestContent: string;
}): Promise<ManifestScanResult> {
  const started = Date.now();
  const runId = randomUUID().slice(0, 8);
  const timestamp = new Date().toISOString();

  const deps =
    params.ecosystem === "PyPI"
      ? parseRequirementsTxtDeps(params.manifestContent)
      : parsePackageJsonDeps(params.manifestContent);

  const { findings } = await runVulnScannerAgent(deps);
  const remediation = buildRemediationPatch({
    ecosystem: params.ecosystem,
    rawManifestText: params.manifestContent,
    findings,
  });

  const uniqueVulnPkgs = new Set(findings.map((f) => f.packageName)).size;
  const auditHash = createHash("sha256")
    .update(
      JSON.stringify({
        runId,
        ecosystem: params.ecosystem,
        scanned: deps.length,
        findings: findings.map((f) => f.id),
      })
    )
    .digest("hex");

  return {
    runId,
    timestamp,
    ecosystem: params.ecosystem,
    scannedCount: deps.length,
    vulnerablePackagesCount: uniqueVulnPkgs,
    vulnerabilities: findings,
    remediation,
    totalDurationMs: Math.max(1, Date.now() - started),
    auditHash,
  };
}
