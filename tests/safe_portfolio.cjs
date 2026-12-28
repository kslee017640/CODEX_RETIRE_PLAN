// Run with node tests/safe_portfolio.cjs. No network or packages needed.
const assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
const data=JSON.parse(html.split('id="marketData">')[1].split('</script>')[0]);
const env={};
vm.runInNewContext(html.split('id="retirementEngine">')[1].split('</script>')[0],env);
const E=env.RetirementEngine;
const close=(a,b)=>assert(Math.abs(a-b)<1e-9,[a,b]);
const cfg={...E.defaults,safeWeights:[40,60,0,0]};
assert.throws(()=>E.checkSafe([40,50,0,0]));
assert.throws(()=>E.checkSafe([110,-10,0,0]));
const hist=E.safeRows(data,cfg),proxy=E.safeRows(data,{...cfg,equityData:'proxy'});
const fixed=E.safeRows(data,{...cfg,equityData:'proxy',fxMode:'fixed'});
const index=E.safeRows(data,{...cfg,equityData:'proxy',safeIndex:true});
for(const prices of data.safe.local)assert.equal(prices.length,data.dates.length);
for(const [i,row] of hist.entries()){
 const fx=data.fx[i+1]/data.fx[i];
 for(const [j,prices] of data.safe.local.entries()){
  if(prices[i]&&prices[i+1])close(row[j],prices[i+1]/prices[i]);
  assert(Number.isFinite(row[j])&&row[j]>0);
  assert(Number.isFinite(proxy[i][j])&&proxy[i][j]>0);
 }
 close(proxy[i][0],fixed[i][0]*fx);
 close(proxy[i][1]-fixed[i][1],.5*data.price.nasdaq[i+1]/data.price.nasdaq[i]*(fx-1)*(.99625**(1/12)));
 close(proxy[i][0],index[i][0]);close(proxy[i][1],index[i][1]);
}
for(const j of [2,3])assert(proxy.some((row,i)=>row[j]!==index[i][j]));
const {prices}=E.series(data,cfg),start=data.dates.indexOf(cfg.start);
for(let i=1;i<prices.length;i++){
 const row=hist[start+i-1];
 close(prices[i][3]/prices[i-1][3],.4*row[0]+.6*row[1]);
}
const worker=html.slice(html.indexOf('function safeWorker()'),html.indexOf('function initSafe('));
let result;
const scope={self:{},postMessage:r=>{if(r.top)result=r}};
vm.runInNewContext(worker+';safeWorker()',scope);
function run(rows,count,step,defense,months=rows.length){
 scope.self.onmessage({data:{rows,months,count,step,defense,selected:cfg.safeWeights}});
 return result;
}
const sample=[[2,1,1,1],[.6,1.1,1,1]];
assert.equal(run(sample,0,10,false).top[0].w[0],60);
assert.equal(run(sample,0,10,true).top[0].w[1],80);
assert.equal(run(sample,0,25,false).size,36); // includes off-grid selection
const actual=run(hist.slice(start),0,10,false);
close(actual.current.mid,prices.at(-1)[3]/prices[0][3]);
const sim=run(proxy,100,10,true,24);
assert.equal(sim.size,1001);
assert.equal(sim.single.length,5);
assert.equal(E.checkSafe([40,60,0,0])[4],0);
assert.throws(()=>E.checkSafe([40,60,0,0,1]));
for(let i=0;i<proxy.length;i++)close(proxy[i][4],fixed[i][4]*data.fx[i+1]/data.fx[i]);
assert.deepEqual(run(proxy,100,10,true,24),sim);
assert(sim.top.every((r,i)=>r.low<=r.mid&&r.mid<=r.high&&(!i||r.low<=sim.top[i-1].low)));
const up=run(Array.from({length:12},()=>[1.02,1,1,1]),100,25,false);
assert.deepEqual([up.ahead,up.behind],[100,0]);
const tie=run(Array.from({length:12},()=>[1,1,1,1]),100,25,false);
assert.deepEqual([tie.ahead,tie.behind],[0,0]);
// A defense winner can finish with less money than the current allocation.
const defensive=run(Array.from({length:10},(_,i)=>[i===0?.9:i===9?1.1:1,1,1,1]),100,25,true,6);
assert.deepEqual([defensive.ahead>0,defensive.behind>0],[true,true]);
console.log('Safe portfolio checks passed');
