const fs = require("node:fs");
const http = require("node:http");
const { chromium } = require("playwright");

const html = fs.readFileSync("public/index.html", "utf8");
const sw = fs.readFileSync("public/sw.js", "utf8");
const manifest = fs.readFileSync("public/manifest.webmanifest", "utf8");
const icon = fs.readFileSync("public/icon.svg", "utf8");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function visible(locator) {
  return locator.evaluate(el => !el.hidden && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0);
}

async function runViewport(browser, width, height, mobile) {
  const server = http.createServer((req, res) => {
    if (req.url === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      return res.end(html);
    }
    if (req.url === "/sw.js") {
      res.writeHead(200, { "content-type": "application/javascript; charset=utf-8", "service-worker-allowed": "/" });
      return res.end(sw);
    }
    if (req.url === "/manifest.webmanifest") {
      res.writeHead(200, { "content-type": "application/manifest+json" });
      return res.end(manifest);
    }
    if (req.url === "/icon.svg") {
      res.writeHead(200, { "content-type": "image/svg+xml" });
      return res.end(icon);
    }
    if (req.url.startsWith("/api/")) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: true, data: [] }));
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await page.goto("http://127.0.0.1:" + server.address().port + "/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof showTab === "function" && typeof bindNavigation === "function");
    await page.evaluate(() => {
      me = { role: "admin", permissions: {}, display_name: "آزمون", must_change_password: false };
      document.body.classList.add("authenticated");
      document.querySelector("#appView").classList.remove("hidden");
      applyAccess();
      showTab("overview");
    });

    const groups = [
      { id: "registration", tabs: ["invoices", "customers"] },
      { id: "definitions", tabs: ["services", "doctors", "operators", "commissions"] },
      { id: "users", tabs: ["users", "password"] }
    ];
    const allTabs = ["overview", "invoices", "customers", "services", "doctors", "operators", "commissions", "expenses", "users", "password"];

    for (const groupData of groups) {
      const group = page.locator('.sidebar-nav .nav-group[data-nav-group="' + groupData.id + '"]');
      const toggle = group.locator(":scope > .nav-group-toggle");
      const submenu = group.locator(":scope > .nav-submenu");

      await toggle.click();
      assert(await group.evaluate(el => el.classList.contains("is-open")), "Group did not open: " + groupData.id);
      assert(await visible(submenu), "Submenu is not visible after opening: " + groupData.id);

      // Closing and reopening must be reliable on both pointer and touch layouts.
      await toggle.click();
      assert(!(await group.evaluate(el => el.classList.contains("is-open"))), "Group did not close: " + groupData.id);
      await toggle.click();
      assert(await visible(submenu), "Group did not reopen: " + groupData.id);

      for (const name of groupData.tabs) {
        // On mobile, selecting a page intentionally closes its submenu; reopen it before the next item.
        if (!(await group.evaluate(el => el.classList.contains("is-open")))) {
          await toggle.click();
          assert(await visible(submenu), "Submenu did not reopen before selecting " + name);
        }
        const item = group.locator('.tab[data-tab="' + name + '"]');
        await item.click();
        const state = await page.evaluate(selected => {
          const panels = [...document.querySelectorAll(".panel[id^=\"panel-\"]")];
          const visiblePanels = panels.filter(p => !p.hidden && getComputedStyle(p).display !== "none" && p.getClientRects().length > 0).map(p => p.id);
          const target = document.getElementById("panel-" + selected);
          const navItem = document.querySelector('.sidebar-nav .tab[data-tab="' + selected + '"]');
          return {
            visiblePanels,
            targetVisible: !!target && !target.hidden && getComputedStyle(target).display !== "none" && target.getClientRects().length > 0,
            active: !!navItem && navItem.classList.contains("active"),
            submenuHidden: document.querySelector('.nav-group[data-nav-group="' + selectedGroupFor(selected) + '"] .nav-submenu')?.hidden
          };
          function selectedGroupFor(tab) {
            if (["invoices", "customers"].includes(tab)) return "registration";
            if (["services", "doctors", "operators", "commissions"].includes(tab)) return "definitions";
            return "users";
          }
        }, name);
        assert(state.visiblePanels.length === 1 && state.visiblePanels[0] === "panel-" + name, "Wrong visible panel for " + name + ": " + JSON.stringify(state.visiblePanels));
        assert(state.targetVisible && state.active, "Selected menu did not activate its panel: " + name);
        if (mobile) assert(state.submenuHidden, "Mobile submenu did not close after selection: " + name);
        else assert(!state.submenuHidden, "Desktop submenu unexpectedly closed after selection: " + name);
      }
    }

    const expenses = page.locator('.sidebar-nav .tab[data-tab="expenses"]');
    await expenses.click();
    const expenseState = await page.evaluate(() => ({
      visible: [...document.querySelectorAll(".panel[id^=\"panel-\"]")].filter(p => !p.hidden && getComputedStyle(p).display !== "none" && p.getClientRects().length > 0).map(p => p.id),
      active: document.querySelector('.sidebar-nav .tab[data-tab="expenses"]').classList.contains("active")
    }));
    assert(expenseState.visible.length === 1 && expenseState.visible[0] === "panel-expenses" && expenseState.active, "Standalone expenses menu failed");

    assert(pageErrors.length === 0, "Browser JavaScript errors: " + pageErrors.join(" | "));
    console.log("PASS navigation groups and all 10 pages at " + width + "px (" + (mobile ? "mobile" : "desktop") + ")");
  } finally {
    await page.close();
    await new Promise(resolve => server.close(resolve));
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    await runViewport(browser, 1440, 1000, false);
    await runViewport(browser, 390, 844, true);
    console.log("PASS all grouped navigation browser tests");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
