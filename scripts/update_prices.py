"""Archive domestic ETF closes and embed completed months in the comparison page."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time
import json
from pathlib import Path
import re
from urllib.parse import urlencode
from urllib.request import urlopen
from xml.etree import ElementTree
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "index.html"
ARCHIVE = ROOT / "data" / "domestic-daily-prices.json"


def closes(code, now, count=240):
    query = urlencode(dict(symbol=code, timeframe="day", count=count, requestType=0))
    with urlopen("https://fchart.stock.naver.com/sise.nhn?" + query, timeout=25) as response:
        xml = ElementTree.fromstring(response.read().decode("cp949"))
    chart = xml.find(".//chartdata")
    if chart is None or chart.get("symbol") != code:
        raise ValueError(f"{code}: unexpected chart response")
    prices = {}
    volumes = {}
    for row in chart.findall("item"):
        date, _, _, _, close, volume = row.attrib["data"].split("|")
        day = datetime.strptime(date, "%Y%m%d").date()
        value = int(close)
        if value <= 0:
            raise ValueError(f"{code}: invalid closing price on {day}")
        if day < now.date() or (day == now.date() and now.time() >= time(18)):
            prices[day.isoformat()] = value
            if volume.isdecimal():
                volumes[day.isoformat()] = int(volume)
    if not prices:
        raise ValueError(f"{code}: no completed trading day")
    return code, (prices, volumes)


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"))


def replace_script(html, script_id, data):
    pattern = re.compile(r'(<script type="application/json" id="' + script_id + r'">).*?(</script>)', re.S)
    updated, matches = pattern.subn(lambda m: m[1] + encode(data) + m[2], html)
    if matches != 1:
        raise ValueError(f"Expected one embedded {script_id} script")
    return updated


def main():
    now = datetime.now(ZoneInfo("Asia/Seoul"))
    html = PAGE.read_text()
    catalog = json.loads(re.search(r'id="holdingsData">(.*?)</script>', html, re.S)[1])
    archive = json.loads(ARCHIVE.read_text()) if ARCHIVE.exists() else {"series": {}}
    series = archive["series"]
    candidates = json.loads(re.search(r'id="etfCandidates">(.*?)</script>', html, re.S)[1])
    codes = sorted({"133690", *(item["code"] for item in candidates), *(item["code"] for item in catalog if "prices" in item)})
    listings = {item["code"]: item["listed"] for item in candidates}
    with ThreadPoolExecutor(max_workers=6) as pool:
        quotes = dict(pool.map(lambda code: closes(code, now, 6000 if code in listings or code == "458730" else 240), codes))
    downloaded = {code: pair[0] for code, pair in quotes.items()}
    # Refresh the starting price too, since the provider can adjust historical prices.
    for code, listed in listings.items():
        if listed not in downloaded[code]:
            raise ValueError(f"{code}: missing listing close on {listed}")
    if "2023-06-20" not in downloaded["458730"]:
        raise ValueError("458730: incomplete adjusted history")
    previous = encode(series)
    for code, prices in downloaded.items():
        series[code] = dict(sorted((series.get(code, {}) | prices).items()))
    latest_volumes = {}
    for code in sorted(set(listings) | {"133690", "360750"}):
        day = next(reversed(series[code]))
        latest_volumes[code] = [day, quotes[code][1].get(day)]
    if encode(series) != previous or latest_volumes != archive.get("latestVolumes"):
        archive["updatedKst"] = now.isoformat(timespec="minutes")
    archive["latestVolumes"] = latest_volumes
    archive["series"] = dict(sorted(series.items()))

    month = now.strftime("%Y-%m")
    monthly = {}
    for code, prices in archive["series"].items():
        monthly[code] = {day[:7]: price for day, price in prices.items() if day[:7] < month}
    for item in catalog:
        if "prices" in item:
            saved = item["prices"]
            # Rebase all dividend-adjusted months together, including the listing month.
            if item["code"] == "458730":
                saved.update(monthly["458730"])
                continue
            last_embedded = max(saved)
            saved.update((key, price) for key, price in monthly[item["code"]].items() if key > last_embedded)
    embedded = {
        "updatedKst": archive["updatedKst"],
        "parkingDaily": {f["code"]: downloaded[f["code"]] for f in candidates if f["group"] == 3},
        "latestVolumes": latest_volumes,
        "listingCloses": {code: downloaded[code][day] for code, day in listings.items()},
        "latest": {code: list(prices.items())[-1] for code, prices in archive["series"].items()},
        "nasdaqMonths": {key: price for key, price in monthly["133690"].items() if key > "2026-11"},
    }
    snapshot = embedded | {"months": monthly}
    html = replace_script(html, "holdingsData", catalog)
    html = replace_script(html, "holdingsUpdates", embedded)
    ARCHIVE.parent.mkdir(exist_ok=True)
    ARCHIVE.write_text(encode(archive) + "\n")
    (ARCHIVE.parent / "holdings-snapshot.json").write_text(encode(snapshot) + "\n")
    PAGE.write_text(html)
    print(f"Archived {len(codes)} ETFs · latest close {max(day for day, _ in embedded['latest'].values())}")


if __name__ == "__main__":
    main()
