export type Ecosystem = "npm" | "PyPI";

export type Severity = "CRITICAL" | "HIGH" | "MODERATE" | "LOW";

export interface AgentNodeTrace {
  agentId: "ReconAgent" | "VulnScannerAgent" | "PulseIntelAgent" | "ArbiterSynthesizerAgent";
  role: string;
  stage: 1 | 2;
  status: "OK" | "DEGRADED" | "FAILED";
  startOffsetMs: number;
  durationMs: number;
  fallbackUsed: boolean;
  toolCalls: string[];
  summary: string;
}

export interface DependencyItem {
  name: string;
  rawSpec: string;
  version: string;
  ecosystem: Ecosystem;
  kind: "prod" | "dev";
}

export interface RepoTelemetry {
  owner: string;
  repo: string;
  fullName: string;
  description: string;
  stars: number;
  forks: number;
  openIssues: number;
  licenseSpdx: string | null;
  defaultBranch: string;
  pushedAt: string | null;
  archived: boolean;
  topContributorsCount: number;
  topContributorSharePct: number | null;
  sourceMode: "github-rest+raw" | "raw+npm-fallback";
  manifestFound: "package.json" | "requirements.txt" | "none";
  rawManifestText: string | null;
  dependencies: DependencyItem[];
}

export interface VulnerabilityFinding {
  id: string;
  cve: string | null;
  packageName: string;
  installedVersion: string;
  fixedVersion: string | null;
  severity: Severity;
  summary: string;
  referenceUrl: string;
}

export interface CommunitySignal {
  objectId: string;
  title: string;
  url: string;
  author: string;
  points: number;
  comments: number;
  createdAt: string;
  category: "SECURITY_ALERT" | "RELEASE" | "DISCUSSION";
}

export interface DimensionScore {
  name: string;
  weightPct: number;
  score: number;
  verdict: "STRONG" | "MODERATE" | "AT_RISK";
  rationale: string;
}

export interface RemediationPatch {
  ecosystem: Ecosystem;
  upgradedPackagesCount: number;
  unfixableCount: number;
  cliCommand: string;
  unifiedDiff: string;
  patchedManifestText: string;
}

export interface AuditRunResult {
  runId: string;
  timestamp: string;
  targetRepo: string;
  overallScore: number;
  riskTier: "LOW_RISK" | "ELEVATED_RISK" | "HIGH_RISK" | "CRITICAL_RISK";
  executiveBrief: string;
  llmSynthesisUsed: boolean;
  auditHash: string;
  totalDurationMs: number;
  telemetry: RepoTelemetry;
  dimensions: DimensionScore[];
  vulnerabilities: VulnerabilityFinding[];
  signals: CommunitySignal[];
  remediation: RemediationPatch | null;
  agentTraces: AgentNodeTrace[];
}

export interface ManifestScanResult {
  runId: string;
  timestamp: string;
  ecosystem: Ecosystem;
  scannedCount: number;
  vulnerablePackagesCount: number;
  vulnerabilities: VulnerabilityFinding[];
  remediation: RemediationPatch;
  totalDurationMs: number;
  auditHash: string;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, { type: string; description: string }>;
    required?: string[];
  };
}
