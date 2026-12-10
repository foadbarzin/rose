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
                "operatorForm", "invoiceForm", "expenseForm", "userForm", "passwordForm"]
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
assert len(nav_buttons) == len(set(nav_buttons)), "Duplicate sidebar navigation targets"
assert set(nav_buttons) == set(panel_ids), (
    f"Menu/panel mismatch: menu={sorted(nav_buttons)}, panels={sorted(panel_ids)}"
)
assert html.count('class="panel active"') == 1, "Exactly one workspace panel must be active initially"
assert 'button.onclick=()=>showTab(button.dataset.tab)' in html, (
    "Each menu button must receive a direct click handler"
)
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
assert 'addEventListener("click",event=>{const button=event.target.closest("button[data-tab]")' not in html, (
    "Fragile delegated navigation handler must not return"
)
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
