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
  assert.equal(await page.inputValue('#futureYears'),'15');
  await page.evaluate(()=>{document.querySelector('[data-tone=dark]').click();futureModeTab.click();futurePaths.value='1000';futureRun.click()});
  await page.waitForSelector('#termStop',{timeout:60000});
  await page.evaluate(()=>termStop.click());
  await page.click('#termContent button');
  await page.waitForSelector('#termCompare[data-ready]',{timeout:90000});
  const read=()=>page.evaluate(()=>[...termContent.querySelectorAll('.termYear')].map(el=>[...el.querySelectorAll('b')].map(b=>b.title)));
  const amounts=await read();
  console.log(amounts);
  assert.equal(amounts.length,4);
  assert(amounts.every(a=>a.length===3));
  assert.equal(await page.locator('#termContent details').count(),4);
  await page.evaluate(()=>{termCompare.scrollIntoView();termContent.querySelectorAll('details').forEach(d=>d.open=true)});
  assert(await page.evaluate(()=>document.body.scrollWidth<=360));
  if(process.env.SHOT)await page.locator('#termCompare').screenshot({path:'/tmp/term.png'});
  await page.evaluate(()=>{futureYears.value=10;futureYears.dispatchEvent(new Event('input',{bubbles:true}));futureRun.click()});
  await page.waitForSelector('#termCompare[data-ready]',{timeout:90000});
  assert.deepEqual(await read(),amounts);
  assert.deepEqual(errors,[]);
  console.log('Term comparison, restart and selected horizon equivalence passed');
 }finally{await browser.close()}
})();
