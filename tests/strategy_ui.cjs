const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await b.newPage({viewport:{width:360,height:800},reducedMotion:'reduce'});
  const addr='https://retirement.test/',errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url()===addr?r.fulfill({path:__dirname+'/../index.html',contentType:'text/html'}):r.abort());
  await page.goto(addr);
  const ev=fn=>page.evaluate(fn);
  await ev(()=>{
   document.querySelector('[data-tone=dark]').click();
   futureModeTab.click();futureYears.value=2;futurePaths.value=1000;
   driftMode.value='fade';addon9.value='0.3';driftMode.dispatchEvent(new Event('input',{bubbles:true}));
   labTab.click();labStep.value=20;labRun.click();labStop.click();
  });
  assert(await ev(()=>labOutput.hidden&&!labRun.disabled&&labStatus.textContent.includes('중단')));
  await ev(()=>labRun.click());
  await page.waitForFunction(()=>!labRun.disabled,null,{timeout:90000});
  assert.equal(await page.locator('[data-pick]').count(),10);
  const best=await ev(()=>labOutput.querySelector('h3').textContent.split(' · ')[1]);
  if(process.env.CHECK_SHOT)await page.screenshot({path:'/tmp/lab15.png'});
  await ev(()=>{document.querySelector('[data-pick]').click();futureRun.click()});
  await page.waitForFunction(()=>!futureResults.hidden,null,{timeout:60000});
  assert.equal(await ev(()=>nextPulse.querySelector('.dc-hero').textContent),best);
  await ev(()=>{stopExtra.click();decisionReport.open=true;keepReport.click();crisisRun.click()});
  assert.equal(await page.locator('#reportPast option').count(),1);
  await page.waitForFunction(()=>crisisOutput.children.length,null,{timeout:60000});
  assert.equal(await page.locator('#crisisOutput h4').count(),4);
  assert(await ev(()=>!crisisOutput.textContent.includes('NaN')&&document.body.scrollWidth<=360));
  if(process.env.CHECK_SHOT)await page.locator('#decisionReport').screenshot({path:'/tmp/report15.png'});
  await ev(()=>{taxMode.value='phased';taxMode.dispatchEvent(new Event('input',{bubbles:true}));spendRun.click()});
  await page.waitForFunction(()=>spendOutput.children.length);
  assert(await ev(()=>taxPreview.textContent.includes('3.50%')&&!spendOutput.textContent.includes('NaN')));
  await ev(()=>{labTab.click();glideBox.open=true;glideRun.click()});
  await page.waitForFunction(()=>!labRun.disabled,null,{timeout:60000});
  assert.equal(await page.locator('.pick').count(),3);
  assert.equal(await ev(()=>labOutput.querySelector('.labMetrics b').textContent),best);
  await page.reload();
  assert.equal(await ev(()=>JSON.parse(localStorage.getItem('retirement-reports-v15')).length),1);
  assert.deepEqual(errors,[]);
  console.log('DC search, apply, drift, glide, crisis, pension and report persistence passed');
 }finally{await b.close()}
})();
