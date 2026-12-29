const assert=require('node:assert/strict'),vm=require('node:vm');
const s=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
const {postDays,postLadder}=vm.runInNewContext(s.slice(s.indexOf('function postDays('),s.indexOf('function parkingComparison('))+';({postDays,postLadder})');
const days=postDays('2026-12-29',60);
assert.equal(days[24],731);
assert.equal(postDays('2024-01-31',2)[2],60);
const terms=[[3,3.5],[6,3.9],[12,3.95],[24,3.95],[36,3.95],[60,4]];
const input={days,terms,rate:3,amount:100000000,months:12,buy:0};
assert.equal(Math.round(postLadder(input).gain),3950000);
assert.equal(Math.round(postLadder({...input,months:60}).gain),20010959);
for(const months of [1,3,6,12,24,36,60]){
 const r=postLadder({...input,months,buy:input.amount/months});
 assert.equal(r.buckets.reduce((x,b)=>x+b.principal,0),input.amount);
 assert(r.buckets.every(b=>b.term<=months));
 assert(Math.abs(r.withdrawn-input.amount)<.01);
 assert(r.balance>=0);
}
assert.equal(postLadder({...input,rate:5}).buckets[0].term,0);
assert.equal(postLadder({...input,terms:[]}).buckets[0].term,0);
assert.equal(postLadder({...input,buy:input.amount*2}).buckets[0].term,0);
console.log('Post deposit maturities, simple interest and funding passed');

const safe=postLadder({...input,buy:input.amount/12,buffer:1,start:'2026-12-29'});
assert(!safe.buckets.some(b=>b.term===12));
assert.equal(safe.schedule.length,13);
assert.equal(safe.schedule.at(-1).date,'2027-12-29');
assert.equal(safe.schedule.at(-1).locked,0);
assert(Math.abs(safe.withdrawn-input.amount)<.01);
