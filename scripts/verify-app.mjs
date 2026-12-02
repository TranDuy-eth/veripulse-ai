import { chromium } from "playwright-core";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3001";

async function main() {
  const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json());
  console.log("[API] /api/health ->", health.status, "agents=", health.agents?.length);

  const manifestRes = await fetch(`${BASE_URL}/api/audit/manifest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ecosystem: "npm",
      manifestContent: JSON.stringify({
        dependencies: { lodash: "4.17.15", axios: "0.21.1", minimist: "1.2.5" },
      }),
    }),
  });
  if (!manifestRes.ok) throw new Error(`/api/audit/manifest HTTP ${manifestRes.status}`);
  const manifestJson = await manifestRes.json();
  console.log(
    `[API] /api/audit/manifest -> vulns=${manifestJson.vulnerabilities?.length}, upgraded=${manifestJson.remediation?.upgradedPackagesCount}`
  );
  if (!manifestJson.vulnerabilities?.length) {
    throw new Error("Expected OSV CVEs for legacy lodash/axios/minimist");
  }

  const repoRes = await fetch(`${BASE_URL}/api/audit/repo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repo: "expressjs/express" }),
  });
  if (!repoRes.ok) throw new Error(`/api/audit/repo HTTP ${repoRes.status}`);
  const repoJson = await repoRes.json();
  console.log(
    `[API] /api/audit/repo (expressjs/express) -> score=${repoJson.overallScore}, traces=${repoJson.agentTraces?.length}, signals=${repoJson.signals?.length}`
  );

  const mcpRes = await fetch(`${BASE_URL}/api/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "scan_manifest_osv",
        arguments: {
          ecosystem: "PyPI",
          manifestContent: "requests==2.19.1\nurllib3==1.24.1",
        },
      },
    }),
  });
  if (!mcpRes.ok) throw new Error(`/api/mcp HTTP ${mcpRes.status}`);
  const mcpJson = await mcpRes.json();
  console.log(
    `[API] /api/mcp (PyPI OSV scan) -> vulns=${mcpJson.result?.structuredContent?.vulnerabilities?.length}`
  );

  const browser = await chromium.launch({
    headless: true,
    executablePath:
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(`PAGEERROR: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`CONSOLE: ${m.text()}`);
  });

  await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("text=Multi-Agent DAG Execution Trace", { timeout: 30000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: "demo/tmp/verify-studio.png" });

  await page.click("button:has-text('Manifest Patch Lab')");
  await page.waitForSelector("text=Scan & Synthesize Patch Diff", { timeout: 15000 });
  await page.click("button:has-text('Scan & Synthesize Patch Diff')");
  await page.waitForSelector("text=Unified Remediation Diff", { timeout: 25000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "demo/tmp/verify-manifest.png" });

  await page.click("button:has-text('MCP Tool Server')");
  await page.waitForSelector("text=Execute MCP Tool", { timeout: 15000 });
  await page.click("button:has-text('Execute MCP Tool')");
  await page.waitForSelector("text=vulnerabilities", { timeout: 25000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "demo/tmp/verify-mcp.png" });

  await browser.close();

  if (errors.length > 0) {
    throw new Error(`Browser errors:\n${errors.join("\n")}`);
  }
  console.log("[VERIFY] All APIs & Playwright UI checks passed with 0 errors.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
