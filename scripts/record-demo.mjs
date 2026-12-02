import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { chromium } from "playwright-core";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3001";
const TMP_DIR = path.resolve("demo/tmp");
const OUT_MP4 = path.resolve("demo/veripulse-demo.mp4");

fs.mkdirSync(TMP_DIR, { recursive: true });

function generateWav(wavPath) {
  const narration =
    "Welcome to VeriPulse AI, an autonomous multi-agent supply-chain due-diligence platform built for the Zyrelyx Global AI Hackathon. " +
    "Instead of guessing security fixes with a static chatbot, VeriPulse orchestrates four specialized agents across a fault-isolated parallel DAG. " +
    "Here in the Multi-Agent Repo Studio, clicking Run inspects any GitHub repository. Stage one runs ReconAgent and PulseIntelAgent concurrently, parsing package manifests with automatic circuit-breaker fallback to npm if GitHub limits trigger, while mining live engineering discussions on Hacker News. " +
    "Next, let us test a legacy vulnerable lockfile preset on lodash. In under two seconds, VulnScannerAgent batch-queries Google OSV dot dev, surfaces critical prototype-pollution CVEs, and ArbiterSynthesizerAgent builds an exact unified remediation diff alongside an npm install command. " +
    "Switching to the Manifest Patch Lab, developers can audit both npm package JSON files and Python requirements files directly, producing patched manifests verified by real OSV version ranges. " +
    "Inside the MCP Tool Server tab, any external AI agent can invoke all four capabilities over standard JSON-RPC 2.0 at slash api slash mcp. " +
    "Finally, our Architecture view outlines fault isolation, semver ordering, and zero-key judge verification. Thank you for watching VeriPulse AI.";

  const psFile = path.join(TMP_DIR, "tts.ps1");
  const script = `
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 1
try { $synth.SelectVoice('Microsoft Zira Desktop') } catch {}
$synth.SetOutputToWaveFile('${wavPath.replace(/\\/g, "\\\\")}')
$synth.Speak('${narration.replace(/'/g, "''")}')
$synth.Dispose()
`;
  fs.writeFileSync(psFile, script, "utf8");
  execSync(`powershell -ExecutionPolicy Bypass -File "${psFile}"`, {
    stdio: "inherit",
  });
  const dur = execSync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${wavPath}"`,
    { encoding: "utf8" }
  ).trim();
  return Math.ceil(Number(dur) || 75);
}

async function main() {
  const wavPath = path.join(TMP_DIR, "narration.wav");
  const audioSec = generateWav(wavPath);
  console.log(`[DEMO] Narration duration: ${audioSec}s`);

  const browser = await chromium.launch({
    headless: true,
    executablePath:
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: {
      dir: TMP_DIR,
      size: { width: 1920, height: 1080 },
    },
  });

  const page = await context.newPage();
  const startedAt = Date.now();
  const waitUntilSec = async (sec) => {
    const rem = sec - (Date.now() - startedAt) / 1000;
    if (rem > 0) await page.waitForTimeout(rem * 1000);
  };

  await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("text=Multi-Agent DAG Execution Trace", { timeout: 30000 });

  await waitUntilSec(18);
  await page.click("button:has-text('lodash/lodash (Legacy Lockfile)')");
  await page.waitForSelector("text=Synthesized Auto-Remediation Patch", { timeout: 30000 });

  await waitUntilSec(28);
  await page.mouse.wheel(0, 340);

  await waitUntilSec(38);
  await page.mouse.wheel(0, -340);
  await page.click("button:has-text('Manifest Patch Lab')");
  await page.waitForSelector("text=Scan & Synthesize Patch Diff", { timeout: 15000 });
  await page.click("button:has-text('Scan & Synthesize Patch Diff')");
  await page.waitForSelector("text=Unified Remediation Diff", { timeout: 25000 });

  await waitUntilSec(52);
  await page.click("button:has-text('MCP Tool Server')");
  await page.waitForSelector("text=Execute MCP Tool", { timeout: 15000 });
  await page.click("button:has-text('Execute MCP Tool')");
  await page.waitForSelector("text=vulnerabilities", { timeout: 25000 });

  await waitUntilSec(64);
  await page.click("button:has-text('DAG & Reliability')");
  await page.waitForSelector("text=System Architecture", { timeout: 15000 });

  await waitUntilSec(audioSec + 1);

  const video = page.video();
  await context.close();
  await browser.close();

  const rawWebm = await video.path();
  execSync(
    `ffmpeg -y -i "${rawWebm}" -i "${wavPath}" -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest "${OUT_MP4}"`,
    { stdio: "inherit" }
  );

  console.log("[DEMO] Written:", OUT_MP4);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
