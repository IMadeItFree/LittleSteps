const {chromium}=require("playwright"), assert=require("assert").strict, path=require("path"),fs=require("fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--no-sandbox']});
 const root=path.resolve(__dirname,"../app/src/main/assets"),out=process.argv[2]||'build/screens';
 fs.mkdirSync(out,{recursive:true});
 const p=await browser.newPage({viewport:{width:393,height:812},deviceScaleFactor:2,hasTouch:true,reducedMotion:'reduce',isMobile:true,timezoneId:'America/New_York'});
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});p.on("console",m=>{if(m.type()==='error')console.error(m.text())});
 p.setDefaultTimeout(8000);
 await p.clock.setFixedTime(new Date("2026-12-26T21:00:00Z"));
 await p.route("**/*",r=>r.fulfill({path:root+new URL(r.request().url()).pathname}));
 await p.addInitScript(()=>{
  window.Native={load:()=>localStorage.getItem("test"),save:v=>{localStorage.setItem("test",v);return true},night:()=>{},widget:v=>window.w=JSON.parse(v),reminders:v=>window.al=JSON.parse(v),pick:k=>window.pick=k,exportFile:(n,s)=>window.saved=s,print:s=>window.output=s,notificationsEnabled:()=>true}
 });
 const shot=async(name)=>{await p.waitForTimeout(295);await p.screenshot({path:out+'/'+name+'.png'});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+name)};
 const tap=async act=>p.locator('[data-act="'+act+'"]').last().click();
 const fill=async (k,v)=>p.locator('[name="'+k+'"]').fill(v);
 const send=()=>p.locator('form button[type=submit]').first().click();
 const state=()=>p.evaluate(()=>JSON.parse(Native.load()));
 try{
 await p.goto('https://appassets.androidplatform.net/index.html');await p.evaluate(()=>document.fonts.ready);await shot('welcome');
 await tap('agree');await shot('profile');await fill('name','Olive');await fill('birth','2026-09-12');await send();await shot('empty');
 await tap('log:bottle');await fill('volume','3.5');await shot('bottle');await send();await tap('log:diaper');await send();
 await tap('log:nursing');await tap('start:nursing:Left');await p.reload();let t=(await state()).timers[0];await tap('flip:'+t.id);await tap('pause:'+t.id);assert((await state()).timers[0].paused);await tap('pause:'+t.id);await tap('end:'+t.id);
 await tap('log:sleep');await tap('start:sleep');t=(await state()).timers[0];await tap('end:'+t.id);
 await tap('more');await tap('log:growth');await fill('weight','12.45');await send();
 await tap('more');await tap('log:milestone');await fill('name','First laugh');await send();
 await tap('more');await tap('log:postpartum');await fill('note','<private>');await send();
 await tap('more');await tap('log:other');await fill('note','<img src=x>');await send();
 assert.equal((await state()).entries.length,8);
 await tap('reminders');await fill('name','Care');await send();assert.equal(await p.evaluate(()=>al.length),1);
 await tap('tab:family');await tap('widget');assert.equal(await p.evaluate(()=>w.name),'Olive');
 await tap('share');await tap('seal:share');await fill('pass','testing 123456789');await fill('again','testing 123456789');await send();
 await p.waitForFunction(()=>window.saved,null,{timeout:30000});
 assert.equal(await p.evaluate(async()=>(await Pack.open(saved,'testing 123456789')).entries.length),7);
 await p.evaluate(()=>receiveFile('backup',saved));await fill('pass','testing 123456789');await send();await p.locator('[data-act=merge]').waitFor({timeout:30000});await tap('merge');assert.equal((await state()).entries.length,8);
 await tap('tab:insights');await tap('report');await send();assert(await p.evaluate(()=>output.includes('&lt;img src=x&gt;')&&!output.includes('private')));
 await tap('tab:family');await tap('nara');await tap('pickNara');
 let csv='Type,Start Date/time,Note\nDiaper,2026-10-01 08:00,Test\nSleep,2026-10-01 09:00,Nap';
 await p.evaluate(s=>receiveFile('nara',s),csv);await shot('csv');await tap('import');assert.equal((await state()).entries.length,10);
 await p.evaluate(s=>receiveFile('nara',s),csv);assert.equal(await p.locator('[data-act=import]').count(),0);await tap('close');
 await tap('tab:family');await tap('newProfile');await fill('name','Robin');await p.locator('[value=Expecting]').check();await fill('due','2027-09-10');await send();assert.equal((await state()).profiles.length,2);assert(await p.locator('.dueCard').isVisible());await tap('log:pregnancy');await fill('note','Visit');await send();
 await tap('profiles');await tap('select:'+(await state()).profiles[0].id);
 await tap('log:pump');await fill('volume','2.5');await send();
 await tap('log:solid');await fill('name','Banana');await send();
 await tap('more');await tap('log:routine');await fill('name','Bath');await send();
 await tap('more');await tap('log:vaccine');await fill('name','Example vaccine');await send();
 await tap('log:medicine');await fill('name','Test medication');await fill('dose','As recorded');
 await p.locator('button[value=remind]').click();assert.equal(await p.locator('input[name=name]').inputValue(),'Test medication');
 assert.equal(await p.locator('input[name=at]').inputValue(),'');await fill('at','2026-12-27T13:00');await send();
 assert.equal(await p.evaluate(()=>al.length),2);let meds=(await state()).entries.find(e=>e.type==='medicine');
 await tap('tab:timeline');await tap('edit:'+meds.id);await fill('name','Updated');await send();assert.equal((await state()).entries.find(e=>e.id===meds.id).name,'Updated');
 await tap('edit:'+meds.id);await tap('delete:'+meds.id);await tap('remove:'+meds.id);assert((await state()).entries.find(e=>e.id===meds.id).deleted);
 await tap('tab:family');await tap('units');await tap('tab:today');await tap('log:bottle');assert(await p.getByText('Amount (mL)').count());await tap('close');await tap('tab:family');await tap('units');await tap('tab:today');
 assert.equal(new Set((await state()).entries.map(e=>e.type)).size,14);
 // Visually review the dashboard with synthetic example records in the test browser only.
 await p.evaluate(()=>{
 const n=Date.now(),m=S.current;
 let rows=[];
 for(let i=0;i<7;i++){
  function add(type,ago,extra={}){rows.push({id:id(),at:n-i*day-ago*minute,profile:m,updated:n,note:'',type,...extra})}
  add('bottle',47,{volume:103.5,milk:'Breast milk'});add('diaper',82,{diaper:'Wet'});add('sleep',136,{end:n-i*day-88*minute});add('growth',300,{weight:5.86-i*.045});
  for(let j=0;j<[2,4,3,5,3,4,2][i];j++)add('bottle',240+120*j,{volume:96,milk:'Formula'});
 }
 save({alarms:[],entries:rows})
 });
 await p.waitForTimeout(3410);await shot('today');await tap('night');await shot('night');await tap('more');await shot('darkgrid');await tap('close');await tap('night');await tap('tab:timeline');await shot('timeline');await tap('tab:insights');await shot('insights');
 await p.locator('#stats').selectOption('bottle');await shot('volumes');await tap('tab:family');await shot('family');await tap('tab:today');await tap('more');await shot('all');await tap('close');
 for(const width of [320,360,430]){await p.setViewportSize({width,height:760});await shot('screen'+width)}
 await p.evaluate(()=>localStorage.setItem('test','oops'));await p.reload();assert(await p.getByText('Couldn’t open your records').isVisible());assert.equal(await p.evaluate(()=>Native.load()),'oops');
 assert(!errors.length);console.log('PASS onboarding, baby logs, persistent timers, multi-profile, reminders, Nara import, deduplication, file exchange, reports, screenshots')
 }catch(e){await p.screenshot({path:out+'/error.png'});console.error(e);process.exitCode=1}finally{await browser.close()}
})();
