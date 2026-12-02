import { withCache } from "../cache";
import type { DependencyItem, Severity, VulnerabilityFinding } from "../types";

export function compareSemverDesc(a: string, b: string): number {
  const pa = a.split("-")[0].split(".").map((n) => Number(n) || 0);
  const pb = b.split("-")[0].split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function inferSeverity(rawSeverity?: Array<{ type?: string; score?: string }>, summary?: string): Severity {
  const sText = (summary || "").toLowerCase();
  const scoreStr = rawSeverity?.[0]?.score ?? "";
  // CVSS v3 vector often starts with CVSS:3.1/AV:... — check keywords as clean fallback
  if (/critical|remote code execution|rce|arbitrary code|prototype pollution.*critical/.test(sText)) {
    return "CRITICAL";
  }
  if (/prototype pollution|ssrf|command injection|deserialization|authentication bypass|high/.test(sText)) {
    return "HIGH";
  }
  if (/denial of service|redos|moderate|cross-site|csrf/.test(sText)) {
    return "MODERATE";
  }
  if (scoreStr.includes("/S:C/C:H/I:H/A:H")) return "CRITICAL";
  if (scoreStr.includes("/C:H/") || scoreStr.includes("/I:H/")) return "HIGH";
  return "MODERATE";
}

interface RawOsvVuln {
  id: string;
  aliases?: string[];
  summary?: string;
  details?: string;
  severity?: Array<{ type?: string; score?: string }>;
  affected?: Array<{
    package?: { name?: string; ecosystem?: string };
    ranges?: Array<{
      events?: Array<{ introduced?: string; fixed?: string }>;
    }>;
  }>;
  references?: Array<{ url?: string }>;
}

async function fetchOsvAdvisory(id: string): Promise<RawOsvVuln | null> {
  return withCache(`osv:vuln:${id}`, 300_000, async () => {
    const res = await fetch(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    }).catch(() => null);
    if (!res || !res.ok) return null;
    return (await res.json()) as RawOsvVuln;
  });
}

export async function runVulnScannerAgent(
  deps: DependencyItem[]
): Promise<{
  findings: VulnerabilityFinding[];
  toolCalls: string[];
}> {
  if (deps.length === 0) {
    return { findings: [], toolCalls: ["Skipped OSV scan (no pinned dependencies parsed)"] };
  }

  const batch = deps.slice(0, 40);
  const toolCalls = [`POST https://api.osv.dev/v1/querybatch (${batch.length} packages)`];

  const batchRes = await fetch("https://api.osv.dev/v1/querybatch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      queries: batch.map((d) => ({
        package: { name: d.name, ecosystem: d.ecosystem },
        version: d.version,
      })),
    }),
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });

  if (!batchRes.ok) {
    throw new Error(`OSV querybatch HTTP ${batchRes.status}`);
  }

  const batchJson = (await batchRes.json()) as {
    results?: Array<{ vulns?: Array<{ id: string }> }>;
  };

  const pairs: Array<{ dep: DependencyItem; vulnId: string }> = [];
  const uniqueVulnIds = new Set<string>();

  // Collect round-robin across every vulnerable dependency so all packages get advisory details
  const maxPerPackage = 5;
  (batchJson.results ?? []).forEach((entry, idx) => {
    const dep = batch[idx];
    const vulns = (entry.vulns ?? []).slice(0, maxPerPackage);
    for (const v of vulns) {
      if (v.id) {
        pairs.push({ dep, vulnId: v.id });
        if (uniqueVulnIds.size < 25) uniqueVulnIds.add(v.id);
      }
    }
  });

  if (uniqueVulnIds.size === 0) {
    return { findings: [], toolCalls };
  }

  const idsToFetch = Array.from(uniqueVulnIds);
  toolCalls.push(`GET https://api.osv.dev/v1/vulns/{id} x${idsToFetch.length} advisories`);

  const advisories = await Promise.all(idsToFetch.map((id) => fetchOsvAdvisory(id)));
  const advMap = new Map<string, RawOsvVuln>();
  advisories.forEach((adv, idx) => {
    if (adv) advMap.set(idsToFetch[idx], adv);
  });

  const findings: VulnerabilityFinding[] = [];
  const seenKey = new Set<string>();

  for (const { dep, vulnId } of pairs) {
    const adv = advMap.get(vulnId);
    if (!adv) continue;

    const dedupKey = `${dep.name}:${vulnId}`;
    if (seenKey.has(dedupKey)) continue;
    seenKey.add(dedupKey);

    const fixedCandidates: string[] = [];
    for (const aff of adv.affected ?? []) {
      const pkgName = aff.package?.name?.toLowerCase();
      if (pkgName && pkgName !== dep.name.toLowerCase()) continue;
      for (const range of aff.ranges ?? []) {
        for (const ev of range.events ?? []) {
          if (ev.fixed) fixedCandidates.push(ev.fixed);
        }
      }
    }

    fixedCandidates.sort(compareSemverDesc);
    const fixedVersion = fixedCandidates[0] ?? null;

    const cve =
      (adv.aliases ?? []).find((a) => a.startsWith("CVE-")) ?? null;

    const summary =
      adv.summary ||
      (adv.details ? adv.details.slice(0, 120) : "Known security advisory");

    findings.push({
      id: adv.id,
      cve,
      packageName: dep.name,
      installedVersion: dep.version,
      fixedVersion,
      severity: inferSeverity(adv.severity, summary),
      summary,
      referenceUrl: `https://osv.dev/vulnerability/${adv.id}`,
    });
  }

  const rank: Record<Severity, number> = {
    CRITICAL: 0,
    HIGH: 1,
    MODERATE: 2,
    LOW: 3,
  };
  findings.sort((a, b) => rank[a.severity] - rank[b.severity]);

  return { findings: findings.slice(0, 24), toolCalls };
}
