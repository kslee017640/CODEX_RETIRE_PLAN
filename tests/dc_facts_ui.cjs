const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:360,height:820},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await p.setContent(require('node:fs').readFileSync(__dirname+'/../index.html','utf8'));
  await p.click('#dcFactsTab',{timeout:4000});
  assert(await p.isVisible('#dcFactsPanel'));
  assert.equal(await p.locator('#dcFundSelect option').count(),9);
  for(let i=0;i<9;i++){
   await p.selectOption('#dcFundSelect',String(i));
   const d=await p.evaluate(()=>[dcFactBody.textContent,document.body.scrollWidth,[...document.querySelectorAll('[data-slice] b')].reduce((s,b)=>s+parseFloat(b.textContent),0)]);
   assert(!/NaN|undefined|미확인/.test(d[0]),d[0]);assert(d[1]<=360);assert(Math.abs(d[2]-100)<.01);
   await p.locator('[data-slice="1"]').click();
   assert.equal(await p.locator('#sliceWeight').innerText(),await p.locator('[data-slice="1"] b').innerText());
  }
  await p.click('#dcFundNext');assert.equal(await p.inputValue('#dcFundSelect'),'0');
  await p.click('#dcFundPrev');assert.equal(await p.inputValue('#dcFundSelect'),'8');
  await p.evaluate(()=>{document.querySelector('[data-tone=dark]').click();dcFactsPanel.scrollIntoView()});
  if(process.env.SHOT)await p.screenshot({path:'/tmp/facts161.png'});
  await p.setViewportSize({width:1280,height:900});
  await p.evaluate(()=>dcFactsPanel.scrollIntoView());
  if(process.env.SHOT)await p.screenshot({path:'/tmp/facts161d.png'});
  await p.click('#labTab');assert(!await p.isVisible('#dcFactsPanel'));
  await p.evaluate(()=>{futureModeTab.click();futureYears.value=1;futurePaths.value=1000;labTab.click();labStep.value=20;labRun.click()});
  await p.waitForFunction(()=>!labRun.disabled,null,{timeout:60000});
  const link=p.locator('#labLead [data-fact]').first();
  const id=await link.getAttribute('data-fact');
  await link.click();
  assert.equal(await p.inputValue('#dcFundSelect'),id);
  assert(await p.isVisible('#dcFactsPanel'));
  await p.click('#labTab');
  assert(await p.isVisible('#labLead'));
  assert.deepEqual(errors,[]);
  console.log('9 funds, quotes, costs, volume, charts and navigation passed');
 }finally{await b.close()}
})();
