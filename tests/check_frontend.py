import json
import re
import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
assets_source = (root / "src" / "assets.js").read_text(encoding="utf-8")
prefix = "export const HTML = "
first_line = assets_source.splitlines()[0]
assert first_line.startswith(prefix) and first_line.endswith(";"), "Worker HTML bundle not found"
html = json.loads(first_line[len(prefix):-1])
scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, flags=re.I | re.S)
assert scripts, "No inline JavaScript found in Worker HTML bundle"
with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as handle:
    handle.write("\n".join(scripts))
    path = handle.name
try:
    subprocess.run(["node", "--check", path], check=True)
finally:
    Path(path).unlink(missing_ok=True)

subprocess.run(["node", "--check", str(root / "src" / "index.js")], check=True)
subprocess.run(["node", "--check", str(root / "src" / "assets.js")], check=True)

manifest = json.loads((root / "public" / "manifest.webmanifest").read_text(encoding="utf-8"))
assert manifest["name"] == "White Rose Clinic"
sw_path = root / "public" / "sw.js"
subprocess.run(["node", "--check", str(sw_path)], check=True)
sw = sw_path.read_text(encoding="utf-8")
assert 'url.pathname.startsWith("/api/")' in sw, "Private API responses must not be cached"

required_ids = ["loginView", "setupPanel", "setupBtn", "appView", "customerForm", "serviceForm",
                "doctorForm", "operatorForm", "invoiceForm", "expenseForm", "userForm", "passwordForm"]
for element_id in required_ids:
    assert f'id="{element_id}"' in html, f"Missing UI element: {element_id}"

assert 'function isCompactNav(){return typeof window!=="undefined"' in html, "Mobile breakpoint detection is disabled"
assert 'class="sidebar"' in html and 'class="workspace"' in html, "Desktop sidebar layout is missing"
assert "mobile-menu-button" in html and "mobile-nav-backdrop" in html, "Mobile hamburger drawer is missing"
assert "mobile-nav-open" in html and "nav-submenu-portal" in html, "Mobile drawer/submenu behavior is missing"
assert "Powered by" in html and "Foad Barzin" in html, "Creator copyright is missing"
assert "mobile-navigation-inline-drawer-v149" in html, "Mobile inline drawer layout is missing"
assert "mobile-navigation-closed-state-v150" in html, "Closed submenu state guard is missing"
assert '.nav-group:not(.is-open)>.nav-submenu' in html, "Closed groups must hide their submenus"
assert 'if(submenu||portal||toggle)return;' in html, "Submenu touch selection must not be closed by outside-tap handler"
assert "function positionCompactSubmenu(){}" in html, "Mobile submenu must remain in the drawer flow"
assert "mobile-hamburger-drawer-script-v148" in html, "Current hamburger interaction controller is missing"
assert 'side.style.setProperty("transform","translate3d(0,0,0)"' in html, "Explicit mobile drawer open state is missing"
assert "2147483001" in html, "Mobile drawer stacking layer is missing"
print("PASS: Worker UI syntax, responsive navigation, PWA shell, and core clinic forms")
