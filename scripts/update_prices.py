"""Archive domestic ETF closes and embed completed months in the comparison page."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time
import json
from pathlib import Path
import re
from urllib.parse import urlencode
from urllib.request import urlopen
import ast
from time import sleep
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "index.html"
ARCHIVE = ROOT / "data" / "domestic-daily-prices.json"


def chart(code, now, alternate):
    end = now.strftime("%Y%m%d")
    if alternate:
        url = ("https://api.finance.naver.com/siseJson.naver?" +
               urlencode(dict(symbol=code, requestType=1, startTime="20000101", endTime=end, timeframe="day")))
    else:
        url = f"https://api.stock.naver.com/chart/domestic/item/{code}/day?startDateTime=200001010000&endDateTime={end}2359"
    with urlopen(url, timeout=12) as response:
        raw = response.read().decode("utf-8-sig").strip()
    if alternate:
        # Naver returns a single-quoted header and a trailing comma.
        rows = ast.literal_eval(raw)
        return ((r[0], r[4], r[5]) for r in rows[1:])
    return ((r["localDate"], r["closePrice"], r["accumulatedTradingVolume"]) for r in json.loads(raw))


def closes(code, now, count=240, *, listed=None, previous=None):
    errors = []
    for attempt in range(3):
        if attempt == 2:
            sleep(1)
        try:
            prices, volumes = {}, {}
            for date, close, volume in chart(code, now, attempt == 1):
                day = datetime.strptime(date, "%Y%m%d").date()
                if day > now.date() or (day == now.date() and now.time() < time(18)):
                    continue
                if (not isinstance(close, (int, float)) or close <= 0 or int(close) != close
                        or not isinstance(volume, int) or volume < 0 or day.isoformat() in prices):
                    raise ValueError(f"invalid quote on {day}")
                prices[day.isoformat()] = int(close)
                volumes[day.isoformat()] = volume
            if not prices or (listed and listed not in prices) or (previous and max(prices) < previous):
                raise ValueError("incomplete or stale quote series")
            if attempt:
                print(f"{code}: recovered on attempt {attempt + 1}")
            days = sorted(prices)[-count:]
            return code, ({d: prices[d] for d in days}, {d: volumes[d] for d in days})
        except (OSError, ValueError, SyntaxError, KeyError, TypeError, IndexError) as exc:
            errors.append(str(exc))
    raise ValueError(f"{code}: " + " / ".join(errors))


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
    quotes = {}
    def load(code):
        listed = listings.get(code)
        return closes(code, now, 6000 if listed else 240, listed=listed,
                      previous=max(series.get(code, {}), default=None))

    with ThreadPoolExecutor(max_workers=4) as pool:
        tasks = {code: pool.submit(load, code) for code in codes}
        for code, task in tasks.items():
            try:
                quotes[code] = task.result()[1]
            except ValueError as exc:
                if not series.get(code):
                    raise
                print(f"::warning::Keeping saved closes for {exc}")
    if not quotes:
        raise RuntimeError("All domestic price sources failed. No archive changes made.")
    downloaded = {code: pair[0] for code, pair in quotes.items()}
    skipped = sorted(set(codes) - set(quotes))
    previous = encode(series)
    for code, prices in downloaded.items():
        series[code] = dict(sorted((series.get(code, {}) | prices).items()))
    latest_volumes = dict(archive.get("latestVolumes", {}))
    for code in sorted(set(listings) | {"133690", "360750"}):
        if code not in quotes:
            continue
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
        if "prices" in item and item["code"] in quotes:
            saved = item["prices"]
            # Rebase all dividend-adjusted months together, including the listing month.
            if item["code"] == "458730":
                saved.update(monthly["458730"])
                continue
            last_embedded = max(saved)
            saved.update((key, price) for key, price in monthly[item["code"]].items() if key > last_embedded)
    embedded = {
        "updatedKst": archive["updatedKst"],
        "skipped": skipped,
        "parkingDaily": {f["code"]: series[f["code"]] for f in candidates if f["group"] == 3},
        "latestVolumes": latest_volumes,
        "listingCloses": {code: series[code][day] for code, day in listings.items()},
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
    print(f"Updated {len(quotes)}/{len(codes)} ETFs · latest close {max(day for day, _ in embedded['latest'].values())}")


if __name__ == "__main__":
    main()
