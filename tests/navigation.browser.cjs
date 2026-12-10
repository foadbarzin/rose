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

    await page.setViewportSize({ width: 390, height: 844 });
    for (const groupName of ["registration", "definitions", "users"]) {
      const group = page.locator('[data-nav-group="' + groupName + '"]');
      await group.locator(".nav-group-toggle").click();
      const popup = group.locator(".nav-submenu");
      if (!(await popup.isVisible())) throw new Error("Mobile submenu did not open: " + groupName);
      const child = popup.locator(".tab[data-tab]").first();
      const target = await child.getAttribute("data-tab");
      await child.click();
      const mobileState = await page.evaluate(({ selected, groupName }) => ({
        panelVisible: !document.getElementById("panel-" + selected).hidden,
        groupClosed: !document.querySelector('[data-nav-group="' + groupName + '"]').classList.contains("is-open")
      }), { selected: target, groupName });
      if (!mobileState.panelVisible || !mobileState.groupClosed) {
        throw new Error("Mobile submenu navigation failed for " + groupName + ": " + JSON.stringify(mobileState));
      }
    }
    const mobileCopyright = await page.locator(".mobile-copyright").innerText();
    if (!mobileCopyright.includes("Copyright") || !mobileCopyright.includes("All rights reserved")) {
      throw new Error("Mobile copyright text is not visible: " + mobileCopyright);
    }
    console.log("PASS all desktop navigation checks and mobile submenu/copyright checks");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
