const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:360,height:800},isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const ev=fn=>p.evaluate(fn);
  await p.setContent(require('node:fs').readFileSync(__dirname+'/../index.html','utf8'));
  await ev(()=>{
   futureModeTab.click();futurePaths.value=1000;futureYears.value=2;
   window.partial=false;
   const observer=new MutationObserver(()=>{
    const flags=[nextPulse,futureAllocation,futureResults].map(el=>el.hidden);
    if(!futurePanel.hidden&&flags.some(Boolean)&&!flags.every(Boolean))window.partial=true;
   });
   for(const el of [nextPulse,futureAllocation,futureResults])observer.observe(el,{attributes:true,attributeFilter:['hidden']});
   futureRun.click();
  });
  assert(await ev(()=>!mcBusy.hidden&&futureRun.disabled&&allocationRun.disabled&&mcTitle.innerText.includes('세 배분안')&&mcBar.max===1000));
  assert(await ev(()=>{mcCancel.click();return mcBusy.hidden&&nextPulse.hidden&&futureAllocation.hidden&&futureResults.hidden&&!futureRun.disabled}));
  await ev(()=>{if(!allocationRun.hidden)throw Error("duplicate button");futureRun.click();futureRun.scrollIntoView({block:'center'})});
  await p.waitForFunction(()=>mcBar.value>0||!futureResults.hidden);
  if(process.env.CHECK_SHOT)await p.screenshot({path:'/tmp/progress.png'});
  await p.waitForFunction(()=>!futureResults.hidden);
  assert(await ev(()=>!window.partial&&!nextPulse.hidden&&!futureAllocation.hidden&&futureAllocation.querySelectorAll('.alloc-grid strong').length>=3));
  assert(await ev(()=>{mcCancel.click();return !futureResults.hidden&&mcBusy.hidden&&!futureRun.disabled}));
  await ev(()=>{futureYears.value=3;futureYears.dispatchEvent(new Event('input',{bubbles:true}));futureRun.click()});
  assert(await ev(()=>nextPulse.hidden&&futureAllocation.hidden&&futureResults.hidden&&!mcBusy.hidden));
  await ev(()=>{futureYears.value=4;futureYears.dispatchEvent(new Event('input',{bubbles:true}))});
  assert(await ev(()=>mcBusy.hidden&&futureResults.hidden&&!futureRun.disabled&&!window.partial));
  assert.deepEqual(errors,[]);
  console.log('Combined MC results, progress, cancellation and invalidation passed');
 }finally{await b.close()}
})();
