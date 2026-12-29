"""Regenerate the embedded projected KRX closures with holidays==0.111."""
import json
import re
from pathlib import Path

import holidays

page = Path(__file__).resolve().parents[1] / "index.html"
calendar = holidays.financial_holidays("XKRX", years=range(2019, 2060))
days = sorted(d.isoformat() for d in calendar if d.weekday() < 5)
html, count = re.subn(r"const krxClosed=new Set\(\[.*?\]\);",
                      "const krxClosed=new Set(" + json.dumps(days, separators=(",", ":")) + ");",
                      page.read_text())
if count != 1:
    raise ValueError("Missing KRX calendar")
page.write_text(html)
