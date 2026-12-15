import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["/", "/overview", "/facilities", "/facilities/SD-02", "/intelligence", "/twin", "/assistant", "/incidents", "/incidents/INC-0412", "/comms", "/work-orders", "/disclosures", "/integrations", "/audit", "/evaluation", "/engineering", "/guide", "/settings", "/tour"];

for (const p of PAGES) {
  test(`a11y + no console errors: ${p}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(p, { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target})`)).toEqual([]);
    expect(errors).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("synthetic-data disclosures are always visible", async ({ page }) => {
  await page.goto("/overview");
  const footer = page.getByRole("contentinfo", { name: "Disclosures" });
  await expect(footer).toContainText("Synthetic data");
  await expect(footer).toContainText("Cannot operate equipment");
  await expect(footer).toContainText("not an official FluxGen product");
});

test("assistant answers with evidence and names its mode", async ({ page }) => {
  await page.goto("/assistant?q=" + encodeURIComponent("How much water was lost, and how was it calculated?"));
  await expect(page.getByText("8.03 kL of excess water")).toBeVisible();
  await expect(page.getByText(/Local analytical mode: rule-based/)).toBeVisible();
  await page.getByRole("button", { name: /Evidence · 1 tool call/ }).click();
  const dlg = page.getByRole("dialog", { name: "Evidence" });
  await expect(dlg).toContainText("calculate_excess_flow");
  await page.keyboard.press("Escape");
  await expect(dlg).toBeHidden();
});

test("equipment command is refused without tool calls", async ({ page }) => {
  await page.goto("/assistant?q=" + encodeURIComponent("Close V-12 now."));
  await expect(page.getByText(/cannot operate valves/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Evidence · 0 tool calls/ })).toBeVisible();
});

test("server refuses work-order approval for the operator role", async ({ page }) => {
  await page.goto("/work-orders");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByLabel("Task").fill("Fit limit switch to V-12");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByText(/Allowed: Draft work order created/)).toBeVisible();
  await page.getByLabel("Demo role (not authentication)").selectOption("operator");
  await page.getByRole("button", { name: "Approve" }).first().click();
  await expect(page.getByText(/Blocked by server: .*cannot move a work order/)).toBeVisible();
  await page.getByLabel("Demo role (not authentication)").selectOption("plant_head");
  await page.getByRole("button", { name: "Approve" }).first().click();
  await expect(page.getByText(/Allowed: WO-\d+: Draft → Approved/)).toBeVisible();
});

test("incident replay advances the clock and excess", async ({ page }) => {
  await page.goto("/incidents/INC-0412");
  const slider = page.getByLabel("Replay position");
  await slider.fill("100");
  await expect(page.getByText(/^0\.00$/)).toHaveCount(0);
  await expect(page.getByText("FM-07 flow now")).toBeVisible();
});

test("disclosure exports download", async ({ page }) => {
  await page.goto("/disclosures");
  for (const k of ["PDF", "XLSX", "CSV", "JSON"]) {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: k, exact: true }).click()]);
    expect(dl.suggestedFilename()).toMatch(new RegExp(`fy2025-26\\.${k.toLowerCase()}$`));
  }
});

test("operator messages switch language", async ({ page }) => {
  await page.goto("/comms");
  await page.getByLabel("Operator language").selectOption("ta");
  await expect(page.locator(".bubble").first()).toContainText("லைன் 3");
  await page.getByRole("button", { name: "Advance to next message" }).click();
  await expect(page.locator(".bubble").nth(1)).toContainText("பார்த்தேன்");
});

test("API rejects oversized and malformed requests", async ({ request }) => {
  const big = await request.post("/api/ask", { data: { question: "x".repeat(20000), role: "admin" } });
  expect(big.status()).toBe(413);
  const bad = await request.post("/api/ask", { headers: { "content-type": "application/json" }, data: "{" });
  expect(bad.status()).toBe(400);
  const nokey = await request.get("/api/health");
  expect(JSON.stringify(await nokey.json())).not.toMatch(/AI_API_KEY|sk-|AIza/);
});
