const fs = require("node:fs");
const { chromium } = require("playwright");

(async () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  const start = html.indexOf("function showTab(name){");
  const end = html.indexOf("\nasync function refreshAll()", start);
  if (start < 0 || end < 0) throw new Error("Cannot locate production showTab() function");
  const showTabSource = html.slice(start, end);

  const fixture = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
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
    await page.addScriptTag({ content: showTabSource + `
      document.querySelectorAll(".sidebar-nav .tab[data-tab]").forEach(button => {
        button.onclick = () => showTab(button.dataset.tab);
      });
    ` });

    const names = ["overview", "invoices", "customers", "commissions", "services",
      "doctors", "operators", "expenses", "users", "password"];
    for (const name of names) {
      const button = page.locator('.sidebar-nav .tab[data-tab="' + name + '"]');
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
    const dateStart = html.indexOf("function faDigits(");
    const dateEnd = html.indexOf("function initJalaliDatePickers(", dateStart);
    const dashboardStart = html.indexOf("let dashboardRangeMode=");
    const dashboardEnd = html.indexOf("async function loadDashboard(", dashboardStart);
    if (dateStart < 0 || dateEnd < 0 || dashboardStart < 0 || dashboardEnd < 0) {
      throw new Error("Cannot locate dashboard date calculation functions");
    }
    const dateLogic = html.slice(dateStart, dateEnd);
    const dashboardDateLogic = html.slice(dashboardStart, dashboardEnd);
    await page.addScriptTag({ content: `
      const $ = id => document.getElementById(id);
      const toPersianDigits = value => String(value).replace(/[0-9]/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
      ` + dateLogic + "\n" + dashboardDateLogic });
    const dateBounds = await page.evaluate(() => {
      document.getElementById("reportFrom").value = "";
      document.getElementById("reportTo").value = "";
      return dashboardBounds();
    });
    const dateCheck = await page.evaluate(bounds => ({
      from: jalaliTextFromIso(bounds.from),
      to: jalaliTextFromIso(bounds.to),
      ordered: bounds.from <= bounds.to
    }), dateBounds);
    if (!dateCheck.ordered || !dateCheck.from.endsWith("/۰۱") ||
        !/^\\d{4}-\\d{2}-\\d{2}$/.test(dateBounds.from) ||
        !/^\\d{4}-\\d{2}-\\d{2}$/.test(dateBounds.to)) {
      throw new Error("Dashboard did not initialize a valid current Jalali month: " + JSON.stringify(dateCheck));
    }
    console.log("PASS dashboard initializes non-empty current Jalali month bounds:", dateBounds.from, "to", dateBounds.to);
    const knownJalaliDate = await page.evaluate(() => jalaliToIso("۱۴۰۵/۰۹/۱۹"));
    if (knownJalaliDate !== "2026-12-10") {
      throw new Error("Jalali-to-Gregorian conversion failed for 1405/09/19: " + knownJalaliDate);
    }
    console.log("PASS Jalali calendar conversion 1405/09/19 -> 2026-12-10");

    console.log("PASS all " + names.length + " menu navigation browser checks");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
