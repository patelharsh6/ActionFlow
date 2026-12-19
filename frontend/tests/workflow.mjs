import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const base = process.env.TEST_URL || "http://localhost:5173";
const errors = [];
mkdirSync(".data", { recursive: true });
async function page(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error")
      errors.push(m.text() + " " + m.location().url.split("?")[0]);
  });
  return p;
}
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const go = (p, name) =>
  p.getByRole("link", { name, exact: true }).first().click();
async function capture(p, name) {
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: ".data/" + name + ".png", fullPage: true });
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Overflow " + name,
  );
}
const password = randomUUID();
const email = (name) => name + password.slice(0, 8) + "@example.org";
async function sign(p, name, login = false) {
  await p.goto(base + (login ? "/login" : "/signup"));
  if (!login) await p.getByPlaceholder("Your full name").fill(name);
  await p.getByPlaceholder("you@company.com").fill(email(name));
  await p.locator("input[type=password]").fill(password);
  await click(p, login ? "Sign in" : "Create account");
}
try {
  const a = await page(1440);
  await a.goto(base);
  await a.getByText("Welcome back").waitFor();
  await capture(a, "login");
  await sign(a, "Harsh");
  await a.locator("[name=value]").fill("Orbit Design");
  await click(a, "Continue");
  await go(a, "Team Members");
  const code = await a.locator("code").innerText();
  const m = await page(390);
  await sign(m, "Priya");
  await click(m, "Join workspace");
  await m.locator("[name=value]").fill(code);
  await click(m, "Continue");
  await m.getByText("Welcome, Priya").waitFor();
  await a.reload();
  await go(a, "New Meeting");
  await click(a, "Use Sample Notes");
  await capture(a, "new");
  await click(a, "Analyze Meeting");
  await a.getByText("Review action items").waitFor();
  await capture(a, "review");
  await a.setViewportSize({ width: 375, height: 812 });
  await capture(a, "review-mobile");
  await a.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await a.locator("input[type=checkbox]").count(), 5);
  await a.locator("fieldset select").first().selectOption({ label: "Priya" });
  await click(a, "Approve and save");
  await a.getByText("Original meeting notes").waitFor();
  await click(m, "Open navigation");
  await click(m, "Sign out");
  await sign(m, "Priya", true);
  await m.getByText("Welcome, Priya").waitFor();
  await click(m, "Open navigation");
  await go(m, "My Tasks");
  await m.locator("article").first().waitFor();
  await capture(m, "mobile");
  await m.getByLabel("Task status").first().selectOption("COMPLETED");
  await m.getByText("1/3 complete").waitFor();
  await m.reload();
  await m.getByText("1/3 complete").waitFor();
  await go(a, "Dashboard");
  await a.reload();
  await a.getByText("20%").waitFor();
  await capture(a, "dashboard");
  await go(a, "Task Board");
  await click(a, "New Task");
  await a.getByPlaceholder("What needs to happen?").fill("Manual follow-up");
  await a.locator("form").getByText("Create task").click();
  await a.getByText("Manual follow-up").click();
  await a.getByPlaceholder("Add a comment").fill("Reviewed");
  await click(a, "Send comment");
  await a.getByText("Reviewed", { exact: true }).waitFor();
  a.once("dialog", (d) => d.accept());
  await click(a, "Delete");
  await a.getByText("Task deleted").waitFor();
  await capture(a, "board");
  await a.getByPlaceholder("Search tasks").fill("payment failure");
  assert.equal(await a.locator("article").count(), 1);
  await click(a, "Clear filters");
  await a.getByLabel("Filter by priority").selectOption("HIGH");
  const handle = await a.getByLabel("Drag task").boundingBox();
  const lane = await a.locator(".lane").nth(1).boundingBox();
  await a.mouse.move(handle.x + 5, handle.y + 5);
  await a.mouse.down();
  await a.mouse.move(lane.x + lane.width / 2, lane.y + 100, { steps: 16 });
  await a.locator(".lane.over").waitFor();
  await a.mouse.up();
  await a.locator(".lane").nth(1).locator("article").waitFor();
  await click(a, "Clear filters");
  await a.reload();
  await a
    .locator(".lane")
    .nth(1)
    .getByText(/payment failure/)
    .waitFor();
  const d = await page(1280);
  await d.goto(base);
  await click(d, "Try Demo");
  await d.getByText("Welcome, Harsh").waitFor();
  await capture(d, "demo");
  assert.deepEqual(errors, []);
  console.log(
    "Admin and mobile member workflow, persistence, manual task, comments, delete, demo, widths and console passed.",
  );
} catch (e) {
  console.error(e.message, errors);
  for (const [i, c] of browser.contexts().entries())
    for (const p of c.pages())
      await p.screenshot({ path: ".data/error" + i + ".png" });
  process.exitCode = 1;
} finally {
  await browser.close();
}
