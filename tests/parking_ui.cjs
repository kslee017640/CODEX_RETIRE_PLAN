const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true,colorScheme:'dark',reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const url='https://retirement.test/';
  await p.route('**/*',r=>r.request().url()===url?r.fulfill({path:__dirname+'/../index.html',contentType:'text/html'}):r.abort());
  await p.goto(url);
  const ev=f=>p.evaluate(f);
  assert.deepEqual(errors,[]);
  await ev(()=>{etfTab.click();parkGroup.click();parkCalc.open=true});
  const rows=await ev(()=>JSON.parse(parkingData.textContent));
  assert.equal(new Set(rows.map(r=>r.code)).size,23);
  for(const f of rows){
   assert(f.nav&&f.fee>=0&&f.daily[f.date]===f.price&&Number.isFinite(f.one));
   if(f.group==='sofr')assert(Number.isFinite(f.three));
  }
  assert.equal(await p.locator('#postTerms tr:visible').count(),6);
  await ev(()=>{postCompare.click();parkMonths.value=60;parkMonths.dispatchEvent(new Event('input',{bubbles:true}))});
  assert(await ev(()=>postSplit.textContent.includes('초기 배분')&&parkBuy.disabled&&parkCalc.open));
  assert(await ev(()=>postSchedule.children.length===60&&postChart.querySelector('svg')&&parkDecision.textContent.includes('1위')));
  await ev(()=>{parkHistory.click();parkScenario.click()});
  assert.equal(await ev(()=>parkMonths.value),'60');
  assert(await ev(()=>postTable.offsetWidth<=parkingBox.clientWidth));
  await ev(()=>{for(const c of postTerms.querySelectorAll('input'))c.click()});
  assert(await ev(()=>postSplit.textContent.includes('대기현금')&&!postSplit.textContent.includes('개월 예금')));
  await ev(()=>{postEqual.click();postUse12.click();parkMonths.value=12;parkRate.value=0;parkBuy.value=0;parkBuy.dispatchEvent(new Event('input',{bubbles:true}))});
  assert(await ev(()=>postSplit.textContent.includes('1년 예금')&&parkResults.children[1].querySelector('strong').textContent.replace('+','')===postInt12.textContent));
  await ev(()=>{parkRate.value=3;postEqual.click()});
  for(let i=0;i<5;i++){
   await p.evaluate(j=>{parkTypes.children[j].click();parkHistory.click()},i);
   const count=i===4?3:5;
   assert.equal(await p.locator('#parkList tr:visible').count(),count);
   assert.equal(await p.locator('#parkResults .parkRow').count(),count+1,await p.textContent('#parkResults'));
   assert(await ev(()=>document.documentElement.scrollWidth<=innerWidth&&parkTable.offsetWidth<=parkingBox.clientWidth));
   const changes=await ev(()=>{
    parkScenario.click();
    const gains=()=>[...parkResults.querySelectorAll('strong')].map(e=>e.textContent);
    parkFx.value=0;parkFx.dispatchEvent(new Event('input',{bubbles:true}));
    const before=gains();
    parkFx.value=-10;parkFx.dispatchEvent(new Event('input',{bubbles:true}));
    return gains().map((v,j)=>v!==before[j]);
   });
   assert.deepEqual(changes,[false,false,...rows.filter(f=>f.group===['cd','mm','kofr','sofr','other'][i]).map(f=>f.usd)]);
  }
  await ev(()=>etfGroups.children[0].click());
  assert.equal(await p.locator('#etfQuick a:visible').count(),4);
  assert.deepEqual(errors,[]);
  console.log('Parking table, 23 ETFs, fixed-rate calculator, FX and mobile layout passed');
 }finally{await browser.close()}
})();
