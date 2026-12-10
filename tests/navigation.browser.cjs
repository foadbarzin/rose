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

    // Verify the live Jalali month range used by the dashboard.
    const mainScript = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
      .map(match => match[1]).find(source => source.includes("function jalaliGregorian")) || "";
    const namesNeeded = ["toPersianDigits","faDigits","jalaliLeap","jalaliGregorian","jalaliPartsFromDate","jalaliTextFromIso","isoTextFromDate","jalaliToIso","setDashboardDates"];
    const functionSource = namesNeeded.map(name => {
      const start = mainScript.indexOf("function " + name + "(");
      if (start < 0) throw new Error("Missing date function: " + name);
      const next = mainScript.slice(start + 1).search(/\n(?:function|async function|const) /);
      return mainScript.slice(start, next < 0 ? undefined : start + 1 + next);
    }).join("\n");
    await page.locator("body").evaluate(el => {
      const from=document.createElement("input");from.id="reportFrom";
      const to=document.createElement("input");to.id="reportTo";
      el.append(from,to);
    });
    const injected = "const $=id=>document.getElementById(id);\\n" + functionSource + "\ntry { const NativeDate=Date; window.Date=class extends NativeDate { constructor(...args){super(...(args.length?args:['2026-12-10T12:00:00Z']))} static now(){return NativeDate.parse('2026-12-10T12:00:00Z')} }; setDashboardDates('month'); window.__monthRange={from:jalaliToIso(document.getElementById('reportFrom').value),to:jalaliToIso(document.getElementById('reportTo').value)}; } catch(error) { window.__monthTestError=String(error.stack||error); }";
    await page.addScriptTag({content: injected});
    const monthTest = await page.evaluate(() => ({range:window.__monthRange,error:window.__monthTestError}));
    if (monthTest.error) throw new Error("Jalali browser test script failed: " + monthTest.error);
    if (monthTest.range?.from !== "2026-11-22" || monthTest.range?.to !== "2026-12-10") {
      throw new Error("Jalali month range incorrect: " + JSON.stringify(monthTest));
    }
    console.log("PASS Jalali month range:", monthTest.range.from, "to", monthTest.range.to);
    console.log("PASS all " + names.length + " menu navigation browser checks");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
