// Run with Playwright and Chromium available.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(require('node:fs').readFileSync(__dirname+'/../index.html','utf8'));
  await page.evaluate(()=>{document.querySelector('[data-tone=dark]').click();futureModeTab.click();futurePaths.value='1000';futureYears.value='2'});
  for(const [choice,model,history] of [[0,'gbm','actual'],[1,'bootstrap6','actual'],[2,'gbm','vig'],[3,'bootstrap','actual']]){
   await page.evaluate(([choice,model,history])=>{
    allocationPresets.children[choice%3].click();
    if(choice===3){weightQqq.value=49;weightSox.value=31;weightSox.dispatchEvent(new Event('input',{bubbles:true}));}
    futureModel.value=model;schdHistory.value=history;futureRun.click();
   },[choice,model,history]);
   await page.waitForFunction(()=>!futureResults.hidden&&futureAllocation.querySelector('svg'));
   const result=await page.evaluate(()=>{
    stopExtra.click();
    const details=futureAllocation.querySelector('details');
    const folded=!details.open;
    details.querySelector('summary').click();
    const dc=nextPulse.querySelectorAll('.pulse-stats b')[1].textContent;
    const amounts=[...futureAllocation.querySelectorAll('.alloc-grid strong')].slice(0,3).map(el=>el.textContent);
    return {dc,amounts,caption:nextPulse.textContent,folded,expanded:futureAllocation.innerText.includes('하위 10%'),width:document.body.scrollWidth};
   });
   assert.equal(await page.locator('#nextPulse .dc-hero').textContent(),result.dc);
   assert.match(await page.locator('#nextPulse .risk-pair').textContent(),/하위 10% 경계.*DB를 웃돈 경로/s);
   assert.match(await page.locator('#nextPulse .result-reading').textContent(),/최종 중앙값.*하위 10% 경계는 DB/);
   assert.match(await page.locator('#futureAllocation .result-reading').textContent(),/하위 10% 경계/);
   if(choice<3)assert.equal(result.dc,result.amounts[choice]);
   else assert.match(result.caption,/직접 설정/);
   assert(result.caption.includes(history==='vig'?'2006-11':'2011-10'));
   assert(result.folded&&result.expanded&&result.width<=360);
   assert(await page.evaluate(()=>{const selected=allocationPresets.querySelector('[aria-pressed="true"]');selected.click();if(futureResults.hidden)return false;[...allocationPresets.children].find(b=>b!==selected).click();return futureResults.hidden&&nextPulse.hidden&&planOutputTitle.parentElement.hidden}));
   console.log(choice,model,history,result.dc);
  }
  const stable=async()=>{
   await page.evaluate(()=>{allocationPresets.children[0].click();futureModel.value='gbm';futureRun.click()});
   await page.waitForFunction(()=>!futureResults.hidden&&futureAllocation.querySelector('svg'));
   return page.evaluate(()=>{stopExtra.click();return nextPulse.querySelector('.dc-hero').textContent});
  };
  const before=await stable();
  await page.evaluate(()=>{
   for(const i of [1,2]){
    allocationPresets.children[i].click();
    weightQqq.value=60;weightSox.value=20;weightSp500.value=20;weightSchd.value=0;
    weightSchd.dispatchEvent(new Event('input',{bubbles:true}));
   }
  });
  assert.equal(await stable(),before);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
