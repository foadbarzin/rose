import base64
import json
import re
import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
html = (root / "public" / "index.html").read_text(encoding="utf-8")
scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, flags=re.I | re.S)
assert scripts, "No inline JavaScript found in public/index.html"
with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as handle:
    handle.write("\n".join(scripts))
    path = handle.name
try:
    subprocess.run(["node", "--check", path], check=True)
finally:
    Path(path).unlink(missing_ok=True)

manifest = json.loads((root / "public" / "manifest.webmanifest").read_text(encoding="utf-8"))
assert manifest["name"] == "White Rose Clinic"
sw_path = root / "public" / "sw.js"
subprocess.run(["node", "--check", str(sw_path)], check=True)
sw = sw_path.read_text(encoding="utf-8")
assert 'url.pathname.startsWith("/api/")' in sw, "Private API responses must not be cached"

required_ids = ["loginView", "setupPanel", "setupBtn", "appView", "customerForm", "serviceForm", "doctorForm",
                "operatorForm", "invoiceForm", "expenseForm", "userForm", "passwordForm", "telegramSettingsForm", "telegramSetupBtn", "telegramReportBtn", "telegramStatusText", "discountRequestRows", "dataIds", "ambienceToggle"]
for element_id in required_ids:
    assert f'id="{element_id}"' in html, f"Missing UI element: {element_id}"
print("Frontend JavaScript syntax and core UI structure: OK")

assert "initJalaliDatePickers" in html, "Jalali date picker must be present"
assert "jalaliToIso" in html, "Jalali date conversion must be present"
assert 'type="date"' not in html, "Native Gregorian date inputs are not allowed"
assert "data:image/webp;base64," in html, "Official clinic logo must be embedded"

assert "toPersianDigits" in html, "Persian digit localization must be present"
assert "enablePersianDigits" in html, "Persian digit observer must be enabled"

# Navigation regression checks: every menu item must have a matching panel,
# and menu clicks must use the direct handler contract used by this UI.
nav_buttons = re.findall(r'<button class="tab[^"]*" data-tab="([^"]+)"', html)
panel_ids = re.findall(r'<(?:section|div) class="panel[^"]*" id="panel-([^"]+)"', html)
assert nav_buttons, "No sidebar navigation buttons found"
assert 'id="logoutBtn"' in html and 'id="mobileLogout"' not in html and 'id="sidebarLogout"' not in html, "Exactly one workspace-header logout action must remain"
assert "nav-submenu-heading" in html and "nav-submenu-close" in html, "Mobile submenu panels must have a title and close control"
assert len(nav_buttons) == len(set(nav_buttons)), "Duplicate sidebar navigation targets"
assert set(nav_buttons) == set(panel_ids), (
    f"Menu/panel mismatch: menu={sorted(nav_buttons)}, panels={sorted(panel_ids)}"
)
assert html.count('class="panel active"') == 1, "Exactly one workspace panel must be active initially"
assert "function bindNavigation(){" in html, "Direct navigation binder is missing"
assert 'toggle.addEventListener("click"' in html, "Group toggles must have direct click listeners"
assert 'button.addEventListener("click"' in html, "Menu items must have direct click listeners"
assert 'setNavGroupOpen(group,open)' in html, "Group open/close state must be synchronized"
assert "setNavGroupOpen(owner,false)" in html and "function isCompactNav()" in html, "Responsive submenu close and orientation logic must be present"
assert 'document.querySelectorAll(".panel[id^=\\"panel-\\"]")' in html, (
    "showTab must enumerate every application panel"
)
assert 'panel.style.setProperty("display",active?"block":"none","important")' in html, (
    "showTab must explicitly synchronize panel display state"
)
assert 'panel.hidden=!active' in html, (
    "showTab must synchronize the hidden accessibility state"
)
assert 'panel.classList.toggle("active",active)' in html, (
    "showTab must activate only the selected panel"
)
assert "// One delegated handler is registered before app initialization." not in html, (
    "Capture-phase delegated navigation handler must not return"
)
assert 'data-nav-group="registration"' in html and 'data-nav-group="definitions"' in html and 'data-nav-group="users"' in html, "All merged navigation groups must exist"
assert 'id="navigation-regression-v111"' in html, "Navigation regression CSS missing"
assert 'id="login-and-panel-visibility-fix"' in html, "Login visibility hardening CSS missing"
assert 'body:not(.authenticated) #appView{display:none!important' in html, "App must remain hidden before login"
assert '#appView.hidden,#loginView.hidden{display:none!important' in html, "Hidden views must not render"
print(f"Navigation regression checks: OK ({len(nav_buttons)} menu items mapped to panels)")

assert 'id="mExpenses"' in html, "Dashboard expense metric target must exist"

# Dashboard date range regression checks: controls must drive real filtered API calls.
for element_id in ["reportFrom", "reportTo", "dashboardStatus"]:
    assert f'id="{element_id}"' in html, f"Missing dashboard range control: {element_id}"
assert 'data-range="day"' in html and 'data-range="week"' in html and 'data-range="month"' in html and 'data-range="custom"' in html
assert 'document.querySelectorAll("[data-range]").forEach(b=>b.onclick=()=>setDashboardRange(b.dataset.range))' in html, "Dashboard range buttons must be wired"
assert 'const bounds=dashboardBounds(),params=new URLSearchParams(bounds)' in html, "Dashboard must request metrics for the selected date range"
assert 'api("/api/dashboard"+suffix)' in html, "Dashboard API must receive selected from/to dates"
assert 'api("/api/admin/commissions/doctors"+suffix)' in html and 'api("/api/admin/commissions/operators"+suffix)' in html, "Commission reports must use the same date range"
assert '$("dashboardRefresh").onclick=()=>refreshDashboard().catch(()=>{})' in html, "Refresh must reload dashboard metrics and surface errors"
assert 'data-month' in html and 'data-year' in html, "Jalali picker must allow direct month and year selection"
assert 'function setDashboardDates(mode)' in html and 'function dashboardBounds()' in html
assert 'updateBrandClock(){const now=new Date();$("headerTime")' in html, "Clock must not overwrite dashboard date-range labels"

# Recent invoice controls and branded print regression checks (v1.1.7).
assert 'id="recentInvoiceLimit"' in html, "Dashboard must expose the recent invoice count selector"
assert '<option value="10" selected>۱۰ فاکتور</option>' in html, "Recent invoices must default to 10"
assert 'wr_recent_invoice_limit' in html, "Recent invoice count preference must persist"
assert 'api("/api/invoices?limit="+limit)' in html, "Recent invoice count must control the API limit"
assert 'data-invoice-print="' in html and 'data-invoice-view="' in html, "Recent invoice rows need view and print actions"
assert 'async function printInvoice(id)' in html and 'function invoicePrintHtml(d)' in html, "Invoice print view must be implemented"
assert 'window.print()' in html and 'لوگوی رز سفید' in html, "Print view must include printing and the clinic logo"
assert 'invoice-actions' in html and 'invoice-print-and-ux-v115' in html, "Invoice actions and UI polish styles must be present"

# Dashboard data and copyright/version regression checks (v1.1.8).
assert "نسخه ۱.۴.۵ · تغییرات" in html, "Header version must match the 1.4.1 release notes"
assert '<strong>۱.۴.۵</strong>' in html, "Release dialog must show 1.4.1"
assert "for(let n=0;n<31;n++)" in html, "Jalali month start must be found by date traversal"
assert "پاسخ داشبورد ناقص است" in html and "دریافت اطلاعات ناموفق" in html, "Dashboard errors must not be silently shown as zero"
assert 'class="powered-by">Powered by <a href="https://t.me/FoadBarzin"' in html and '<strong>Foad Barzin</strong></a></div>' in html, "Clickable Powered by credit must remain visible in the sidebar"
assert ".powered-by{display:block!important" in html, "Powered by credit must remain visible on mobile"
assert 'class="mobile-powered-by"' in html and 'Powered by' in html and 'href="https://t.me/FoadBarzin"' in html, "Mobile creator credit must remain visible and clickable"
assert 'class="command-credit">Powered by Foad Barzin</small>' not in html, "Creator credit must not be placed under the mobile header title"
assert 'id="mobile-powered-by-v120"' in html, "Mobile creator credit positioning styles must be present"
assert 'Copyright © <span id="copyrightYear">2026</span> White Rose Clinic · All rights reserved · کلیه حقوق محفوظ است' in html and 'id="copyrightDate"' in html and 'href="https://t.me/FoadBarzin"' in html, "Copyright, live date and clickable creator link must be visible"
assert "تاریخ چاپ:" in html and 'Powered by <a href="https://t.me/FoadBarzin"' in html, "Printed invoices must include copyright, print date and clickable creator link"

# v1.1.9 approved logo and copyright regression checks.
assert "نسخه ۱.۴.۵ · تغییرات" in html, "Header version must match current release"
assert "data:image/webp;base64,UklGRpYFAABXRUJQVlA4IIoF" in html, "Verified gold line-art logo must be embedded"
assert "data:image/webp;base64,UklGRsoMAABXRUJQVlA4IL4M" in html, "Approved White Rose emblem must be embedded"
assert "White Rose Clinic · کلیه حقوق محفوظ است" in html and "تاریخ چاپ:" in html and 'href="https://t.me/FoadBarzin"' in html, "Copyright and clickable print creator link must remain present"

assert '<img class="command-logo" alt="نشان اصلی کلینیک رز سفید"' in html, "The approved logo must be visible in the command bar"
assert ".command-logo{width:48px" in html, "Command-bar logo must have responsive styling"

# v1.2.0: verify every embedded WebP is a complete, decodable RIFF/WebP payload.
payloads = re.findall(r"data:image/webp;base64,([A-Za-z0-9+/=]+)", html)
assert payloads, "Expected embedded WebP brand images"
for payload in payloads:
    decoded = base64.b64decode(payload, validate=True)
    assert decoded[:4] == b"RIFF" and decoded[8:12] == b"WEBP", "Embedded logo image is not a WebP file"
    assert int.from_bytes(decoded[4:8], "little") + 8 == len(decoded), "Embedded WebP payload is truncated"

# v1.2.0: missing Jalali range fields recover to the current month before API use.
assert 'if(!valid(fromValue)||!valid(toValue)){setDashboardDates(dashboardRangeMode||"month")' in html, "Dashboard must recover missing Jalali date values"
assert 'enablePersianDigits();setDashboardDates("month")' in html, "Jalali dates must be initialized after Persian digit localization"
assert 'href="https://t.me/FoadBarzin"' in html, "Creator footer link must open the requested Telegram profile"

assert "const normalize=v=>faDigits(v).replace" in html, "Dashboard date fields must normalize Persian/Arabic digits and direction marks"

assert "jalaliTextFromDate" not in html, "Jalali range setter must not call the undefined date formatter"
assert '$("reportTo").value=jalaliTextFromIso(isoTextFromDate(to))' in html, "Jalali end date must use the existing ISO-to-Jalali formatter"

assert "Intl.DateTimeFormat(\"en-u-ca-persian-nu-latn\"" in html, "Jalali conversion must use the Persian calendar formatter"
assert "function jalaliMonthLength(y,m){const start=jalaliGregorian(y,m,1)" in html, "Jalali month length must use the same calendar conversion"

assert html.count('href="https://t.me/FoadBarzin"') >= 3, "Footer, mobile and desktop creator names must all link to Telegram"

# White Rose Clinic 1.4.0 feature-panel coverage is included above.

# v1.4.1: portalled mobile menus must stay hidden on login and closed until selected.
assert 'id="mobile-navigation-auth-guard"' in html, "Mobile submenu auth guard CSS missing"
assert 'body:not(.authenticated)>.nav-submenu-portal{display:none!important' in html, "Portalled menus must never render on the login screen"
assert 'const closed=!group.classList.contains("is-open")' in html and 'submenu.hidden=closed' in html, "Closed submenu portals must initialize hidden"
assert 'if(open&&!document.body.classList.contains("authenticated"))open=false' in html, "Unauthenticated users must not open navigation groups"
assert 'async function enter(){document.querySelectorAll("#appView .sidebar-nav .nav-group").forEach(group=>setNavGroupOpen(group,false));' in html, "Stale menus must close before entering a new session"
assert "نسخه ۱.۴.۵ · تغییرات" in html and '<strong>۱.۴.۵</strong>' in html, "Header and release notes must match 1.4.1"

# v1.4.2 placement was superseded by the v1.4.3 dashboard-header layout.
assert 'id="connection"' in html and 'id="dashboardRefresh"' in html and 'id="logoutBtn"' in html, "Dashboard header actions must exist"
assert html.index('id="connection"') < html.index('id="dashboardRefresh"') < html.index('id="logoutBtn"'), "Refresh must be beside connection status in the top row"
# v1.4.3: unified inline SVG icon family and dashboard refresh placement.
assert 'id="unified-clinic-icon-system-v143"' in html, "Unified icon stylesheet missing"
assert 'id="unified-clinic-icon-renderer-v143"' in html, "Unified SVG icon renderer missing"
assert 'data-icon="home"' in html and 'data-icon="clipboard-list"' in html and 'data-icon="stethoscope"' in html, "Semantic navigation icons missing"
assert 'data-icon="wallet"' in html and 'data-icon="trending-up"' in html, "Dashboard KPI icons missing"
assert '#appView .sidebar-nav .tab:before{content:none!important;display:none!important}' in html, "Legacy pseudo-icons must be disabled"
assert html.index('id="connection"') < html.index('id="dashboardRefresh"') < html.index('id="logoutBtn"'), "Refresh must be beside connection status in the top row"
assert "نسخه ۱.۴.۵ · تغییرات" in html and '<strong>۱.۴.۵</strong>' in html, "Header and release notes must show 1.4.3"

# v1.4.5: Telegram manager reporting and protected webhook controls.
assert "telegramSetupBtn" in html and "telegramReportBtn" in html, "Telegram manager controls missing"
assert "/api/admin/telegram/setup" in html and "/api/admin/telegram/send-report" in html, "Telegram report API controls missing"

# v1.4.4: mobile UI locked to the user-provided reference screenshot.
assert 'id="reference-mobile-layout-v144"' in html, "Reference-matched mobile stylesheet missing"
assert 'class="dashboard-heading-icon"' in html and 'class="range-heading-icon"' in html, "Reference dashboard/report heading icons missing"
assert 'نسخه ۱.۴.۵ · تغییرات' in html and '<strong>۱.۴.۵</strong>' in html, "Release label must show 1.4.4"
assert '#appView .sidebar-nav>.tab,#appView .sidebar-nav>.nav-group' in html, "Five-item mobile dock styles missing"
assert '#appView .mobile-powered-by{display:block!important;position:static!important' in html, "Mobile copyright must sit inside the bottom navigation dock"
assert 'grid-template-columns:repeat(2,minmax(0,1fr))!important' in html, "Two-column mobile KPI layout missing"
