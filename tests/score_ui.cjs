const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent(require('node:fs').readFileSync(__dirname+'/../index.html','utf8'));
  await p.evaluate(()=>{
   document.querySelector('[data-tone=dark]').click();
   futureModeTab.click();futurePaths.value=1000;futureYears.value=2;
   goal.value=2;inflation.value=20;
   window.steps=[];
   new MutationObserver(()=>steps.push(mcBar.value/mcBar.max)).observe(mcBar,{attributes:true});
   futureRun.click();
  });
  await p.waitForFunction(()=>!futureResults.hidden&&mcBusy.hidden&&!validation20Results.hidden,null,{timeout:90000});
  assert.equal(await p.locator('#rankModels div').count(),12);
  await p.evaluate(()=>scenarioRun.click());
  await p.waitForFunction(()=>scenarioOutput.children.length||scenarioStatus.textContent.includes('오류'));
  assert(await p.evaluate(()=>scenarioOutput.querySelectorAll('small').length>=5&&scenarioOutput.textContent.includes("미회복")&&!scenarioOutput.textContent.includes('NaN')));
  await p.evaluate(()=>{income.open=true;ret_pension.value=120;ret_delay.value=5;spendRun.click()});
  await p.waitForFunction(()=>spendOutput.children.length||spendStatus.textContent.includes('실패'));
  assert.equal(await p.locator('.income-row').count(),5);
  if(process.env.CHECK_SHOT)await p.locator('#income').screenshot({path:'/tmp/income14.png'});
  assert(await p.evaluate(()=>{ret_tax.value=10;ret_tax.dispatchEvent(new Event('input',{bubbles:true}));return !spendOutput.children.length&&!futureResults.hidden;}));
  const info=await p.evaluate(()=>{
   const rates=()=>[...futureAllocation.querySelectorAll('[data-goal]')].map(e=>parseFloat(e.textContent));
   const before=rates();
   goalBasis.value='today';goalBasis.dispatchEvent(new Event('change',{bubbles:true}));
   return {steps,before,after:rates(),label:scoreGoal.textContent,goal:goalResults.innerText,width:document.body.scrollWidth,visible:!futureAllocation.hidden};
  });
  assert(info.visible&&info.width<=360);
  assert(info.steps.every((x,i)=>!i||x>=info.steps[i-1])&&info.steps.at(-1)===1);
  assert(info.after.every((x,i)=>x<info.before[i]));
  assert(info.label.includes('2억 8,800만원'));
  assert(info.goal.includes(info.after[0].toFixed(2)+'%'));
  if(process.env.CHECK_SHOT)await p.locator('#futureAllocation').screenshot({path:'/tmp/score11.png'});
  assert(await p.evaluate(()=>{
   weightQqq.value=11;weightQqq.dispatchEvent(new Event('input',{bubbles:true}));
   return allocationPresets.children[0].dataset.invalid==='true'&&futureAllocation.hidden;
  }));
  assert.deepEqual(errors,[]);
  console.log('Scorecard, inflation, stages and invalid plan passed');
 }finally{await browser.close()}
})();
