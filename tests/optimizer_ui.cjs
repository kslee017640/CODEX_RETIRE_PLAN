const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:360,height:800},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent(require('node:fs').readFileSync(__dirname+'/../index.html','utf8'));
  const ev=f=>p.evaluate(f);
  await ev(()=>{
   futureModeTab.click();futureYears.value=4;futurePaths.value=1000;
   futureModel.value='bootstrap6';labTab.click();labDepth.value='deep';labStep.value=20;labRun.click();
  });
  const wait=()=>p.waitForFunction(()=>!labRun.disabled,null,{timeout:120000});
  await wait();
  assert(await ev(()=>!labOutput.hidden),await ev(()=>labStatus.textContent));
  assert.equal(await p.locator('[data-pick]').count(),10);
  const first=await ev(()=>document.querySelector('.pick').textContent);
  assert.match(first,/10회 × 1024경로/);
  for(const s of ['3개월 블록','6개월 블록','12개월 블록','은퇴 직전 급락','10년 수렴','전환 시 매도 허용','엔비디아','브로드컴','4년 ·'])assert(first.includes(s),s);
  assert(!/NaN|undefined|Infinity/.test(await ev(()=>labOutput.textContent)));
  for(const btn of await p.locator('#labChoice button').all()){
   await btn.click();assert.equal(await btn.getAttribute('aria-pressed'),'true');
   assert(await ev(()=>document.body.scrollWidth<=360));
  }
  await ev(()=>{document.querySelector('.riskPlot').open=true;document.querySelector('[data-point="0"]').click()});
  assert.match(await ev(()=>plotInfo.textContent),/현재 안/);
  await ev(()=>{document.querySelector('[data-dot="3"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))});
  assert.match(await ev(()=>plotInfo.textContent),/3위/);
  await ev(()=>{document.querySelector('[data-tone=dark]').click();labOutput.querySelectorAll('details').forEach(d=>d.open=true)});
  assert(await ev(()=>document.body.scrollWidth<=360));
  await ev(()=>{labRun.click()});await wait();
  assert.equal(await ev(()=>document.querySelector('.pick').textContent),first);
  await ev(()=>leadApply.click());
  assert(await ev(()=>!futurePanel.hidden));
  assert.deepEqual(errors,[]);
  console.log('Deep search, repeated ranks, annual exposure, crisis, dashboard and chart passed');
 }finally{await b.close()}
})();
