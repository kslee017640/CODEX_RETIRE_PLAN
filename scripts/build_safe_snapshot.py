"""Rebuild the V11.9 safe ETF snapshot. Outputs JSON on stdout, leaving the page unchanged.

Run from the repository root with a cache directory argument. Downloaded data
can be revised by upstream providers. Use the archived HTML for exact replay.
"""
import sys
from urllib.request import Request, urlopen
from pathlib import Path
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
def source(name,url):
 path=cache/name
 if not path.exists():
  with urlopen(Request(url,headers={"User-Agent":"Mozilla/5.0"}),timeout=30) as response:
   body=response.read()
  path.write_bytes(body)
 return path

import json,datetime as dt,xml.etree.ElementTree as et
a=json.loads(Path('versions/retirement_backtest_lab_V10.1.html').read_text().split('id="marketData">')[1].split('</script>')[0])
dates=[d[:7] for d in a['dates']]
def kr(c):
 x=et.fromstring(source('n'+c,f'https://fchart.stock.naver.com/sise.nhn?symbol={c}&timeframe=day&count=6000&requestType=0').read_bytes().decode('cp949')).find('.//chartdata')
 assert x.get('symbol')==c
 d={r.get('data')[:4]+'-'+r.get('data')[4:6]:int(r.get('data').split('|')[4])for r in x}
 z=[d.get(m) for m in dates]
 assert all(z[z.index(next(filter(bool,z))):])
 return z
def us(t):
 interval='1d&events=div%2Csplits' if t=='IEF' else '1mo'
 a=json.loads(source('y'+t,f'https://query1.finance.yahoo.com/v8/finance/chart/{t}?range=25y&interval={interval}').read_bytes())['chart']['result'][0]
 assert a['meta']['symbol']==t
 d={dt.datetime.fromtimestamp(i,dt.timezone.utc).strftime('%Y-%m'):p for i,p in zip(a['timestamp'],a['indicators']['adjclose'][0]['adjclose'])}
 return [d.get(m) for m in dates]
def yieldcurve(c):
 d={l[:7]:float(l.split(',')[1])/100 for l in source(c,'https://fred.stlouisfed.org/graph/fredgraph.csv?id='+c).read_text().splitlines()[1:] if l.split(',')[1]}
 return [d[m] for m in dates[:-1]]
long=yieldcurve('IRLTLT01KRM156N')
short=yieldcurve('IR3TIB01KRM156N')
b3,b10,b1=map(kr,['114260','148070','153130'])
# Equity weights as percentages of fund NAV, TIME 2026-12-11 and TIGER 2026-11-30.
w=[dict(GOOGL=3.24,MSFT=3.24,AAPL=3.13,BE=2.56,AMZN=2.46,META=2.38,PANW=2.21,IBM=2.04,AMD=1.68,TSLA=1.44,AVGO=1.41,NVDA=1.35,PLTR=1.24,CRWD=1.08,CSCO=1.01,LLY=.94,OKTA=.9,INTC=.88,MU=.81,ANET=.78,QCOM=.77,AMGN=.76,TXN=.74,GEV=.63,STX=.58,NET=.53,TSM=.52),dict(AAPL=10.13,NVDA=6.76,GOOG=6.47,MSFT=5.73,AMZN=4.83,META=3.10)]
px={t:us(t) for t in set(w[0])|set(w[1])}
out=dict(weights=w,local=[kr(c) for c in ['438100','435420','0019K0','472170','490490']],ief=[round(v,7) for v in us('IEF')],factors=[None])
for i in range(1,len(dates)):
 def ratio(s):return s[i]/s[i-1]
 mid=(ratio(b3)+ratio(b10))/2 if b3[i-1] else 1+long[i-1]/12-5*(long[i]-long[i-1])
 cash=ratio(b1) if b1[i-1] else 1+short[i-1]/12
 def equity(j):
  base=ratio(a['price']['nasdaq'])
  return base+sum(v*(ratio(px[t])-base)/50 for t,v in w[j].items() if px[t][i-1] and px[t][i])
 row=[mid,cash,equity(0),equity(1)]
 assert all(.45<x<1.8 for x in row), (i,row)
 out['factors'].append([round(x,9) for x in row])
print(json.dumps(out,separators=(',',':')))
