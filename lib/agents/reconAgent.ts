import { withCache } from "../cache";
import type { DependencyItem, RepoTelemetry } from "../types";

export function cleanSemver(rawSpec: string): string | null {
  const trimmed = rawSpec.trim();
  if (!trimmed || trimmed === "*" || trimmed === "latest") return null;
  const m = trimmed.match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
  if (m) return m[1];
  const mShort = trimmed.match(/(\d+\.\d+)/);
  if (mShort) return `${mShort[1]}.0`;
  return null;
}

export function parsePackageJsonDeps(rawText: string): DependencyItem[] {
  const parsed = JSON.parse(rawText) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };

  const items: DependencyItem[] = [];
  const addBucket = (
    bucket: Record<string, string> | undefined,
    kind: "prod" | "dev"
  ) => {
    if (!bucket) return;
    for (const [name, spec] of Object.entries(bucket)) {
      const version = cleanSemver(String(spec));
      if (!version) continue;
      items.push({
        name,
        rawSpec: String(spec),
        version,
        ecosystem: "npm",
        kind,
      });
    }
  };

  addBucket(parsed.dependencies, "prod");
  addBucket(parsed.devDependencies, "dev");
  return items.slice(0, 40);
}

export function parseRequirementsTxtDeps(rawText: string): DependencyItem[] {
  const items: DependencyItem[] = [];
  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.split("#")[0]?.trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z0-9_.-]+)\s*(?:==|>=|~=)\s*([0-9]+\.[0-9]+(?:\.[0-9]+)?)/);
    if (!m) continue;
    const rawVer = m[2].split(".").length === 2 ? `${m[2]}.0` : m[2];
    items.push({
      name: m[1].toLowerCase(),
      rawSpec: line,
      version: rawVer,
      ecosystem: "PyPI",
      kind: "prod",
    });
  }
  return items.slice(0, 40);
}

export function parseRepoSlug(input: string): { owner: string; repo: string } {
  const cleaned = input
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  const parts = cleaned.split("/");
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    throw new Error("Provide a valid GitHub slug like owner/repo (e.g. expressjs/express)");
  }
  return { owner: parts[0], repo: parts[1] };
}

async function fetchRawManifest(
  owner: string,
  repo: string,
  branch: string
): Promise<{
  manifestFound: RepoTelemetry["manifestFound"];
  rawManifestText: string | null;
  dependencies: DependencyItem[];
}> {
  const pkgUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/package.json`;
  const pkgRes = await fetch(pkgUrl, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  }).catch(() => null);

  if (pkgRes && pkgRes.ok) {
    const rawText = await pkgRes.text();
    try {
      const deps = parsePackageJsonDeps(rawText);
      return { manifestFound: "package.json", rawManifestText: rawText, dependencies: deps };
    } catch {
      // Fallback below
    }
  }

  const reqUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/requirements.txt`;
  const reqRes = await fetch(reqUrl, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  }).catch(() => null);

  if (reqRes && reqRes.ok) {
    const rawText = await reqRes.text();
    return {
      manifestFound: "requirements.txt",
      rawManifestText: rawText,
      dependencies: parseRequirementsTxtDeps(rawText),
    };
  }

  return { manifestFound: "none", rawManifestText: null, dependencies: [] };
}

export async function runReconAgent(params: {
  repoSlug: string;
  extraManifestJson?: string;
}): Promise<{ telemetry: RepoTelemetry; fallbackUsed: boolean; toolCalls: string[] }> {
  const { owner, repo } = parseRepoSlug(params.repoSlug);
  const key = `recon:${owner}/${repo}`;

  const base = await withCache(key, 90_000, async () => {
    const toolCalls: string[] = [];
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "veripulse-ai-agent",
    };
    const ghToken = process.env.GITHUB_TOKEN?.trim();
    if (ghToken) headers.Authorization = `Bearer ${ghToken}`;

    let fallbackUsed = false;
    let defaultBranch = "HEAD";
    let description = "";
    let stars = 0;
    let forks = 0;
    let openIssues = 0;
    let licenseSpdx: string | null = null;
    let pushedAt: string | null = null;
    let archived = false;
    let topContributorsCount = 0;
    let topContributorSharePct: number | null = null;

    toolCalls.push(`GET https://api.github.com/repos/${owner}/${repo}`);
    const ghRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    }).catch(() => null);

    if (ghRes && ghRes.ok) {
      const json = (await ghRes.json()) as {
        description?: string;
        stargazers_count?: number;
        forks_count?: number;
        open_issues_count?: number;
        license?: { spdx_id?: string };
        default_branch?: string;
        pushed_at?: string;
        archived?: boolean;
      };
      defaultBranch = json.default_branch || "main";
      description = json.description || "";
      stars = Number(json.stargazers_count ?? 0);
      forks = Number(json.forks_count ?? 0);
      openIssues = Number(json.open_issues_count ?? 0);
      licenseSpdx = json.license?.spdx_id ?? null;
      pushedAt = json.pushed_at ?? null;
      archived = Boolean(json.archived);

      toolCalls.push(`GET https://api.github.com/repos/${owner}/${repo}/contributors`);
      const contribRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contributors?per_page=10`,
        { headers, signal: AbortSignal.timeout(8000), cache: "no-store" }
      ).catch(() => null);
      if (contribRes && contribRes.ok) {
        const contribs = (await contribRes.json()) as Array<{ contributions?: number }>;
        if (Array.isArray(contribs) && contribs.length > 0) {
          topContributorsCount = contribs.length;
          const sum = contribs.reduce((a, c) => a + Number(c.contributions ?? 0), 0);
          if (sum > 0) {
            topContributorSharePct = Number(
              ((Number(contribs[0]?.contributions ?? 0) / sum) * 100).toFixed(1)
            );
          }
        }
      }
    } else {
      // Circuit-breaker fallback: registry.npmjs.org + raw.githubusercontent.com
      fallbackUsed = true;
      toolCalls.push(`CircuitBreaker -> https://registry.npmjs.org/${repo}`);
      const npmRes = await fetch(`https://registry.npmjs.org/${encodeURIComponent(repo)}`, {
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      }).catch(() => null);
      if (npmRes && npmRes.ok) {
        const npmJson = (await npmRes.json()) as {
          description?: string;
          license?: string;
          time?: { modified?: string };
          maintainers?: unknown[];
        };
        description = npmJson.description || "";
        licenseSpdx = typeof npmJson.license === "string" ? npmJson.license : null;
        pushedAt = npmJson.time?.modified ?? null;
        topContributorsCount = Array.isArray(npmJson.maintainers)
          ? npmJson.maintainers.length
          : 0;
      }
    }

    toolCalls.push(`GET raw.githubusercontent.com/${owner}/${repo}/${defaultBranch}/package.json`);
    const manifest = await fetchRawManifest(owner, repo, defaultBranch);

    const telemetry: RepoTelemetry = {
      owner,
      repo,
      fullName: `${owner}/${repo}`,
      description: description || `Open-source repository ${owner}/${repo}`,
      stars,
      forks,
      openIssues,
      licenseSpdx,
      defaultBranch,
      pushedAt,
      archived,
      topContributorsCount,
      topContributorSharePct,
      sourceMode: fallbackUsed ? "raw+npm-fallback" : "github-rest+raw",
      manifestFound: manifest.manifestFound,
      rawManifestText: manifest.rawManifestText,
      dependencies: manifest.dependencies,
    };

    return { telemetry, fallbackUsed, toolCalls };
  });

  // Optional overlay manifest injection (for testing remediation diffs on live repos)
  if (params.extraManifestJson?.trim()) {
    try {
      const overlayDeps = parsePackageJsonDeps(params.extraManifestJson);
      if (overlayDeps.length > 0) {
        return {
          ...base,
          toolCalls: [...base.toolCalls, "Overlay: custom package.json lockfile applied"],
          telemetry: {
            ...base.telemetry,
            manifestFound: "package.json",
            rawManifestText: params.extraManifestJson,
            dependencies: overlayDeps,
          },
        };
      }
    } catch {
      // Ignore malformed overlay
    }
  }

  return base;
}
