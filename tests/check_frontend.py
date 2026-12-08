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
