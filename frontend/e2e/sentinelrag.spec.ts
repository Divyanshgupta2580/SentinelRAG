import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "desktop-1920", width: 1920, height: 1080 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-1366", width: 1366, height: 768 },
  { name: "desktop-1280", width: 1280, height: 720 },
  { name: "tablet-1024", width: 1024, height: 768 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-320", width: 320, height: 568 },
];

test("full end-to-end SentinelRAG Ember workflow, 11-page screenshots, and responsive audit", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByText("SentinelRAG").first()).toBeVisible();
  await page.screenshot({ path: "../docs/ui/final/01-auth-desktop.png", fullPage: true });

  // Sign in as Analyst
  await page.getByRole("button", { name: /Sign In to Workspace/i }).click();
  await expect(page.getByRole("heading", { name: "Security Command Center" })).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/02-command-center-desktop.png", fullPage: true });
  await page.screenshot({ path: "../docs/assets/command-center.png", fullPage: true });

  // Knowledge Base: upload, inspect chunks, delete
  await page.getByRole("button", { name: /Knowledge Base/i }).click();
  await expect(page.getByRole("heading", { name: "Knowledge Base" })).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/04-knowledge-base-desktop.png", fullPage: true });

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "e2e-ember-policy.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# E2E Ember Policy\nE2E verification token is E2E-EMBER-888."),
  });
  await expect(page.getByText("e2e-ember-policy")).toBeVisible({ timeout: 10000 });
  const row = page.locator("tr", { hasText: "e2e-ember-policy" });
  await row.getByRole("button", { name: /Chunks/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: /Delete/i }).click();
  await expect(page.getByText("e2e-ember-policy")).toHaveCount(0, { timeout: 10000 });

  // AI Copilot: Advanced + Unanswerable + Citation modal
  await page.getByRole("button", { name: /AI Copilot/i }).click();
  await page.getByLabel("Copilot security question").fill("Which asset is tracked for CVE-2024-6387?");
  await page.getByRole("button", { name: /^Ask$/i }).click();
  await expect(page.getByText(/Verified Source Citations/i)).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: "../docs/ui/final/03-copilot-desktop.png", fullPage: true });
  await page.screenshot({ path: "../docs/assets/copilot.png", fullPage: true });

  await page.getByRole("button", { name: /\[C1\]/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Close citation drawer").click();

  await page.getByLabel("Copilot security question").fill("What is ApexCloud annual cyber insurance deductible?");
  await page.getByRole("button", { name: /^Ask$/i }).click();
  await expect(page.getByText(/Abstained/i)).toBeVisible({ timeout: 10000 });

  // Compliance Center
  await page.getByRole("button", { name: /Compliance Center/i }).click();
  await page.getByRole("button", { name: /Run NIST Assessment/i }).click();
  await expect(page.getByText("GV.OC-01")).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/05-compliance-desktop.png", fullPage: true });

  // Vulnerability Radar
  await page.getByRole("button", { name: /Vulnerability Radar/i }).click();
  await expect(page.getByText("CVE-2024-6387")).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/06-vulnerability-radar-desktop.png", fullPage: true });

  // Policy Intelligence
  await page.getByRole("button", { name: /Policy Intelligence/i }).click();
  await page.getByRole("button", { name: /Compare Policies/i }).click();
  await expect(page.getByText("Added Lines")).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/07-policy-intel-desktop.png", fullPage: true });

  // Remediations
  await page.getByRole("button", { name: "Remediations", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Remediation Workspace" })).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/08-remediations-desktop.png", fullPage: true });

  // RAG Eval Lab
  await page.getByRole("button", { name: /RAG Eval Lab/i }).click();
  await expect(page.getByText(/Latest Baseline vs Advanced Comparison/i)).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/09-eval-lab-desktop.png", fullPage: true });
  await page.screenshot({ path: "../docs/assets/eval-lab.png", fullPage: true });

  // Audit & PRUNE Monitor
  await page.getByRole("button", { name: /Audit & PRUNE/i }).click();
  await expect(page.getByText(/PRUNE Telemetry/i)).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/10-audit-prune-desktop.png", fullPage: true });

  // Settings
  await page.getByRole("button", { name: /Settings/i }).click();
  await expect(page.getByText(/Provider Configuration/i)).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/ui/final/11-settings-desktop.png", fullPage: true });

  // Responsive viewport checks (10 viewports: desktop, tablet, mobile down to 320px)
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `Horizontal overflow at ${vp.name}`).toBe(false);
    if (vp.name === "mobile-390") {
      await expect(page.getByLabel("Toggle navigation")).toBeVisible();
      await page.screenshot({ path: "../docs/ui/final/12-settings-mobile-390.png", fullPage: true });
      await page.getByLabel("Toggle navigation").click();
      await page.getByRole("button", { name: /Command Center/i }).click();
      await expect(page.getByRole("heading", { name: "Security Command Center" })).toBeVisible({ timeout: 10000 });
      await page.screenshot({ path: "../docs/ui/final/13-command-center-mobile-390.png", fullPage: true });
    }
  }

  expect(consoleErrors).toEqual([]);
});
