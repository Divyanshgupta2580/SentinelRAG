import { test, expect } from "@playwright/test";

test("full end-to-end security intelligence workflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("SentinelRAG")).toBeVisible();

  // Sign in as Analyst
  await page.getByRole("button", { name: /Sign In to Workspace/i }).click();
  await expect(page.getByRole("heading", { name: "Security Command Center" })).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/assets/command-center.png", fullPage: true });

  // Navigate to AI Copilot and ask a question
  await page.getByRole("button", { name: /AI Copilot/i }).click();
  await page.getByLabel("Copilot security question").fill("Which asset is tracked for CVE-2024-6387?");
  await page.getByRole("button", { name: /^Ask$/i }).click();
  await expect(page.getByText(/Verified Source Citations/i)).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/assets/copilot.png", fullPage: true });

  // Click a citation to open modal
  await page.getByRole("button", { name: /\[C1\]/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Close citation drawer").click();

  // Navigate to Compliance Center and run NIST assessment
  await page.getByRole("button", { name: /Compliance Center/i }).click();
  await page.getByRole("button", { name: /Run NIST Assessment/i }).click();
  await expect(page.getByText("GV.OC-01")).toBeVisible({ timeout: 10000 });

  // Navigate to Vulnerability Radar
  await page.getByRole("button", { name: /Vulnerability Radar/i }).click();
  await expect(page.getByText("CVE-2024-6387")).toBeVisible({ timeout: 10000 });

  // Navigate to Policy Intelligence
  await page.getByRole("button", { name: /Policy Intelligence/i }).click();
  await page.getByRole("button", { name: /Compare Policies/i }).click();
  await expect(page.getByText("Added Lines")).toBeVisible({ timeout: 10000 });

  // Navigate to RAG Eval Lab
  await page.getByRole("button", { name: /RAG Eval Lab/i }).click();
  await expect(page.getByText("0.8143")).toBeVisible({ timeout: 10000 });
  await page.screenshot({ path: "../docs/assets/eval-lab.png", fullPage: true });

  // Navigate to Audit & PRUNE Monitor
  await page.getByRole("button", { name: /Audit & PRUNE/i }).click();
  await expect(page.getByText(/PRUNE Telemetry/i)).toBeVisible({ timeout: 10000 });

  // Responsive mobile check
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel("Toggle navigation")).toBeVisible();
});
