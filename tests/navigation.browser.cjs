const fs = require("node:fs");
const { chromium } = require("playwright");

(async () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  const start = html.indexOf("function showTab(name){");
  const end = html.indexOf("\nasync function refreshAll()", start);
  const delegatedStart = html.indexOf('document.addEventListener("click",event=>{');
  const delegatedEnd = html.indexOf("},true);", delegatedStart) + "},true);".length;
  if (start < 0 || end < 0 || delegatedStart < 0 || delegatedEnd < 10) {
    throw new Error("Cannot locate production navigation functions");
  }
  const showTabSource = html.slice(start, end);
  const delegatedNavigationSource = html.slice(delegatedStart, delegatedEnd);

  const fixture = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.setContent(fixture, { waitUntil: "domcontentloaded" });
    const initial = await page.evaluate(() => ({
      loginVisible: getComputedStyle(document.querySelector("#loginView")).display !== "none",
      appHidden: document.querySelector("#appView").classList.contains("hidden") &&
        getComputedStyle(document.querySelector("#appView")).display === "none"
    }));
    if (!initial.loginVisible || !initial.appHidden) {
      throw new Error("Login visibility failed: " + JSON.stringify(initial));
    }
    await page.locator("body").evaluate(el => el.classList.add("authenticated"));
    await page.locator("#appView").evaluate(el => el.classList.remove("hidden"));
    await page.addScriptTag({ content: showTabSource + "\n" + delegatedNavigationSource });

    const names = ["overview", "invoices", "customers", "commissions", "services",
      "doctors", "operators", "expenses", "users", "password"];
    for (const name of names) {
      const button = page.locator('.sidebar-nav .tab[data-tab="' + name + '"]');
      const groupName = await button.evaluate(el => el.closest(".nav-group")?.dataset.navGroup || null);
      if (groupName) {
        const group = page.locator('[data-nav-group="' + groupName + '"]');
        const isOpen = await group.evaluate(el => el.classList.contains("is-open"));
        if (!isOpen) await group.locator(".nav-group-toggle").click();
      }
      await button.click();
      const state = await page.evaluate((selected) => {
        const panels = [...document.querySelectorAll(".panel[id^=\"panel-\"]")];
        const visible = panels.filter(p =>
          !p.hidden && getComputedStyle(p).display !== "none" &&
          p.getClientRects().length > 0
        ).map(p => p.id);
        const target = document.getElementById("panel-" + selected);
        const nav = document.querySelector('.sidebar-nav .tab[data-tab="' + selected + '"]');
        return {
          visible,
          targetVisible: !!target && !target.hidden &&
            getComputedStyle(target).display !== "none" && target.getClientRects().length > 0,
          navActive: !!nav && nav.classList.contains("active"),
          heading: document.querySelector(".workspace .top h1")?.textContent.trim(),
          scrollY: window.scrollY,
          orphanDashboardCount: document.querySelectorAll(".workspace > .grid, .workspace > .card:not(.panel .card)").length
        };
      }, name);
      if (state.visible.length !== 1 || state.visible[0] !== "panel-" + name ||
          !state.targetVisible || !state.navActive || state.scrollY !== 0 || state.orphanDashboardCount !== 0) {
        throw new Error("Navigation failed for " + name + ": " + JSON.stringify(state));
      }
      console.log("PASS menu -> panel:", name);
    }

    console.log("PASS all " + names.length + " menu navigation browser checks");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
