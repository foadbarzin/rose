const fs = require("node:fs");
const http = require("node:http");
const { chromium } = require("playwright");

(async () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  if (!html.includes('document.addEventListener("click",event=>{')) {
    throw new Error("Production delegated navigation handler is missing");
  }

  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    // Run the complete production HTML and all its real inline scripts.
    await page.goto("http://127.0.0.1:" + address.port, { waitUntil: "domcontentloaded" });
    await page.locator("body").evaluate(el => el.classList.add("authenticated"));
    await page.locator("#appView").evaluate(el => el.classList.remove("hidden"));

    const names = ["overview", "invoices", "customers", "commissions", "services",
      "doctors", "operators", "expenses", "users", "password"];

    for (const name of names) {
      const button = page.locator('.sidebar-nav .tab[data-tab="' + name + '"]');
      const group = button.locator("xpath=ancestor::div[contains(@class,'nav-group')]");
      if (await group.count()) {
        const toggle = group.locator(":scope > .nav-group-toggle");
        if (!(await group.evaluate(el => el.classList.contains("is-open")))) await toggle.click();
        const submenu = group.locator(".nav-submenu");
        if (!(await submenu.isVisible()) ||
            await toggle.getAttribute("aria-expanded") !== "true" ||
            await submenu.getAttribute("aria-hidden") !== "false") {
          throw new Error("Desktop submenu did not open accessibly for " + name);
        }
      }
      await button.click();
      const state = await page.evaluate(selected => {
        const panels = [...document.querySelectorAll(".panel[id^='panel-']")];
        const visible = panels.filter(p => !p.hidden &&
          getComputedStyle(p).display !== "none" && p.getClientRects().length > 0
        ).map(p => p.id);
        const target = document.getElementById("panel-" + selected);
        const nav = document.querySelector('.sidebar-nav .tab[data-tab="' + selected + '"]');
        return {
          visible,
          targetVisible: !!target && !target.hidden &&
            getComputedStyle(target).display !== "none" && target.getClientRects().length > 0,
          navActive: !!nav && nav.classList.contains("active")
        };
      }, name);
      if (state.visible.length !== 1 || state.visible[0] !== "panel-" + name ||
          !state.targetVisible || !state.navActive) {
        throw new Error("Desktop navigation failed for " + name + ": " + JSON.stringify(state));
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    for (const groupName of ["registration", "definitions", "users"]) {
      const group = page.locator('[data-nav-group="' + groupName + '"]');
      const toggle = group.locator(":scope > .nav-group-toggle");
      await toggle.click();
      const popup = group.locator(".nav-submenu");
      if (!(await popup.isVisible()) ||
          await toggle.getAttribute("aria-expanded") !== "true" ||
          await popup.getAttribute("aria-hidden") !== "false") {
        throw new Error("Mobile submenu did not open accessibly for " + groupName);
      }
      const children = popup.locator(".tab[data-tab]");
      const count = await children.count();
      for (let i = 0; i < count; i++) {
        const child = children.nth(i);
        const selected = await child.getAttribute("data-tab");
        // Re-open the popup after each selection; mobile selection must close it.
        if (!(await group.evaluate(el => el.classList.contains("is-open")))) await toggle.click();
        await child.click();
        const state = await page.evaluate(({ selected, groupName }) => ({
          panelVisible: !!document.getElementById("panel-" + selected) &&
            !document.getElementById("panel-" + selected).hidden,
          groupClosed: !document.querySelector('[data-nav-group="' + groupName + '"]').classList.contains("is-open"),
          expanded: document.querySelector('[data-nav-group="' + groupName + '"] > .nav-group-toggle').getAttribute("aria-expanded"),
          submenuHidden: document.querySelector('[data-nav-group="' + groupName + '"] > .nav-submenu').getAttribute("aria-hidden")
        }), { selected, groupName });
        if (!state.panelVisible || !state.groupClosed || state.expanded !== "false" || state.submenuHidden !== "true") {
          throw new Error("Mobile navigation failed for " + groupName + "/" + selected + ": " + JSON.stringify(state));
        }
      }
    }

    const copyright = await page.locator(".mobile-powered-by").innerText();
    if (!copyright.includes("Copyright") || !copyright.includes("All rights reserved")) {
      throw new Error("Mobile copyright missing: " + copyright);
    }
    if (pageErrors.length) throw new Error("Production page JavaScript errors: " + pageErrors.join(" | "));
    console.log("PASS: full production scripts; 10 desktop destinations; every mobile submenu child; mobile copyright.");
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
