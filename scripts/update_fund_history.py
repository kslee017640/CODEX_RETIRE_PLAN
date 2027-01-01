"""Refresh split-adjusted daily closes, dividend-adjusted closes and volume."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time
from zoneinfo import ZoneInfo
from urllib.request import Request, urlopen
import json
import re
from update_prices import PAGE, replace_script
from update_dc_quotes import fund_codes

KST = ZoneInfo("Asia/Seoul")


def download(url):
    with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20) as resp:
        return json.load(resp)


def snapshot(code, now):
    data = download(f'https://m.stock.naver.com/api/stock/{code}/askingPrice')
    ask = min(int(r['price'].replace(',', '')) for r in data['sellInfo'] if r['price'])
    bid = max(int(r['price'].replace(',', '')) for r in data['buyInfos'] if r['price'])
    if not 0 < bid <= ask:
        raise ValueError("empty or crossed market")
    return [now.strftime('%Y-%m-%d %H:%M'), bid, ask]


def pack(code, x, now):
    if x['meta']['dataGranularity'] != '1d' or x['meta']['symbol'] != code+'.KS':
        raise ValueError(code)
    def day(ts):
        return datetime.fromtimestamp(ts, KST).date().isoformat()
    prices = x['indicators']['quote'][0]
    adjusted = x['indicators']['adjclose'][0]['adjclose']
    days = {}
    for ts, p, a, v in zip(x['timestamp'], prices['close'], adjusted, prices['volume'], strict=True):
        d = day(ts)
        if d > now.date().isoformat() or (d == now.date().isoformat() and now.time() < time(18)):
            continue
        if p and a and p > 0 and a > 0:
            days[d] = [round(p, 4), round(a, 5), v]
    if len(days) < 2:
        raise ValueError('short history')
    events = x.get('events', {}).get('dividends', {})
    return {'rows': [[d, *days[d]] for d in sorted(days)],
            'div': sorted([day(e['date']), e['amount']] for e in events.values() if day(e['date']) <= max(days))}


def history(code, now):
    url = f'https://query2.finance.yahoo.com/v8/finance/chart/{code}.KS?period1=946684800&period2={int(now.timestamp())}&interval=1d&events=div%2Csplits'
    return pack(code, download(url)['chart']['result'][0], now)


def main(fetch=history, book=False):
    now = datetime.now(KST)
    key = 'fundBook' if book else 'fundDaily'
    html = PAGE.read_text()
    data = json.loads(re.search(f'id="{key}">(.*?)</script>', html)[1])
    with ThreadPoolExecutor(4) as pool:
        tasks = {c: pool.submit(snapshot if book else fetch, c, now) for c in fund_codes(html)}
        for code, task in tasks.items():
            try:
                val = task.result()
                if not book and code in data:
                    old = data[code]['rows']
                    if val['rows'][0][0] > old[0][0] or val['rows'][-1][0] < old[-1][0] or len(val['rows']) < len(old)*.99:
                        raise ValueError("incomplete response")
                data[code] = val
            except Exception as exc:
                print(f'::warning::Keeping prior {key} for {code} ({exc})')
    PAGE.write_text(replace_script(html, key, data))


if __name__ == '__main__':
    import sys
    main(book="--book" in sys.argv)
