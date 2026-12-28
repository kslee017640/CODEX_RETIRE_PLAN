const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function load(path){
 const html=fs.readFileSync(__dirname+'/../'+path,'utf8'),env={};
 vm.runInNewContext(html.split('id="retirementEngine">')[1].split('</script>')[0],env);
 return [env.RetirementEngine,JSON.parse(html.split('id="marketData">')[1].split('</script>')[0])];
}
const [E,d]=load('index.html'),[old,prev]=load('versions/retirement_backtest_lab_V11.6.html');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),[a,b]);
near(E.run(d).final,old.run(prev).final);
const c={...E.defaults,schd:100,semiconductor:0,sp500:0,funding:'lump',baseMode:'manual',base:0,bonus:0};
assert.throws(()=>E.config({...c,start:d.dates[0]},d),/2011/);
assert.throws(()=>E.config({...c,sp500:1},d),/100/);
const local=d.localEtf.schd.records,us=d.price.schd,first=d.dates.indexOf(c.start);
for(const fxMode of ['actual','fixed'])for(const equityData of ['domestic','proxy']){
 const config={...c,fxMode,equityData};
 const {prices}=E.series(d,config);
 let gross=1;
 for(let i=first+1;i<d.dates.length;i++){
  const ratio=equityData==='domestic'&&local[i-1]?local[i][1]/local[i-1][1]:
   us[i]/us[i-1]*(fxMode==='actual'?d.fx[i]/d.fx[i-1]:1);
  gross*=ratio;
  near(prices[i-first][1]/prices[i-first-1][1],ratio);
 }
 const result=E.run(d,config);
 near(result.endValues[1],c.initial*.7*gross);
 near(result.marks.at(-1).risk,result.endValues[1]);
 near(result.marks.at(-1).schd,result.endValues[1]);
 near(result.finalCash,0);
}
assert.equal(local.filter(Boolean).length,42);
near(local.at(-1)[1]/local.at(-42)[1],14945/9079);
assert(E.grid(d,{...c,schd:10,semiconductor:30}).every(r=>r.sp500<=60));
console.log('Dividend ETF checks passed');
