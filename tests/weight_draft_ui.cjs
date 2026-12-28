const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const url='https://retirement.test/',errors=[];
  await context.route('**/*',r=>r.request().url()===url?r.fulfill({path:__dirname+'/../index.html',contentType:'text/html'}):r.abort());
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  const values=()=>page.evaluate(()=>[weightQqq,weightSox,weightSp500,weightSchd].map(e=>e.value));
  const custom=['35','20','20','25'];
  await page.goto(url);
  await page.tap('#allocationPresets button:nth-child(2)');
  await page.tap('#riskEdit summary');
  await page.fill('#weightQqq','35');
  await page.reload();
  assert.deepEqual(await values(),['35','20','20','20']);
  await page.tap('#run');
  assert(await page.evaluate(()=>pastPulse.hidden&&riskEdit.open));
  await page.fill('#weightSchd','');
  await page.reload();
  assert.deepEqual(await values(),['35','20','20','']);
  await page.fill('#weightSchd','25');
  await page.evaluate(()=>{futureModeTab.click();dcEntryModeTab.click();historicalModeTab.click()});
  assert.deepEqual(await values(),custom);
  await page.tap('#allocationPresets button:first-child');
  const choose=i=>page.tap('#allocationPresets button:nth-child('+i+')');
  const fill=async weights=>{
   for(const [j,id] of ['weightQqq','weightSox','weightSp500','weightSchd'].entries())await page.fill('#'+id,weights[j]);
  };
  const growth=['80','20','0','0'],dividend=['15','0','25','60'];
  await fill(growth);
  await choose(3);
  await fill(dividend);
  await choose(2);
  assert.deepEqual(await values(),custom);
  await page.tap('#run');
  assert.deepEqual(await values(),custom);
  assert(await page.evaluate(()=>!pastPulse.hidden&&RetirementLab.getPlans().dcResult.config.schd===25));
  await page.tap('#allocationRun');
  const rows=()=>page.evaluate(()=>[...allocationResults.querySelectorAll('.alloc-grid strong')].map(e=>e.textContent));
  const comparison=await rows();
  assert.equal(comparison.length,3);
  assert((await page.textContent('#allocationResults')).includes('80/20/0/0'));
  for(const [i,mix] of [growth,custom,dividend].entries()){
   await choose(i+1);
   assert.deepEqual(await values(),mix);
   await page.tap('#run');
   assert.equal(await page.textContent('#pastPulse .dc-hero'),comparison[i]);
  }
  await choose(2);
  assert.deepEqual(await values(),custom);
  await page.reload();
  assert.deepEqual(await values(),custom);
  assert.equal(await page.evaluate(()=>localStorage.getItem('retirement-lab-inputs-v1')),null);
  await choose(3);
  assert.deepEqual(await values(),dividend);
  await choose(1);
  assert.deepEqual(await values(),growth);
  await page.evaluate(()=>{futureModeTab.click();futureYears.value=2;futurePaths.value=1000;futureRun.click()});
  await page.waitForFunction(()=>!futureResults.hidden&&futureAllocation.querySelector('svg'));
  const forecast=await page.evaluate(()=>{
   stopExtra.click();
   return [...futureAllocation.querySelectorAll('.alloc-grid strong')].slice(0,3).map(el=>el.textContent);
  });
  assert.equal(await page.textContent('#nextPulse .dc-hero'),forecast[0]);
  for(const i of [1,2]){
   await choose(i+1);
   await page.evaluate(()=>futureRun.click());
   await page.waitForFunction(()=>!futureResults.hidden);
   assert.equal(await page.textContent('#nextPulse .dc-hero'),forecast[i]);
   await page.evaluate(()=>stopExtra.click());
  }
  await page.close();
  const fresh=await context.newPage();
  await fresh.goto(url);
  assert.equal(await fresh.inputValue('#weightQqq'),'50');
  assert.deepEqual(errors,[]);
  console.log('Mobile weight drafts, calculation, three edited allocations in both modes and fresh session passed');
 }finally{await browser.close()}
})();
