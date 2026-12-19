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
  const p = await browser.newPage({
    deviceScaleFactor: 0.55,
    viewport: { width, height: 900 },
  });
  // Exercise both copy buttons without changing the system clipboard.
  await p.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.testCopy = text;
        },
      },
    }),
  );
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
  await p.screenshot({
    path: ".data/" + name + ".png",
    fullPage: true,
    mask: [p.locator("code")],
    maskColor: "#bcc5dd",
  });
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
  async function inspect(name) {
    await capture(a, name);
    await a.setViewportSize({ width: 375, height: 812 });
    await capture(a, name + "-mobile");
    await a.setViewportSize({ width: 1440, height: 900 });
  }
  await inspect("login");
  await a.goto(base + "/signup");
  await a.getByPlaceholder("Your full name").waitFor();
  await inspect("signup");
  await sign(a, "Harsh");
  await a.locator("[name=value]").waitFor();
  await inspect("onboard");
  await a.locator("[name=value]").fill("Orbit Design");
  await click(a, "Continue");
  await go(a, "Team Members");
  const code = await a.locator("code").innerText();
  await click(a, "Copy code");
  assert.ok(await a.evaluate((c) => window.testCopy === c, code));
  await inspect("team");
  a.once("dialog", (d) => d.accept());
  await click(a, "Regenerate");
  await a.waitForFunction(
    (old) => document.querySelector("code")?.textContent !== old,
    code,
  );
  const current = await a.locator("code").innerText();
  const m = await page(390);
  await sign(m, "Priya");
  await click(m, "Join workspace");
  await m.locator("[name=value]").fill(current);
  await click(m, "Continue");
  await m.getByText("Welcome, Priya").waitFor();
  await a.reload();
  await go(a, "New Meeting");
  await a.locator("#notes").fill("   ");
  await a.getByPlaceholder("e.g. Sprint planning").fill("Discovery");
  await click(a, "Analyze Meeting");
  await a.getByRole("alert").waitFor();
  await a.locator("#notes").fill("");
  await click(a, "Use Sample Notes");
  assert.equal(await a.getByRole("alert").count(), 0);
  await inspect("new");
  const pasted = await a.locator("#notes").inputValue();
  await a.locator("#notes").fill(pasted + "\nWe discussed capacity.");
  await click(a, "Analyze Meeting");
  await a.getByText("Review action items").waitFor();
  await a.getByText(/Rule-based fallback/).waitFor();
  await capture(a, "review");
  await a.setViewportSize({ width: 375, height: 812 });
  await capture(a, "review-mobile");
  await a.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await a.locator("input[type=checkbox]").count(), 5);
  await click(a, "Add task");
  await a.getByLabel("Remove task").last().click();
  await a.locator("input[type=checkbox]").last().uncheck();
  await a.getByText("4 of 5 selected").waitFor();
  await a.locator("input[type=checkbox]").last().check();
  const title = a.getByPlaceholder("What needs to happen?").first();
  await title.fill("Finish login API");
  await title.press("Enter");
  await a.getByText("Review action items").waitFor();
  await a.locator("fieldset textarea").first().fill("Check the login flow");
  await a.locator("fieldset input[type=date]").first().fill("2027-02-14");
  await a.locator("fieldset select").first().selectOption({ label: "Priya" });
  await click(a, "Approve and save");
  await a.getByText("Original meeting notes").waitFor();
  await a.getByText("Finish login API").waitFor();
  await click(a, "Copy summary");
  assert.ok(await a.evaluate(() => window.testCopy?.includes("beta")));
  await inspect("details");
  await go(a, "Meetings");
  await a.getByPlaceholder("Search meetings").fill("Sprint");
  await inspect("history");
  await a.locator(".line").first().click();
  await a.getByText("Original meeting notes").waitFor();
  await click(m, "Open navigation");
  await m.keyboard.press("Escape");
  await m.getByRole("button", { name: "Open navigation" }).waitFor();
  await click(m, "Open navigation");
  await click(m, "Sign out");
  await sign(m, "Priya", true);
  await m.getByText("Welcome, Priya").waitFor();
  await click(m, "Open navigation");
  await go(m, "My Tasks");
  await m.locator("article").first().waitFor();
  await m.getByText("Finish login API").waitFor();
  await capture(m, "mobile");
  await m.setViewportSize({ width: 1280, height: 850 });
  await capture(m, "mine");
  await m.setViewportSize({ width: 390, height: 900 });
  await m.getByLabel("Task status").first().selectOption("COMPLETED");
  await m.getByText("1/3 complete").waitFor();
  await m.reload();
  await m.getByText("1/3 complete").waitFor();
  await go(a, "Dashboard");
  await a.reload();
  await a.getByText("20%").waitFor();
  await inspect("dashboard");
  await go(a, "Task Board");
  await click(a, "New Task");
  await a.getByPlaceholder("What needs to happen?").fill("Manual follow-up");
  await a.locator("form").getByText("Create task").click();
  await a.getByText("Manual follow-up").click();
  await a
    .getByRole("dialog")
    .locator("fieldset select")
    .first()
    .selectOption({ label: "Priya" });
  await click(a, "Save changes");
  await a.getByText("Task saved").waitFor();
  await m.reload();
  await m.getByText("Manual follow-up").waitFor();
  await a.getByText("Manual follow-up").click();
  await a
    .getByRole("dialog")
    .locator("fieldset select")
    .first()
    .selectOption({ label: "Harsh" });
  await click(a, "Save changes");
  await a.getByRole("dialog").waitFor({ state: "hidden" });
  await m.reload();
  await m.getByText("1/3 complete").waitFor();
  assert.equal(await m.getByText("Manual follow-up").count(), 0);
  await a.getByText("Manual follow-up").click();
  await inspect("modal");
  await a.getByPlaceholder("Add a comment").fill("Reviewed");
  await click(a, "Send comment");
  await a.getByText("Reviewed", { exact: true }).waitFor();
  a.once("dialog", (d) => d.accept());
  await click(a, "Delete");
  await a.getByText("Task deleted").waitFor();
  await inspect("board");
  const csv = a.waitForEvent("download");
  await click(a, "CSV");
  assert.equal((await csv).suggestedFilename(), "actionflow.csv");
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
  // Expected negative HTTP responses are checked separately from the clean workflow.
  const n = await page(375);
  await n.goto(base + "/board");
  await n.getByText("Welcome back").waitFor();
  await sign(n, "Unknown", true);
  await n.getByText(/Incorrect email or password/).waitFor();
  await sign(n, "Harsh");
  await n.getByText(/already registered/).waitFor();
  await sign(n, "Taylor");
  await click(n, "Join workspace");
  await n.locator("[name=value]").fill("invalid");
  await click(n, "Continue");
  await n.getByText("Invalid invitation code").waitFor();
  await n.route("**/api/me", (route) => route.abort());
  await n.reload();
  await n.getByText(/Cannot reach ActionFlow/).waitFor();
  await n.unroute("**/api/me");
  await click(n, "Retry");
  await n.getByText("Set up your workspace").waitFor();
  const { default: jwt } =
    await import("../../backend/node_modules/jsonwebtoken/index.js");
  const expired = jwt.sign(
    { sub: "000000000000000000000000" },
    process.env.JWT_SECRET,
    { expiresIn: -10 },
  );
  await n.evaluate((token) => sessionStorage.setItem("token", token), expired);
  await n.reload();
  await n
    .getByText(/Session expired/)
    .first()
    .waitFor();
  await m.goto(base + "/team");
  await m.getByText("Welcome, Priya").waitFor();
  assert.equal(await m.getByText("Copy code").count(), 0);
  console.log(
    "Admin review edits, reassignment, copy handlers, CSV, invalid login, duplicate signup, invalid invite, whitespace, protected URLs, offline API recovery and expired JWT passed.",
  );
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
