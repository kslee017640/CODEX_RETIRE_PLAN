"""Refresh disclosed US equity weights. Preserve previous snapshot on missing records."""
import json
import re
import urllib.request
from pathlib import Path

FUNDS = {"133690": "KR7133690008", "360750": "KR7360750004"}
URL = "https://investments.miraeasset.com/tigeretf/ko/product/search/detail/index.do?ksdFund="

def extract(page):
    date = re.search(r'name="fixDate"[^>]+value="(\d{4}\.\d{2}\.\d{2})"', page)[1]
    weights = {}
    for row in re.findall(r'<tr data-tot-cnt="\d+">(.*?)</tr>', page, re.S):
        cells = re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)
        if len(cells) >= 5 and cells[0].strip().endswith(" US EQUITY"):
            symbol = cells[0].split()[0]
            if re.fullmatch(r'[A-Z/]{1,8}', symbol):
                weights[symbol] = float(cells[4].strip())
    if not (len(weights) >= 10 and 0 < sum(weights.values()) <= 101 and all(0 <= x <= 100 for x in weights.values())):
        raise ValueError("Incomplete holdings")
    return dict(date=date, weights=weights)

if __name__ == "__main__":
    path = Path(__file__).resolve().parents[1] / "index.html"
    html = path.read_text()
    tag = '<script type="application/json" id="labHoldings">'
    start = html.index(tag) + len(tag)
    end = html.index("</script>", start)
    data = json.loads(html[start:end])
    for code, isin in FUNDS.items():
        try:
            with urllib.request.urlopen(URL + isin, timeout=15) as response:
                row = extract(response.read().decode())
            if row["date"] >= data[code]["date"]:
                data[code] = row
        except Exception as exc:
            print(f"::warning::Keeping {code} snapshot ({exc})")
    path.write_text(html[:start] + json.dumps(data, separators=(",", ":")) + html[end:])
