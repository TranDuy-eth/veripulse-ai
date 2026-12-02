import type {
  CommunitySignal,
  DimensionScore,
  Ecosystem,
  RemediationPatch,
  RepoTelemetry,
  VulnerabilityFinding,
} from "../types";
import { compareSemverDesc } from "./vulnAgent";

export function buildRemediationPatch(params: {
  ecosystem: Ecosystem;
  rawManifestText: string;
  findings: VulnerabilityFinding[];
}): RemediationPatch {
  const { ecosystem, rawManifestText, findings } = params;

  // Compute highest required fixed version per vulnerable package
  const upgradeMap = new Map<string, { from: string; to: string }>();
  let unfixableCount = 0;

  for (const f of findings) {
    if (!f.fixedVersion) {
      unfixableCount++;
      continue;
    }
    const existing = upgradeMap.get(f.packageName);
    if (!existing) {
      upgradeMap.set(f.packageName, {
        from: f.installedVersion,
        to: f.fixedVersion,
      });
    } else if (compareSemverDesc(f.fixedVersion, existing.to) < 0) {
      // fixedVersion is newer than existing.to
      upgradeMap.set(f.packageName, {
        from: f.installedVersion,
        to: f.fixedVersion,
      });
    }
  }

  if (upgradeMap.size === 0) {
    return {
      ecosystem,
      upgradedPackagesCount: 0,
      unfixableCount,
      cliCommand: "# No automated upgrades required",
      unifiedDiff: "# All scanned dependencies match clean OSV status.",
      patchedManifestText: rawManifestText,
    };
  }

  if (ecosystem === "npm") {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawManifestText) as Record<string, unknown>;
    } catch {
      parsed = {};
    }

    const oldLines = JSON.stringify(parsed, null, 2).split("\n");
    const patched = JSON.parse(JSON.stringify(parsed)) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    const diffLines: string[] = [
      "--- a/package.json",
      "+++ b/package.json",
    ];

    for (const [pkg, { to }] of upgradeMap.entries()) {
      if (patched.dependencies && pkg in patched.dependencies) {
        patched.dependencies[pkg] = `^${to}`;
      }
      if (patched.devDependencies && pkg in patched.devDependencies) {
        patched.devDependencies[pkg] = `^${to}`;
      }
    }

    const newStr = JSON.stringify(patched, null, 2);
    const newLines = newStr.split("\n");

    const maxLen = Math.max(oldLines.length, newLines.length);
    for (let i = 0; i < maxLen; i++) {
      const a = oldLines[i];
      const b = newLines[i];
      if (a !== b) {
        if (a !== undefined) diffLines.push(`- ${a}`);
        if (b !== undefined) diffLines.push(`+ ${b}`);
      }
    }

    const cliCommand = `npm install ${Array.from(upgradeMap.entries())
      .map(([pkg, { to }]) => `${pkg}@^${to}`)
      .join(" ")}`;

    return {
      ecosystem,
      upgradedPackagesCount: upgradeMap.size,
      unfixableCount,
      cliCommand,
      unifiedDiff: diffLines.join("\n"),
      patchedManifestText: newStr,
    };
  }

  // PyPI requirements.txt remediation
  const oldLines = rawManifestText.split(/\r?\n/);
  const diffLines: string[] = [
    "--- a/requirements.txt",
    "+++ b/requirements.txt",
  ];
  const newLines = oldLines.map((line) => {
    const trimmed = line.split("#")[0]?.trim();
    const m = trimmed?.match(/^([A-Za-z0-9_.-]+)\s*(?:==|>=|~=)/);
    if (m) {
      const pkgLower = m[1].toLowerCase();
      const upg = upgradeMap.get(pkgLower);
      if (upg) {
        const nextLine = `${m[1]}>=${upg.to}`;
        diffLines.push(`- ${line}`);
        diffLines.push(`+ ${nextLine}`);
        return nextLine;
      }
    }
    return line;
  });

  const cliCommand = `pip install --upgrade ${Array.from(upgradeMap.entries())
    .map(([pkg, { to }]) => `"${pkg}>=${to}"`)
    .join(" ")}`;

  return {
    ecosystem,
    upgradedPackagesCount: upgradeMap.size,
    unfixableCount,
    cliCommand,
    unifiedDiff: diffLines.join("\n"),
    patchedManifestText: newLines.join("\n"),
  };
}

export async function runArbiterAgent(params: {
  telemetry: RepoTelemetry;
  findings: VulnerabilityFinding[];
  signals: CommunitySignal[];
  geminiApiKey?: string;
}): Promise<{
  overallScore: number;
  riskTier: "LOW_RISK" | "ELEVATED_RISK" | "HIGH_RISK" | "CRITICAL_RISK";
  dimensions: DimensionScore[];
  remediation: RemediationPatch | null;
  executiveBrief: string;
  llmSynthesisUsed: boolean;
  toolCalls: string[];
}> {
  const { telemetry, findings, signals } = params;
  const toolCalls: string[] = ["Deterministic 4-Pillar Risk Scoring & Patch Synthesizer"];

  // 1. Supply-Chain & CVE Security (40%)
  const critCount = findings.filter((f) => f.severity === "CRITICAL").length;
  const highCount = findings.filter((f) => f.severity === "HIGH").length;
  const modCount = findings.filter((f) => f.severity === "MODERATE").length;
  const vulnScore = Math.max(
    5,
    Math.min(100, 100 - critCount * 28 - highCount * 16 - modCount * 7)
  );

  // 2. Maintainer Velocity & Bus Factor (25%)
  let daysSincePush = 30;
  if (telemetry.pushedAt) {
    const pushedMs = Date.parse(telemetry.pushedAt);
    if (Number.isFinite(pushedMs)) {
      daysSincePush = Math.max(0, (Date.now() - pushedMs) / 86_400_000);
    }
  }
  const busFactorPenalty =
    telemetry.topContributorSharePct !== null && telemetry.topContributorSharePct > 75
      ? 18
      : telemetry.topContributorSharePct !== null && telemetry.topContributorSharePct > 55
      ? 8
      : 0;
  const velocityScore = Math.max(
    10,
    Math.min(
      100,
      Math.round(
        (telemetry.archived ? 20 : 92) -
          Math.min(40, daysSincePush / 9) -
          busFactorPenalty +
          Math.min(8, telemetry.topContributorsCount)
      )
    )
  );

  // 3. License & Governance Compliance (15%)
  const lic = (telemetry.licenseSpdx || "").toUpperCase();
  let licenseScore = 65;
  let licenseNote = "No SPDX license detected — manual IP audit needed before SaaS embedding.";
  if (/^(MIT|APACHE-2\.0|BSD-2-CLAUSE|BSD-3-CLAUSE|ISC|0BSD)$/.test(lic)) {
    licenseScore = 98;
    licenseNote = `Permissive ${telemetry.licenseSpdx} license verified — commercial SaaS safe.`;
  } else if (/AGPL|GPL/.test(lic)) {
    licenseScore = 45;
    licenseNote = `Copyleft license (${telemetry.licenseSpdx}) detected — review commercial redistribution scope.`;
  } else if (lic && lic !== "NOASSERTION") {
    licenseScore = 82;
    licenseNote = `SPDX license ${telemetry.licenseSpdx} detected.`;
  }

  // 4. Operational & Community Signal (20%)
  const secSignals = signals.filter((s) => s.category === "SECURITY_ALERT").length;
  const totalEngagement = signals.reduce((a, s) => a + s.points + s.comments, 0);
  const opsScore = Math.max(
    25,
    Math.min(
      100,
      78 + Math.min(18, Math.round(totalEngagement / 40)) - secSignals * 10
    )
  );

  const overallScore = Math.round(
    vulnScore * 0.4 + velocityScore * 0.25 + licenseScore * 0.15 + opsScore * 0.2
  );

  const riskTier =
    critCount > 0 || overallScore < 45
      ? "CRITICAL_RISK"
      : overallScore < 65
      ? "HIGH_RISK"
      : overallScore < 82
      ? "ELEVATED_RISK"
      : "LOW_RISK";

  const verdictOf = (s: number): DimensionScore["verdict"] =>
    s >= 80 ? "STRONG" : s >= 55 ? "MODERATE" : "AT_RISK";

  const dimensions: DimensionScore[] = [
    {
      name: "Supply-Chain & CVE Security",
      weightPct: 40,
      score: vulnScore,
      verdict: verdictOf(vulnScore),
      rationale:
        findings.length === 0
          ? `Scanned ${telemetry.dependencies.length} dependencies via OSV.dev with 0 known CVEs.`
          : `Detected ${findings.length} OSV advisory hit(s) (${critCount} critical, ${highCount} high, ${modCount} moderate).`,
    },
    {
      name: "Maintainer Velocity & Bus Factor",
      weightPct: 25,
      score: velocityScore,
      verdict: verdictOf(velocityScore),
      rationale: `${telemetry.stars.toLocaleString("en-US")} GitHub stars · ${Math.round(daysSincePush)}d since last push · ${telemetry.topContributorsCount} top contributors monitored.`,
    },
    {
      name: "License & SaaS Governance",
      weightPct: 15,
      score: licenseScore,
      verdict: verdictOf(licenseScore),
      rationale: licenseNote,
    },
    {
      name: "Operational & Community Signal",
      weightPct: 20,
      score: opsScore,
      verdict: verdictOf(opsScore),
      rationale: `${signals.length} live engineering discussions indexed (${secSignals} security-tagged thread(s)).`,
    },
  ];

  const ecosystem: Ecosystem =
    telemetry.manifestFound === "requirements.txt" ? "PyPI" : "npm";
  const remediation =
    telemetry.rawManifestText && telemetry.dependencies.length > 0
      ? buildRemediationPatch({
          ecosystem,
          rawManifestText: telemetry.rawManifestText,
          findings,
        })
      : null;

  let executiveBrief = `${telemetry.fullName} scored ${overallScore}/100 (${riskTier.replace(
    "_",
    " "
  )}) across ${telemetry.dependencies.length} inspected ${ecosystem} dependencies and ${signals.length} live engineering discussions. ${
    remediation && remediation.upgradedPackagesCount > 0
      ? `ArbiterSynthesizerAgent generated a minimal unified diff upgrading ${remediation.upgradedPackagesCount} vulnerable package(s) to OSV-verified patched releases.`
      : "No vulnerable packages requiring automated manifest upgrades were detected in the inspected manifest."
  }`;

  // Optional BYOK Gemini 2.5 Flash executive synthesis
  let llmSynthesisUsed = false;
  const activeGeminiKey =
    params.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (activeGeminiKey) {
    try {
      toolCalls.push("POST generativelanguage.googleapis.com (gemini-2.5-flash BYOK Synthesis)");
      const gemRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          activeGeminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `As a principal AppSec architect, write a crisp 3-sentence engineering risk assessment for ${telemetry.fullName} (Score ${overallScore}/100, License ${telemetry.licenseSpdx ?? "Unknown"}, CVEs found: ${findings
                      .slice(0, 5)
                      .map((f) => `${f.packageName}@${f.installedVersion}->${f.fixedVersion ?? "none"} (${f.cve || f.id})`)
                      .join("; ") || "None"}).`,
                  },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(9000),
        }
      );
      if (gemRes.ok) {
        const gemJson = (await gemRes.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const aiText = gemJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (aiText) {
          executiveBrief = aiText;
          llmSynthesisUsed = true;
        }
      }
    } catch {
      // Fallback cleanly to deterministic brief
    }
  }

  return {
    overallScore,
    riskTier,
    dimensions,
    remediation,
    executiveBrief,
    llmSynthesisUsed,
    toolCalls,
  };
}
