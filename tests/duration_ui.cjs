const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:360,height:800},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent(fs.readFileSync(__dirname+'/../index.html','utf8'));
  await p.evaluate(()=>{dcEntryModeTab.click();dcEntryRun.click()});
  for(const years of [15,5,1]){
   if(years!==15)await p.evaluate(n=>{
    document.querySelector('[data-tone=dark]').click();
    dcEntryMode.value='future';dcEntryMode.dispatchEvent(new Event('input',{bubbles:true}));
    futureYears.value=n;futurePaths.value=1000;dcEntryRun.click();
   },years);
   await p.waitForFunction(()=>!dcEntryResults.hidden);
   assert.equal(await p.locator('#dcEntryDuration option').count(),years);
   assert.equal(await p.isVisible('#durationPicks'),years>1);
   if(years>1){
    await p.click('#durationPicks button:last-child');
    assert.equal(await p.inputValue('#dcEntryDuration'),await p.getAttribute('#durationPicks button:last-child','data-duration'));
    await p.evaluate(()=>{dcEntryDurationDetails.open=true;dcEntryDurationRows.lastElementChild.click()});
    assert.equal(await p.inputValue('#dcEntryDuration'),String(years*12));
    assert((await p.innerText('#dcEntryChartRows')).includes(years+'년'));
   }
   const text=await p.innerText('#dcEntryDurationSelected');
   assert.match(text,years===15?/일시매수 대비 최종 금액/:/중앙값.*경로.*%/s);
   assert.equal(await p.evaluate(()=>document.body.scrollWidth),360);
  }
  assert.deepEqual(errors,[]);
  console.log('DC duration selection, paired comparison and mobile sizing passed');
 }finally{await b.close()}
})();
