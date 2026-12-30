const assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
const sim=vm.runInNewContext('('+html.slice(html.indexOf('function spendSimulation('),html.indexOf('const spendIds='))+')');
const defaults={years:1,span:2,delay:1,tax:0,inflation:0,growth:0,vol:0,spend:100,pension:50};
function run(capital,params={}){
 return sim({...defaults,...params},[[capital],Array(10).fill(capital)],()=>{})[0];
}
const exact=run(1800);
assert.equal(exact.empty,1);
assert.equal(exact.short,0);
assert.equal(exact.monthly,100);
assert.equal(run(2000,{tax:10}).short,0);
assert.equal(run(1999,{tax:10}).short,1);
assert.equal(run(1199,{pension:500}).short,1);
assert.equal(run(1200,{pension:500}).monthly,100);
assert.equal(run(1200,{pension:500,delay:0}).end,1200);
assert.equal(run(2400,{delay:2}).monthly,100);
assert.equal(run(1980,{inflation:10,growth:10}).short,0);
assert.equal(run(1979,{inflation:10,growth:10}).short,1);
const phased={span:21,pension:0,taxSchedule:[10,5,0]};
const principal=1200*(10/.9+10/.95+1);
assert.equal(run(principal,phased).short,0);
assert.equal(run(principal-1,phased).short,1);
const risk=run(1800,{vol:15});
assert(risk.survival[0]>=risk.survival[1]);
assert.deepEqual(risk,run(1800,{vol:15}));
console.log('Retirement withdrawals, tax, inflation and pension bridge passed');
