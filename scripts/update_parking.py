"""Refresh the parking comparison independently of the retirement engine."""
from calendar import monthrange
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
import re
from urllib.request import urlopen
from zoneinfo import ZoneInfo

from update_prices import PAGE, closes, replace_script

GROUPS = {
    "cd": "459580 357870 481050 477080 475630",
    "mm": "488770 0043B0 455890 487340 479080",
    "kofr": "423160 449170 479520 453010 453060",
    "sofr": "456610 455030 456880 455960 460270",
    "other": "497880 0046A0 0048J0",
}


def trailing(prices, end, years):
    year = end.year - years
    cutoff = end.replace(year=year, day=min(end.day, monthrange(year, end.month)[1]))
    start = max((day for day in prices if day <= cutoff.isoformat()), default=None)
    if not start:
        return None
    if (cutoff - datetime.fromisoformat(start).date()).days > 10:
        raise ValueError("missing anniversary price")
    return round((prices[end.isoformat()] / prices[start] - 1) * 100, 4)


def refresh(row, now):
    code = row["code"]
    result = dict(row)
    errors = []
    try:
        _, (prices, volumes) = closes(code, now, 6000, listed=row.get("listed"), previous=row.get("date"))
        first, last = min(prices), max(prices)
        end = datetime.fromisoformat(last).date()
        if last < row.get("date", "") or first > row.get("listed", first):
            raise ValueError("stale or incomplete history")
        result.update(date=last, price=prices[last], volume=volumes.get(last),
                      listed=first, one=trailing(prices, end, 1), three=trailing(prices, end, 3),
                      monthly={day[:7]: prices[day] for day in sorted(prices)},
                      daily={day: prices[day] for day in sorted(prices)[-280:]})
    except Exception as exc:
        errors.append(f"{code} prices: {exc}")
    try:
        with urlopen(f"https://m.stock.naver.com/api/stock/{code}/integration", timeout=20) as resp:
            data = json.load(resp)
        indicator = data["etfKeyIndicator"]
        nav = indicator["totalNav"]
        if data["itemCode"] != code or not re.fullmatch(r"[0-9,.조억만천 ]+", nav):
            raise ValueError("unexpected ETF data")
        fee = float(indicator["totalFee"])
        if not 0 <= fee <= 5:
            raise ValueError("invalid fee")
        result.update(nav=nav, fee=fee, checked=now.date().isoformat())
    except Exception as exc:
        errors.append(f"{code} NAV: {exc}")
    result["failed"] = bool(errors)
    return result, errors


def main():
    now = datetime.now(ZoneInfo("Asia/Seoul"))
    html = PAGE.read_text()
    rows = json.loads(re.search(r'id="parkingData">(.*?)</script>', html, re.S)[1])
    if [r["code"] for r in rows] != " ".join(GROUPS.values()).split():
        raise ValueError("unexpected parking list")
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda row: refresh(row, now), rows))
    PAGE.write_text(replace_script(html, "parkingData", [r for r, _ in results]))
    errors = [e for _, issues in results for e in issues]
    print(f"Parking ETFs: {len(rows)} · {len(errors)} data errors")
    for error in errors:
        print(f"::warning::Keeping previous value for {error}")
    if sum(" prices:" in e for e in errors) == len(rows):
        raise RuntimeError("No parking ETF price series available")


if __name__ == "__main__":
    main()
