const fs = require("node:fs");
const http = require("node:http");
const { chromium } = require("playwright");

(async () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(html);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.goto("http://127.0.0.1:" + port + "/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof window.jalaliToIso === "function" && document.querySelector("#reportFrom")?.value);
    await page.waitForFunction(() => [...document.querySelectorAll(".brand-logo,.command-logo,.login-brand img")].every(img => img.complete && img.naturalWidth > 0));
    const result = await page.evaluate(() => {
      document.body.classList.add("authenticated");
      document.querySelector("#appView").classList.remove("hidden");
      const from = document.querySelector("#reportFrom");
      const to = document.querySelector("#reportTo");
      from.value = "\u200e۱۴۰۵/۰۹/۱۷\u200e";
      to.value = "۱۴۰۵/۰۹/۱۹";
      const normalized = dashboardBounds();
      from.value = "";
      to.value = "";
      const fallback = dashboardBounds();
      const credit = document.querySelector(".mobile-powered-by");
      const rect = credit.getBoundingClientRect();
      return {
        normalized, fallback,
        logos: [...document.querySelectorAll(".brand-logo,.command-logo,.login-brand img")].map(x => x.naturalWidth),
        headerCredit: !!document.querySelector(".command-credit"),
        mobileCredit: getComputedStyle(credit).display !== "none" && rect.width > 0 && rect.top > innerHeight / 2,
        copyright: !!document.querySelector("footer.app-copyright"),
        mobileCreditLink: credit.querySelector("a")?.href,
        sidebarCreditLink: document.querySelector(".powered-by a")?.href,
        footerCreditLink: document.querySelector(".app-copyright a.creator-link")?.href
      };
    });
    if (result.normalized.from !== "2026-12-08" || result.normalized.to !== "2026-12-10") {
      throw new Error("Jalali normalization failed: " + JSON.stringify(result.normalized));
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(result.fallback.from) || !/^\d{4}-\d{2}-\d{2}$/.test(result.fallback.to)) {
      throw new Error("Empty date fallback failed: " + JSON.stringify(result.fallback));
    }
    if (!result.logos.length || result.logos.some(width => width <= 0)) throw new Error("Logo load failed: " + JSON.stringify(result.logos));
    if (result.headerCredit || !result.mobileCredit || !result.copyright || !result.mobileCreditLink?.startsWith("https://t.me/FoadBarzin") || !result.sidebarCreditLink?.startsWith("https://t.me/FoadBarzin") || !result.footerCreditLink?.startsWith("https://t.me/FoadBarzin")) {
      throw new Error("Mobile credit/copyright layout failed: " + JSON.stringify(result));
    }
    await page.evaluate(() => {
      window.__creditClicked = false;
      document.querySelector(".mobile-powered-by a").addEventListener("click", event => {
        event.preventDefault();
        window.__creditClicked = true;
      }, { once: true });
    });
    await page.locator(".mobile-powered-by a").click();
    if (!(await page.evaluate(() => window.__creditClicked))) {
      throw new Error("Mobile creator Telegram link did not receive a click");
    }
    const menu = await page.evaluate(() => ({
      copyright: document.querySelector(".app-copyright")?.textContent || "",
      registrationChildren: [...document.querySelector('[data-nav-group="registration"] .nav-submenu').querySelectorAll("[data-tab]")].map(x => x.dataset.tab),
      definitionChildren: [...document.querySelector('[data-nav-group="definitions"] .nav-submenu').querySelectorAll("[data-tab]")].map(x => x.dataset.tab),
      userChildren: [...document.querySelector('[data-nav-group="users"] .nav-submenu').querySelectorAll("[data-tab]")].map(x => x.dataset.tab),
      mobileLogout: !!document.querySelector("#mobileLogout .nav-ico"),
      desktopLogout: !!document.querySelector("#sidebarLogout .logout-icon")
    }));
    if (!menu.copyright.includes("Copyright") || !menu.copyright.includes("All rights reserved")) throw new Error("Copyright wording missing");
    if (menu.registrationChildren.join(",") !== "invoices,customers") throw new Error("Registration menu hierarchy failed: " + JSON.stringify(menu));
    if (menu.definitionChildren.join(",") !== "services,doctors,operators,commissions") throw new Error("Definitions menu hierarchy failed: " + JSON.stringify(menu));
    if (menu.userChildren.join(",") !== "users,password") throw new Error("Users menu hierarchy failed: " + JSON.stringify(menu));
    if (!menu.mobileLogout || !menu.desktopLogout) throw new Error("Logout icon missing: " + JSON.stringify(menu));
    await page.locator('[data-nav-group="definitions"] > .nav-group-toggle').click();
    if (!(await page.locator('[data-nav-group="definitions"]').evaluate(el => el.classList.contains("is-open")))) throw new Error("Definitions submenu did not open");
    await page.locator('[data-nav-group="definitions"] [data-tab="doctors"]').click();
    if (!(await page.locator("#panel-doctors").evaluate(el => el.classList.contains("active")))) throw new Error("Nested doctors navigation failed");
    console.log("PASS logo loading, Jalali date normalization/defaults and mobile creator credit");
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exit(1); });
