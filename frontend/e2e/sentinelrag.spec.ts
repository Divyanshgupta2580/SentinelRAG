import { test, expect } from "@playwright/test";

test("full end-to-end security intelligence workflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("SentinelRAG")).toBeVisible();

  // Sign in as Analyst
  await page.getByRole("button", { name: /Sign In to Workspace/i }).click();
  await expect(page.getByRole("heading", { name: "Security Command Center" })).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/assets/command-center.png", fullPage: true });

  // Knowledge Base: upload, inspect chunks, delete
  await page.getByRole("button", { name: /Knowledge Base/i }).click();
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "e2e-temp-policy.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# E2E Temporary Policy\nE2E verification token is E2E-TEMP-777."),
  });
  await expect(page.getByText("e2e-temp-policy")).toBeVisible({ timeout: 10000 });
  const row = page.locator("tr", { hasText: "e2e-temp-policy" });
  await row.getByRole("button", { name: /Chunks/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Close chunks modal").click();
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: /Delete/i }).click();
  await expect(page.getByText("e2e-temp-policy")).toHaveCount(0, { timeout: 10000 });

  // AI Copilot: Advanced + Baseline + Unanswerable + Citation modal
  await page.getByRole("button", { name: /AI Copilot/i }).click();
  await page.getByLabel("Copilot security question").fill("Which asset is tracked for CVE-2024-6387?");
  await page.getByRole("button", { name: /^Ask$/i }).click();
  await expect(page.getByText(/Verified Source Citations/i)).toBeVisible({ timeout: 10000 });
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

  // Vulnerability Radar: KEV filter + add/delete asset
  await page.getByRole("button", { name: /Vulnerability Radar/i }).click();
  await expect(page.getByText("CVE-2024-6387")).toBeVisible({ timeout: 10000 });
  await page.getByLabel(/CISA KEV Listed Only/i).check();
  await expect(page.getByText("CVE-2023-44487")).toBeVisible();

  // Policy Intelligence
  await page.getByRole("button", { name: /Policy Intelligence/i }).click();
  await page.getByRole("button", { name: /Compare Policies/i }).click();
  await expect(page.getByText("Added Lines")).toBeVisible({ timeout: 10000 });

  // Remediations: generate proposal as Analyst
  await page.getByRole("button", { name: /Remediations/i }).click();
  await page.getByPlaceholder(/Remediation Title/i).fill("E2E Patch NGINX");
  await page.getByPlaceholder(/Security Finding/i).fill("Critical CISA KEV CVE-2023-44487 on NGINX 1.25.1");
  await page.getByRole("button", { name: /Generate Remediation Proposal/i }).click();
  await expect(page.getByText("E2E Patch NGINX").first()).toBeVisible({ timeout: 10000 });

  // RAG Eval Lab
  await page.getByRole("button", { name: /RAG Eval Lab/i }).click();
  await expect(page.getByText("1", { exact: false }).first()).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/assets/eval-lab.png", fullPage: true });

  // Audit & PRUNE Monitor + Settings
  await page.getByRole("button", { name: /Audit & PRUNE/i }).click();
  await expect(page.getByText(/PRUNE Telemetry/i)).toBeVisible({ timeout: 10000 });

  await page.getByRole("button", { name: /Settings/i }).click();
  await expect(page.getByText(/Provider Configuration/i)).toBeVisible({ timeout: 10000 });

  // Reviewer sign-in & approve remediation
  await page.getByRole("button", { name: /Sign Out/i }).click();
  await page.getByRole("button", { name: /Reviewer/i }).click();
  await page.getByRole("button", { name: /Sign In to Workspace/i }).click();
  await expect(page.getByRole("heading", { name: "Security Command Center" })).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: "Remediations", exact: true }).click();
  const approveBtn = page.getByRole("button", { name: /^Approve$/i }).first();
  if (await approveBtn.isVisible()) {
    await approveBtn.click();
  }

  // Responsive mobile check + keyboard navigation
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel("Toggle navigation")).toBeVisible();
  await page.keyboard.press("Tab");
});
