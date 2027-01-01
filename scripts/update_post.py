"""Refresh Korea Post's general retirement deposit schedule, never special early rates."""
from datetime import datetime
import json
import re
from time import sleep
from urllib.parse import urlencode
from urllib.request import urlopen
from zoneinfo import ZoneInfo

from update_prices import PAGE, replace_script

CODE = "210000100101"
TERMS = {3: "3개월~6개월미만", 6: "6개월~12개월미만", 12: "12개월~24개월미만",
         24: "24개월~36개월미만", 36: "36개월~60개월미만", 60: "60개월이상"}


def request(path, params):
    for attempt in range(3):
        try:
            with urlopen("https://mall.epostbank.go.kr/" + path,
                         data=urlencode(params).encode(), timeout=12) as response:
                return json.load(response)
        except OSError:
            if attempt == 2:
                raise
            sleep(2 ** attempt)


def fetch(today):
    params = {"gdsCd": CODE, "date": today.strftime("%Y%m%d")}
    [product] = request("getDepGdsm.do", params)
    if product["GDS_CD"] != CODE or product["DEPS_GDS_PSTG_NM"] != "우체국퇴직연금정기예금":
        raise ValueError("Unexpected product")
    params["depsGdsSn"] = product["DEPS_GDS_SN"]
    rates = {}
    for r in request("fnIPPSIN0000R02.do", params):
        if r["RINT_KIND_CD"] != "01" or r["INTR_GIVE_KIND_CD"] != "02" or r["DEL_YN"] != "N":
            continue
        term = re.sub(r"\s+", "", r["APLCN_TRGT_ETC_CN"])
        rate = float(r["BASS_RINT"])
        if (r["GDS_CD"] != CODE or r["APLCN_BGNG_YMD"] != product["DEPS_GDS_APLCN_DD"]
                or not r["APLCN_BGNG_YMD"] <= params["date"] <= r["APLCN_END_YMD"]
                or term in rates or not 0 <= rate <= 30):
            raise ValueError("Unexpected rate or period")
        rates[term] = rate
    if set(rates) != set(TERMS.values()):
        raise ValueError("Unexpected deposit terms")
    effective = datetime.strptime(product["DEPS_GDS_APLCN_DD"], "%Y%m%d").date()
    return dict(effective=effective.isoformat(), checked=today.isoformat(), failed=False,
                rates={str(m): rates[label] for m, label in TERMS.items()})


if __name__ == "__main__":
    html = PAGE.read_text()
    previous = json.loads(re.search(r'id="postData">(.*?)</script>', html)[1])
    try:
        data = fetch(datetime.now(ZoneInfo("Asia/Seoul")).date())
        if data["effective"] < previous["effective"]:
            raise ValueError("Outdated disclosure")
    except OSError as exc:
        PAGE.write_text(replace_script(html, "postData", dict(previous, failed=True)))
        print(f"::warning::Korea Post unavailable after retries ({exc}). Keeping {previous['checked']} rates.")
        raise SystemExit(0)
    history = json.loads(re.search(r'id="postHistory">(.*?)</script>', html)[1])
    dates = json.loads(re.search(r'id="marketData">(.*?)</script>', html, re.S)[1])["dates"]
    for day in dates[-2:]:
        if day not in history:
            try:
                history[day] = fetch(datetime.fromisoformat(day).date())["rates"]
            except OSError as exc:
                print(f"::warning::Historical rates unavailable for {day} ({exc})")
    html = replace_script(html, "postHistory", history)
    PAGE.write_text(replace_script(html, "postData", data))
    print(data)
