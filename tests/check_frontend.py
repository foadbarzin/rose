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

required_ids = ["loginView", "appView", "customerForm", "serviceForm", "doctorForm",
                "operatorForm", "invoiceForm", "expenseForm", "userForm", "passwordForm"]
for element_id in required_ids:
    assert f'id="{element_id}"' in html, f"Missing UI element: {element_id}"
print("Frontend JavaScript syntax and core UI structure: OK")
