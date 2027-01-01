"""Keep 20 recent completed KRX sessions for the nine DC funds independently of the long history."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time
from zoneinfo import ZoneInfo
from urllib.request import urlopen
import json
import re
from update_prices import PAGE, replace_script

CODES = '133690 381180 360750 458730 438100 435420 0019K0 472170 490490'.split()

def download(code):
    now = datetime.now(ZoneInfo("Asia/Seoul"))
    url = f'https://m.stock.naver.com/api/stock/{code}/price?pageSize=25&page=1'
    with urlopen(url, timeout=15) as resp:
        data = json.load(resp)
    result = []
    for row in data:
        day = datetime.strptime(row['localTradedAt'], '%Y-%m-%d').date()
        if day > now.date() or (day == now.date() and now.time() < time(18)):
            continue
        close = int(row['closePrice'].replace(',', ''))
        volume = int(row['accumulatedTradingVolume'])
        if close <= 0 or volume < 0:
            raise ValueError(code)
        result.append([day.isoformat(), close, volume])
    if len(result) < 2 or len(set(r[0] for r in result)) != len(result):
        raise ValueError(code)
    return sorted(result)[-20:]

if __name__ == '__main__':
    html = PAGE.read_text()
    quotes = json.loads(re.search('id="dcQuotes">(.*?)</script>', html)[1])
    with ThreadPoolExecutor(max_workers=4) as pool:
        tasks = {code: pool.submit(download, code) for code in CODES}
        for code, task in tasks.items():
            try:
                rows = task.result()
                if not quotes.get(code) or rows[-1][0] >= quotes[code][-1][0]:
                    quotes[code] = rows
                print(code, quotes[code][-1])
            except Exception as exc:
                print(f'::warning::Keeping previous quotes for {code} ({exc})')
    PAGE.write_text(replace_script(html, 'dcQuotes', quotes))
