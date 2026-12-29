const assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
const block=id=>html.split('id="'+id+'">')[1].split('</script>')[0];
const ctx={};vm.runInNewContext(block('retirementEngine'),ctx);
const E=ctx.RetirementEngine,d=JSON.parse(block('marketData'));
const close=(a,b,t=.01)=>assert(Math.abs(a-b)<t,a+' vs '+b);
const c={...E.defaults,start:d.dates.at(-25),end:d.dates.at(-1),initial:170e6,monthlyGross:9e6,bonus:1e6,serviceYears:17,wageGrowth:8};
const history=JSON.parse(block('postHistory')),anchor=d.dates.at(-1);
const post={kind:'post',history,rates:JSON.parse(block('postData')).rates,buffer:1,anchor};
const config={...c,cashRate:0,budgetMode:'auto',funding:'monthly'};
const run=(reserve,cfg=config)=>E.plans(d,cfg,{reserve,dcSpeed:'auto'}).dcResult;
const bank=run(post);
assert(bank.deposits.length&&bank.elbInterest>0);
close(bank.elbBalance,0);
close(bank.audit.cashResidual,0);
const noRates=run({...post,history:{}});
close(noRates.final,run(null).final);
const funds=JSON.parse(block('parkingData'));
for(const f of funds.filter(f=>f.group!=='other')){
 const params={kind:'etf',shift:0,anchor,monthly:f.monthly,usd:f.usd,apr:3};
 const r=run(params);
 assert(r.reserveMonths>0&&r.reserveMonths<=24);
 close(r.audit.cashResidual,0);
}
const all=run(post,{...config,cashRate:3,start:d.dates.at(-181)});
assert(all.deposits.length);console.log('Reserve checks passed');
