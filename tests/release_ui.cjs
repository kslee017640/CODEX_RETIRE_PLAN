const assert=require('node:assert/strict'),{chromium}=require('playwright');
const file='https://retirement.test/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:360,height:810},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url()===file?r.fulfill({path:__dirname+'/../index.html',contentType:'text/html'}):r.abort());
  await p.goto(file);
  const ev=fn=>p.evaluate(fn);
  assert.equal(await ev(()=>rememberSettings.checked),false);
  await ev(()=>{profileEdit.open=true;rememberSettings.click()});
  await p.fill('#planInitial','210000000');
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('retirement-lab-inputs-v1'))?.config.initial===210000000,null,{timeout:4000});
  await p.reload();
  assert.equal(await ev(()=>planInitial.value),'210000000');
  await ev(()=>rememberSettings.click());
  await p.reload();
  assert.equal(await ev(()=>planInitial.value),'170000000');
  await ev(()=>{
   futureModeTab.click();payLink.click();futureWageGrowth.value=4;
   futureWageGrowth.dispatchEvent(new Event('input',{bubbles:true}));
   payLink.click();payLink.click();
  });
  assert.equal(await ev(()=>futureWageGrowth.value),'4');
  await ev(()=>payLink.click());
  for(const mode of ['gbm','bootstrap6']){
   await p.evaluate(mode=>{
    futureModeTab.click();futureYears.value=3;futurePaths.value=1000;futureModel.value=mode;
    futureModel.dispatchEvent(new Event('change'));futureRun.click();
   },mode);
   await p.waitForFunction(()=>!futureResults.hidden);
   const data=await ev(()=>{
    stopExtra.click();
    const val=s=>nextPulse.querySelector(s).textContent;
    const original=val('.real-value');
    inflation.value=inflation.value==='5'?'2':'5';inflation.dispatchEvent(new Event('input',{bubbles:true}));
    return [val('.dc-hero'),val('.risk-pair b'),val('.pulse-stats b'),val('.risk-pair'),original!==val('.real-value'),nextPulse.querySelector('.dc-band').getAttribute('points')];
   });
   assert.match(data[3],/납입 원금 미달[\d.]+%/);
   assert(data[4]&&!/NaN|Infinity/.test(data[5]));
   assert.equal(await ev(()=>document.body.scrollWidth),360);
   assert(await ev(()=>{
    nextPulse.querySelector('.hero-more').open=true;
    nextPulse.querySelector('.pulse-tools button').click();
    const ok=zoomDialog.open&&zoomDate.textContent.includes('가운데 80%');
    zoomDialog.close();return ok;
   }));
   await ev(()=>{futureRun.click();if(futureResults.hidden)throw Error('Unexpected rerun');dcEntryModeTab.click();dcEntryMode.value='future';dcEntryMode.dispatchEvent(new Event('input',{bubbles:true}));dcEntryRun.click()});
   await p.waitForFunction(()=>!dcEntryResults.hidden);
   const [dc,db]=await ev(()=>[dcEntryChartRows.firstElementChild.innerText,dcEntryChartRows.lastElementChild.innerText]);
   assert(dc.includes(data[0])&&dc.includes(data[1])&&db.includes(data[2]),mode);
   console.log(mode,'DC and DB match',data.slice(0,3));
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();
