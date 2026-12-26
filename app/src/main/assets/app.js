'use strict';
const $=s=>document.querySelector(s),E=escapeText,copy=x=>JSON.parse(JSON.stringify(x));
let S={welcomed:false,profiles:[],entries:[],timers:[],alarms:[],current:'',us:true,dark:false,widget:false};
let tab='today',when=midnight(Date.now()),filter='',limit=35,page=0,rangeKey='feeds',metric='weight',formPhoto='',infile='',incoming=null,importRows=[],order='MDY',toastJob,modalId='',lastDay=iso(Date.now());
const profiles=()=>S.profiles.filter(p=>!p.deleted);
const active=()=>profiles().find(p=>p.id===S.current)||profiles()[0];
const entries=()=>S.entries.filter(e=>e.profile===active()?.id&&!e.deleted).sort((a,b)=>b.at-a.at||b.updated-a.updated);
const timers=()=>S.timers.filter(t=>t.profile===active()?.id);
const alarms=()=>S.alarms.filter(t=>t.profile===active()?.id&&t.at>Date.now()).sort((a,b)=>a.at-b.at);
const snapshot=()=>({profiles:S.profiles,entries:S.entries});
const feed=t=>['bottle','nursing'].includes(t);
const btn=(act,caption,cls='primary',args='')=>'<button type="button" class="'+cls+'" data-act="'+E(act)+'" '+args+'>'+caption+'</button>';
const ib=(act,ico,name,cls='circle')=>btn(act,icon(ico),cls,'aria-label="'+E(name)+'"');
const ok=(txt='Save')=>'<button type="submit" class="primary">'+txt+'</button>';
const field=(title,key,value='',type='text',attr='')=>'<label>'+title+'<input name="'+key+'" type="'+type+'" value="'+E(value)+'" '+attr+'></label>';
const options=(title,key,arr,value)=>'<fieldset><legend>'+title+'</legend><div class="choices">'+arr.map(x=>'<label><input type="radio" name="'+key+'" value="'+E(x)+'" '+(x===value?'checked':'')+' required><span>'+E(x)+'</span></label>').join('')+'</div></fieldset>';
const hint=t=>'<p class="hint">'+t+'</p>';
const badge=(t,z=24)=>'<i class="badge '+t+'">'+icon(t,z)+'</i>';
const quick=t=>btn(t==='more'?'more':'log:'+t,badge(t,27)+'<b>'+(types[t]||'More')+'</b>','quick');
const title=(s,a='')=>'<div class="section"><h2>'+s+'</h2>'+a+'</div>';
const row=(a,i,t,sub='')=>btn(a,badge(i)+'<span><strong>'+E(t)+'</strong>'+(sub?'<small>'+E(sub)+'</small>':'')+'</span>'+icon('right',19),'row');
const empty=(heading,s)=>'<div class="empty"><strong>'+E(heading)+'</strong>'+hint(s)+'</div>';
function notice(t){
 $('#notice').textContent=t;$('#notice').classList.add('up');clearTimeout(toastJob);
 toastJob=setTimeout(()=>$('#notice').classList.remove('up'),3300)
}
function closeModal(){
 $('#modal').innerHTML='';modalId='';formPhoto='';document.body.classList.remove('modal');infile='';incoming=null;importRows=[]
}
function sheet(id,heading,content){
 modalId=id;document.body.classList.add('modal');
 $('#modal').innerHTML='<div class="shade" data-act="close"></div><section class="sheet" role="dialog" aria-label="'+E(heading)+'" aria-modal="true"><div class="cap"><h2>'+E(heading)+'</h2>'+ib('close','x','Close')+'</div><div class="inner">'+content+'</div></section>'
}
function ask(msg,act,caption){
 sheet('confirm','Please confirm',hint(E(msg))+btn(act,caption,'primary red')+btn('close','Cancel','ghost'))
}
function currentTitle(t,rows){
 const a=rows.find(e=>t==='bottle'?feed(e.type):t===e.type);
 return a
}
function syncWidget(){
 let p=active(),rs=entries(),val=t=>{let a=currentTitle(t,rs);return a?iso(a.at).slice(5)+' '+time(a.at):'—'};
 Native.widget(JSON.stringify(p&&S.widget?{name:p.name,feed:val('bottle'),diaper:val('diaper'),sleep:val('sleep')}:{name:'LittleSteps',feed:'—',diaper:'—',sleep:'—'}))
}
function schedule(){
 Native.reminders(JSON.stringify(S.alarms.filter(a=>a.at>Date.now()&&profiles().some(p=>p.id===a.profile)).map(a=>({id:a.id,at:a.at,title:'LittleSteps',body:'You have a care reminder. Tap for details.'}))))
}
function save(patch,msg,stay=false){
 const next=Object.assign({},S,patch);
 try{
  let raw=JSON.stringify(next);
  if(new TextEncoder().encode(raw).length>24*1024*1024)throw Error('Local data is full. Back up and remove some photos first.');
  if(!Native.save(raw))return false
 }catch(err){notice(err.message||'Could not save changes');return false}
 S=next;if(!stay)closeModal();render();
 if(patch.alarms)schedule();
 if(patch.entries||patch.profiles||patch.current||patch.widget!==undefined)syncWidget();
 if(msg)notice(msg);return true
}
function switchTab(t){tab=t;limit=35;filter='';when=midnight(Date.now());closeModal();render();window.scrollTo(0,0)}
function topbar(){
 return '<header>'+brand()+'<div class="actions">'+ib('night',S.dark?'sun':'moon',S.dark?'Light mode':'Night mode')+ib('reminders','bell','Reminders','circle'+(alarms().length?' unread':''))+'</div></header>'
}
function welcome(){
 return '<main class="welcome">'+brand()+'<div class="greeting">'+fox()+'<h1>Welcome to<br>LittleSteps</h1><p>Nara Baby wants $99.99 for lifetime access.</p><p>Apparently, diapers weren’t expensive enough.</p></div><div class="bottom"><b>Every feature is free. Forever.</b>'+btn('agree','Damn, that’s crazy.')+'</div></main>'
}
function setup(){
 return '<main class="intro">'+brand()+'<div class="cover">'+fox()+'</div><h1>Who’s joining us?</h1>'+hint('Add a little one or start a pregnancy journal. You can add more profiles later.')+profileForm()+
 btn('receive','Open a LittleSteps family file','ghost')+hint('No account needed. Records stay on this device until you export them.')+'</main>'
}
function profileForm(p={}){
 return '<form data-kind="profile" data-id="'+(p.id||'')+'">'+
 field('First name or nickname','name',p.name,'text','required maxlength="32" placeholder="Baby’s name" autocomplete="off"')+
 options('Stage','stage',['Born','Expecting'],p.due?'Expecting':'Born')+
 '<div id="birth" '+(p.due?'hidden':'')+'>'+field('Birth date (optional)','birth',p.birth,'date','max="'+iso(Date.now())+'"')+'</div><div id="due" '+(p.due?'':'hidden')+'>'+field('Due date','due',p.due,'date')+'</div>'+
 (!active()?options('Measurements','units',['US','Metric'],S.us?'US':'Metric'):'')+ok(p.id?'Save profile':active()?'Add profile':'Get started')+'</form>'+
 (p.id?btn('erase:'+p.id,'Remove profile','ghost danger'):'')
}
function liveCard(t){
 let controls=t.type==='nursing'?btn('flip:'+t.id,'Switch to '+(t.side==='Left'?'right':'left'),'outline')+ib('pause:'+t.id,t.paused?'play':'pause',t.paused?'Resume':'Pause'):'';
 return '<section class="live">'+badge(t.type)+'<div class="stretch"><b>'+types[t.type]+(t.side?' · '+t.side:'')+(t.paused?' · Paused':'')+'</b><div class="digits" data-timer="'+t.id+'">'+digital(tickTimer(t).elapsed)+'</div></div>'+ib('cancelTimer:'+t.id,'x','Discard timer')+'<div class="line">'+controls+btn('end:'+t.id,'Finish','primary')+'</div></section>'
}
function historyItem(e){
 let d=detail(e);
 return btn('edit:'+e.id,badge(e.type,22)+'<span><strong>'+E(types[e.type])+'</strong><small>'+E(d)+'</small></span>'+(e.photo?'<img class="tiny" alt="Photo" src="'+E(e.photo)+'">':'')+'<time>'+time(e.at)+'</time>'+icon('right',16),'row record')
}
function dueCard(p){
 const days=dayGap(new Date(p.due+'T12:00'),Date.now());
 const message=days===0?'Due date today':days>0?days+' day'+(days===1?'':'s')+' until due date':'Due date passed';
 return '<section class="panel dueCard">'+row('profile','calendar',message,'Update due date or record birth')+'</section>'
}
function today(){
 let p=active(),rows=entries(),start=midnight(Date.now()),todayRows=rows.filter(e=>e.at>=start&&e.at<midnight(start,1)),first=rows[0];
 let expecting=!!p.due;
 return '<div class="hero"><div class="heroText"><div class="eyebrow">'+new Date().toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})+'</div>'+
 btn('profiles','<span>'+E(p.name)+'</span>'+icon('down',22),'name')+'<div>'+age(p)+'</div></div>'+fox()+'</div>'+
 (!expecting?'<section class="summary">'+['bottle','diaper','sleep'].map((t,i)=>{
 let a=currentTitle(t,rows),running=timers().find(u=>t==='bottle'?u.type==='nursing':u.type===t);
 return btn('log:'+t,'<div>'+icon(t,18)+['Last feed','Diaper','Sleep'][i]+'</div><b>'+(running?'Ongoing':a?ago(a.at):'—')+'</b>','plain')
 }).join('')+'</section>':dueCard(p))+timers().map(liveCard).join('')+
 (alarms().length?btn('reminders',icon('bell',19)+'<span>'+E(alarms()[0].name)+'</span><b>'+ (iso(alarms()[0].at)===iso(Date.now())?'':date(alarms()[0].at)+' ')+time(alarms()[0].at)+'</b>','remind'):'')+
 title('Quick log',btn('more','All activities '+icon('right',16),'link'))+
 '<div class="grid">'+(expecting?['pregnancy','routine','medicine','more']:['bottle','nursing','diaper','sleep','pump','solid','medicine','more']).map(quick).join('')+'</div>'+
 title('Today’s log',btn('tab:timeline','Timeline '+icon('right',16),'link'))+
 (todayRows.length?'<div class="panel">'+todayRows.slice(0,6).map(historyItem).join('')+'</div>':empty('A fresh start',first?'Nothing logged today. Your earlier records are in Timeline.':'Tap a quick log above to add your first activity.'))+
 (todayRows.length>6?btn('tab:timeline','View all '+todayRows.length+' records','ghost'):'')
}
function timeline(){
 const dates=when!==0,items=entries().filter(e=>(!dates||iso(e.at)===iso(when))&&(!filter||e.type===filter));let last='';
 return '<h1>Timeline</h1><div class="filters">'+(dates?ib('day:-1','left','Previous day')+'<label class="pick">'+icon('calendar',19)+(iso(when)===iso(Date.now())?'Today':date(when))+'<input aria-label="Choose date" type="date" id="datepick" value="'+iso(when)+'"></label>'+ib('day:1','right','Next day'):'')+btn('allDates',dates?'All dates':'Back to today','outline')+'</div><div class="filters"><select id="filter" aria-label="Activity filter"><option value="">All activities</option>'+Object.keys(types).map(t=>'<option value="'+t+'" '+(filter===t?'selected':'')+'>'+types[t]+'</option>').join('')+'</select>'+btn(filter?'log:'+filter:'more',icon('plus',17)+'Add entry','primary')+'</div>'+
 (items.length?items.slice(0,limit).map(e=>{
 const h=!dates&&iso(e.at)!==last?'<h3>'+date(e.at)+'</h3>':'';last=iso(e.at);return h+historyItem(e)
 }).join('')+(items.length>limit?btn('moreItems','Load more','outline'):''):empty('No matching records','Try another day or choose All dates.'))
}
function measureSelect(obj,v,id){return '<select id="'+id+'" aria-label="Chart metric">'+Object.entries(obj).map(([key,s])=>'<option '+(key===v?'selected':'')+' value="'+key+'">'+s+'</option>').join('')+'</select>'}
function insights(){
 const stats={feeds:'Feeds',bottle:'Bottle volume',diaper:'Diapers',sleep:'Sleep',nursing:'Nursing time',pump:'Pumped milk'};
 const rs=entries(),k=rangeKey,fmt=n=>['pump','bottle'].includes(k)?amount('volume',n):['sleep','nursing'].includes(k)?span(n):n;
 const days=Array.from({length:7},(_,i)=>midnight(Date.now(),i-6+page*7)),v=days.map(d=>summary(rs,d)[k]),max=Math.max(1,...v);
 const growth=rs.filter(e=>e.type==='growth'&&e[metric]!=null).slice(0,12).reverse();
 const vals=growth.map(e=>e[metric]),lo=Math.min(...vals),hi=Math.max(...vals);
 return '<h1>Insights</h1>'+hint(E(active().name)+' · Completed entries only')+
 '<div class="panel stats">'+measureSelect(stats,k,'stats')+'<div class="line">'+ib('week:-1','left','Previous week')+'<b>'+date(days[0]).split(',')[0]+' – '+date(days[6])+'</b>'+(page===0?'<i class="circle"></i>':ib('week:1','right','Next week'))+'</div>'+
 '<div class="bars">'+days.map((d,i)=>btn('showDay:'+d,'<small>'+E(fmt(v[i]))+'</small><div class="bar" style="height:'+Math.max(3,88*v[i]/max)+'px"></div><small>'+new Date(d).toLocaleDateString('en-US',{weekday:'short'})+'</small>','barBox')).join('')+'</div>'+
 hint('Total '+fmt(v.reduce((a,b)=>a+b,0))+' · Tap a day to open its log. Feeds count bottles and nursing sessions.')+'</div>'+
 title('Growth',btn('log:growth',icon('plus',16)+'Add measurement','link'))+
 '<div class="panel stats">'+measureSelect(axis,metric,'metric')+(growth.length?
 '<svg viewBox="0 0 300 110" width="100%" aria-label="Measurements by date"><path d="M10 20H290M10 55H290M10 90H290" stroke="currentColor" opacity=".13"/>'+
 (()=>{let pts=growth.map((e,i)=>[growth.length===1?150:10+280*(e.at-growth[0].at)/(growth[growth.length-1].at-growth[0].at||1),hi===lo?55:90-70*(vals[i]-lo)/(hi-lo)]);return '<polyline fill="none" stroke="currentColor" stroke-width="2.5" points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+pts.map(p=>'<circle r="4" fill="#e79254" cx="'+p[0]+'" cy="'+p[1]+'"/>').join('')})()+'</svg>'+
 '<div class="line"><span>'+date(growth[0].at)+'</span><span>'+date(growth[growth.length-1].at)+'</span></div>'+
 growth.slice().reverse().map(e=>btn('edit:'+e.id,date(e.at)+' · '+amount(metric,e[metric]),'mini')).join(''):
 hint('Add a measurement to start a personal trend chart.'))+'</div>'+
 '<br>'+btn('report',icon('print',19)+'Pediatrician report')
}
function family(){
 return '<h1>Family</h1>'+title('Profiles',btn('newProfile',icon('plus',18)+'Add','link'))+'<div class="panel">'+profiles().map(p=>row('select:'+p.id,S.current===p.id?'check':'family',p.name,age(p)+(S.current===p.id?' · Active':''))).join('')+row('profile','other','Edit current profile','Update name, due date or birthday')+'</div>'+
 title('Parent journal')+'<div class="panel">'+row('log:pregnancy','pregnancy','Pregnancy','Visits, appointments and notes')+row('log:postpartum','postpartum','Postpartum','Recovery, mood and daily check-ins')+'</div>'+
 title('Care tools')+'<div class="panel">'+row('reminders','bell','Reminders','Medicine and other care tasks')+row('memories','milestone','Milestones & photos')+row('report','print','Pediatrician report','Save a PDF or print')+'</div>'+
 title('Data & settings')+'<div class="panel">'+row('share','share','Share with a caregiver','Send or merge a protected family file')+row('backup','lock','Back up or restore','All profiles and journals')+row('nara','import','Import from Nara Baby','Review a CSV export')+row('units','growth','Measurements',S.us?'US · fl oz, lb, in':'Metric · mL, kg, cm')+row('widget','today','Home widget details',S.widget?'Showing name and latest times':'Hidden for privacy')+row('about','gear','About LittleSteps','Rebelware · Version 1.0.1')+'</div>'
}
function render(){
 document.body.classList.toggle('dark',S.dark);Native.night(S.dark);
 if(!S.welcomed){$('#app').innerHTML=welcome();return}
 if(!active()){$('#app').innerHTML=setup();return}
 const tabs={today:'Today',timeline:'Timeline',insights:'Insights',family:'Family'};
 $('#app').innerHTML='<main>'+topbar()+({today,timeline,insights,family}[tab])()+'</main><nav>'+Object.keys(tabs).map(k=>btn('tab:'+k,icon(k,24)+tabs[k],tab===k?'selected':'')).join('')+'</nav>'
}

function more(){
 sheet('more','All activities','<div class="grid">'+Object.keys(types).map(quick).join('')+'</div>'+btn('reminders',icon('bell',20)+'Set a reminder','outline'))
}
function selection(){
 sheet('profiles','Choose a profile',profiles().map(p=>row('select:'+p.id,p.id===S.current?'check':'family',p.name,age(p))).join('')+btn('newProfile','Add another profile'))
}
function renderPhoto(){
 const img=$('#photo');if(!img)return;
 img.innerHTML=formPhoto?'<img class="memory" src="'+E(formPhoto)+'" alt="Milestone photo">'+btn('removePhoto','Remove photo','ghost'):btn('photo',icon('photo',19)+'Add a photo','outline')
}
function log(t,old){
 if(!active()||!Object.prototype.hasOwnProperty.call(types,t))return;
 const e=old||{},now=Date.now(),dated=tab==='timeline'&&when&&iso(when)!==iso(now),start=dated?+new Date(iso(when)+'T'+local(now).slice(11)):now;
 let controls='',content='',timed=t==='sleep'||t==='nursing',running=timers().find(a=>a.type===t);
 formPhoto=e.photo||'';
 if(timed&&!old){
  controls=running?liveCard(running):'<div class="line">'+(t==='sleep'?btn('start:sleep',icon('play',18)+'Start sleep now'):['Left','Right'].map(s=>btn('start:nursing:'+s,icon('play',16)+'Start '+s.toLowerCase())).join(''))+'</div>';
  controls+='<h3>Log a finished session</h3>'
 }
 const measure=k=>field((axis[k]||'Amount')+' ('+unit(k)+')',k,e[k]!=null?display(k,e[k]):'','number','inputmode="decimal" step="any" min="0.001" max="99999" placeholder="—"');
 const named=(label,ph,required=true)=>field(label,'name',e.name,'text','maxlength="250" placeholder="'+ph+'" '+(required?'required':''));
 if(t==='bottle'||t==='pump')content=measure('volume')+(t==='bottle'?options('Milk','milk',['Breast milk','Formula','Other'],e.milk||(!old?'Breast milk':'')):'');
 if(t==='nursing')content+=options('Side','side',['Left','Right','Both'],e.side||(!old?'Left':''))+(old?hint(E(detail(e))):'');
 if(t==='diaper')content=options('Change','diaper',['Wet','Dirty','Both','Dry'],e.diaper||(!old?'Wet':''));
 if(t==='growth')content=fields.map(measure).join('');
 if(t==='solid')content=named('Food','e.g. Mashed banana');
 if(t==='medicine'||t==='vaccine')content=named(t==='medicine'?'Medication':'Vaccine','Enter name')+field('Dose as given (optional)','dose',e.dose,'text','maxlength="150" placeholder="Include units"');
 if(t==='routine')content=named('Activity','e.g. Tummy time');
 if(t==='milestone')content=named('Milestone','e.g. First smile')+'<div id="photo"></div>';
 if(parental(t))content=named('Journal title','How was your day?',false)+options('Mood','mood',['Low','Okay','Good','Great'],e.mood||'Okay')+hint('Parent journal entries stay out of caregiver files and baby reports. They are visible on this phone.');
 let f='<form data-kind="entry" data-type="'+t+'" data-id="'+(e.id||'')+'">'+content+
 field(timed?'Started':'Date and time','at',local(e.at??(timed?start-15*minute:start)),'datetime-local','required')+
 (timed?field('Ended','end',e.end!=null?local(e.end):old?'':local(start),'datetime-local','required'):'')+
 '<label>Notes'+(t==='other'?'':' (optional)')+'<textarea name="note" placeholder="Add details…" rows="2" maxlength="60000" '+(t==='other'?'required':'')+'>'+E(e.note)+'</textarea></label>'+ok(old?'Save changes':'Save '+types[t].toLowerCase())+'</form>';
 if(t==='medicine'||t==='vaccine'){
  f=f.replace('</form>','<button class="outline" value="remind" type="submit">'+icon('bell',18)+'Save and set a reminder</button></form>')
 }
 if(old)f+=btn('delete:'+e.id,'Delete entry','ghost danger');
 sheet('log',types[t]+' · '+active().name,controls+f);renderPhoto()
}
function saveEntry(form,d,setAlert){
 let type=form.dataset.type,p=active(),old=S.entries.find(e=>e.id===form.dataset.id),at=+new Date(d.at);
 if(!Number.isFinite(at)||at>Date.now()+30000)return notice('Choose a time up to now. Use Reminders for later.');
 let e={type,profile:p.id,id:old?.id||id(),at,updated:Date.now(),note:d.note.trim()};
 if(old&&local(old.at)===d.at)e.at=old.at;
 for(let k of ['diaper','milk','mood','dose','name','side'])if(d[k])e[k]=d[k].trim();
 if(type==='other'&&!e.note)return notice('Enter a note first.');
 if(d.name!=null&&!e.name&&!parental(type))return notice('Enter a name first.');
 if(d.end){
  e.end=+new Date(d.end);
  if(old?.end!=null&&local(old.end)===d.end)e.end=old.end;
  if(!Number.isFinite(e.end)||e.end<e.at||e.end>Date.now()+30000)return notice('Check your start and end times.');
  if(old&&old.at===e.at&&old.end===e.end){
   if(old.elapsed!=null)e.elapsed=old.elapsed;
   if(old.side===e.side)for(let k of ['leftSec','rightSec'])if(old[k]!=null)e[k]=old[k]
  }
 }
 if(type==='milestone'&&formPhoto)e.photo=formPhoto;
 for(let k of [...fields,'volume'])if(d[k]){
  const n=Number(d[k]);if(!isFinite(n)||n<=0)return notice('Use a positive amount.');
  e[k]=old&&old[k]!=null&&display(k,old[k])===n?old[k]:Number((n*factor(k)).toFixed(5))
 }
 if(type==='growth'&&!fields.some(k=>e[k]))return notice('Add at least one measurement.');
 if(type==='bottle'||type==='pump')if(!e.volume)return notice('Enter the amount first.');
 const next=old?S.entries.map(r=>r===old?e:r):S.entries.concat(e);
 if(save({entries:next},old?'Entry updated':types[type]+' saved')){
  if(tab==='timeline'&&when){when=midnight(e.at);render()}
  if(setAlert)reminders(e.name)
 }
}
function timerAction(op,k,s){
 const now=Date.now(),p=active();
 if(op==='start'){
  if(timers().some(t=>t.type===k))return;
  const t={id:id(),profile:p.id,at:now,last:now,type:k,elapsed:0,left:0,right:0,paused:false,side:s||''};
  if(save({timers:S.timers.concat(t)}))switchTab('today');return
 }
 let t=timers().find(a=>a.id===k);if(!t)return;
 let rest=S.timers.filter(a=>a.id!==k);
 if(op==='cancelTimer')return ask('Discard this timer without logging it?','discard:'+k,'Discard timer');
 if(op==='discard')return save({timers:rest},'Timer discarded');
 if(now<t.last)return notice('Your device time changed. Check the clock first.');
 if(op==='end')return save({timers:rest,entries:S.entries.concat(finishTimer(t,now))},types[t.type]+' saved');
 let u=tickTimer(t,now);
 if(op==='flip'){u.side=t.side==='Left'?'Right':'Left';u.paused=false}
 if(op==='pause')u.paused=!u.paused;
 if(save({timers:rest.concat(u)}))switchTab('today')
}
function reminders(prefill=''){
 let p=active(),items=S.alarms.filter(a=>a.profile===p.id).sort((a,b)=>a.at-b.at);
 sheet('reminders','Reminders',hint(E(p.name)+' · One-time alerts. Android may delay delivery. For time-critical medication, use a separate alarm.')+
 (!Native.notificationsEnabled()?btn('allow','Notification settings','outline'):'')+
 items.map(a=>'<div class="row">'+badge('bell')+'<span><strong>'+E(a.name)+'</strong><small>'+(a.at<Date.now()?'Past · ':'')+date(a.at)+' · '+time(a.at)+'</small></span>'+ib('clear:'+a.id,'x','Remove reminder')+'</div>').join('')+
 '<form data-kind="alarm">'+field('Reminder','name',prefill.slice(0,100),'text','required maxlength="100" placeholder="Medicine, appointment, or other care"')+field('Notify me at','at',prefill?'':local(Date.now()+3600000),'datetime-local','required')+ok('Set reminder')+'</form>')
}
function shareMenu(mode){
 const care=mode==='share';
 sheet(mode,care?'Caregiver handoff':'Family backup',hint(care?'Share completed baby records for <b>'+E(active().name)+'</b>, including notes and photos. Parent journals are excluded.':'Protect all profiles, completed records, parent journals and photos in one file.')+
 hint('Timers and reminder schedules stay on this phone. Files do not update automatically.')+
 (care?hint('For the first handoff, open the file on the other phone before adding that child there. Profiles created separately stay separate. Exchange new files to merge changes.'):'')+
 btn('seal:'+mode,icon('lock',18)+(care?'Create handoff file':'Create backup'))+btn('receive','Open protected file','ghost'))
}
function passwordForm(mode){
 let read=mode==='open';
 sheet('password',read?'Unlock family file':'Protect your file',hint(read?'Use the passphrase that was set when this file was created. You can review before merging.':'Use 12 or more characters. We cannot recover your passphrase. Share it separately from the file.')+
 '<form data-kind="pack" data-mode="'+mode+'">'+field('Passphrase','pass','','password','required minlength="12" maxlength="256" autocomplete="off"')+(read?'':field('Confirm passphrase','again','','password','required autocomplete="off"'))+ok(read?'Unlock and review':'Save protected file')+'</form>')
}
async function transfer(form,d){
 const mode=form.dataset.mode;
 if(mode!=='open'&&d.pass!==d.again)return notice('Passphrases do not match.');
 let button=form.querySelector('[type=submit]');button.disabled=true;
 try{
  if(mode==='open'){
   let records=await Pack.open(infile,d.pass);if(!form.isConnected)return;
   const live=records.profiles.filter(p=>!p.deleted),ed=records.entries.filter(e=>!e.deleted);
   const count=ed.filter(e=>parental(e.type)).length;
   const prior=new Map(S.entries.map(e=>[e.id,e]));
   const next=Pack.merge(snapshot(),records);
   const changes=next.entries.filter(e=>prior.has(e.id)&&prior.get(e.id).updated!==e.updated);
   const lost=next.profiles.filter(p=>p.deleted&&profiles().some(a=>a.id===p.id));
   incoming=next;
   sheet('review','Review file',hint(live.length+' profiles · '+ed.length+' activities · '+count+' parent journal entries')+
   live.map(p=>'<h3>'+E(p.name)+'</h3>'+hint(E(age(p)))).join('')+
   hint('Existing activities updated: '+changes.length+'. Deletions among them: '+changes.filter(e=>e.deleted).length+'. Profiles removed: '+lost.length+'.')+
   hint('Matching IDs merge using the most recent edit. Same-name profiles with different IDs remain separate. Only open files from someone you trust.')+btn('merge','Merge records')+btn('close','Cancel','ghost'))
  }else{
   let data=mode==='share'?{profiles:[active()],entries:S.entries.filter(e=>e.profile===active().id&&!parental(e.type))}:snapshot();
   let contents=await Pack.seal(data,d.pass);if(!form.isConnected)return;
   Native.exportFile('LittleSteps-'+mode+'-'+iso(Date.now())+'.json',contents);closeModal()
  }
 }catch(err){notice(err.message)}finally{button.disabled=false}
}
function naraPreview(){
 const p=active();if(!p)return;
 const {rows,warnings,skipped,profileName}=parseNara(infile,{dateOrder:order});
 importRows=newImport(rows,entries());
 const counts={};for(const r of importRows)counts[r.type]=(counts[r.type]||0)+1;
 sheet('csv','Review Nara export',hint('Destination: <b>'+E(p.name)+'</b>'+(profileName?'<br>File profile: <b>'+E(profileName)+'</b>':'')+'. Check the profile, dates and units before importing.')+
 '<div class="line">'+['MDY','DMY'].map(o=>btn('order:'+o,o==='MDY'?'Month first':'Day first',o===order?'primary':'outline')).join('')+'</div>'+
 '<h3>'+importRows.length+' new · '+(rows.length-importRows.length)+' duplicates · '+skipped+' skipped</h3>'+
 hint(Object.keys(counts).map(t=>types[t]+' '+counts[t]).join(' · '))+
 warnings.map(w=>hint(E(w))).join('')+
 importRows.slice(0,8).map(e=>'<div class="sample"><strong>'+E(types[e.type])+' · '+date(e.at)+' · '+time(e.at)+'</strong><small>'+E(detail(e))+'</small></div>').join('')+
 (importRows.length>8?hint('Showing the first eight records. Keep your original CSV.'):'')+
 (importRows.length?btn('import','Import into '+E(p.name)):'')+btn('close','Cancel','ghost'))
}
function receiveFile(mode,text){
 try{
  if(mode==='photo'){if(modalId==='log'&&$('#photo')){formPhoto=text;renderPhoto()}return}
  infile=text;
  if(mode==='backup')passwordForm('open');
  if(mode==='nara'){order='MDY';naraPreview()}
 }catch(e){notice('Could not read that file. Check the format.')}
}
function about(){
 sheet('about','LittleSteps',hint('Rebelware · Android 1.0.1')+
 hint('No subscriptions, ads or sign-in. LittleSteps stores records in private app storage. Uninstalling or clearing app data removes them. Make a protected backup first.')+
 hint('Your local record file can hold 24 MiB, including compressed photos. Current use: '+(new TextEncoder().encode(JSON.stringify(S)).length/1048576).toFixed(2)+' MiB.')+
 hint('Install the quick log widget from your Android home screen. Widget details and exported files can be visible outside the app.')+
 hint('This is a personal log. It does not evaluate growth, calculate doses or offer medical advice.')+
 hint('Independent of Nara Baby. Nara’s listed lifetime price was $99.99 in December 2026. Promotions may differ.')+
 hint('DM Sans and Fraunces · SIL Open Font License. License text included with the app.'))
}

function tomb(e){return {id:e.id,profile:e.profile,type:e.type,at:e.at,deleted:true,updated:Date.now()}}
function applyMerge(){
 if(!incoming)return;
 const next=incoming,live=next.profiles.filter(p=>!p.deleted).map(p=>p.id);
 const current=live.includes(S.current)?S.current:live[0]||'';
 if(save({...next,current,timers:S.timers.filter(t=>live.includes(t.profile)),alarms:S.alarms.filter(t=>live.includes(t.profile))},'Family records merged'))switchTab('today')
}
function action(act){
 const [op,k,s]=act.split(':');
 switch(op){
  case 'agree':return save({welcomed:true});
  case 'close':return closeModal();
  case 'night':return save({dark:!S.dark});
  case 'tab':return switchTab(k);
  case 'profiles':return selection();
  case 'select':if(save({current:k}))switchTab('today');break;
  case 'profile':return sheet('profile','Edit profile',profileForm(active()));
  case 'newProfile':return sheet('profile','Add a profile',profileForm());
  case 'erase':return ask('Remove '+active().name+' and all associated records, photos and reminders? This cannot be undone here.','eraseYes:'+k,'Remove profile');
  case 'eraseYes':{
   const others=profiles().filter(p=>p.id!==k);
   const patch={profiles:S.profiles.map(p=>p.id===k?{name:'',id:k,deleted:true,birth:'',due:'',updated:Date.now()}:p),current:others[0]?.id||'',entries:S.entries.map(e=>e.profile===k?tomb(e):e),timers:S.timers.filter(a=>a.profile!==k),alarms:S.alarms.filter(a=>a.profile!==k)};
   if(save(patch,'Profile removed'))switchTab('today');break
  }
  case 'more':return more();
  case 'log':return log(k);
  case 'edit':{let e=entries().find(x=>x.id===k);if(e)log(e.type,e);break}
  case 'delete':return ask('Remove this entry and any attached photo?','remove:'+k,'Remove entry');
  case 'remove':return save({entries:S.entries.map(e=>e.id===k?tomb(e):e)},'Entry removed');
  case 'photo':return Native.pick('photo');
  case 'removePhoto':formPhoto='';renderPhoto();break;
  case 'start':case 'end':case 'cancelTimer':case 'discard':case 'pause':case 'flip':return timerAction(op,k,s);
  case 'allow':return Native.notificationSettings();
  case 'reminders':return reminders();
  case 'clear':if(save({alarms:S.alarms.filter(a=>a.id!==k)}))reminders();break;
  case 'moreItems':limit+=50;render();break;
  case 'day':when=midnight(when,Number(k));limit=35;render();break;
  case 'allDates':when=when?0:midnight(Date.now());limit=35;render();break;
  case 'week':page=Math.min(0,page+Number(k));render();break;
  case 'showDay':switchTab('timeline');when=Number(k);render();break;
  case 'report':return sheet('report','Pediatrician report',hint('Create a care summary for <b>'+E(active().name)+'</b>. This includes baby notes, health records and daily totals, but excludes parent journals and photos. Only share the PDF with people you trust.')+
  '<form data-kind="report">'+options('Period','days',['7 days','14 days','30 days'],'7 days')+ok('Print or save PDF')+'</form>');
  case 'memories':{
   const memories=entries().filter(e=>e.type==='milestone');
   sheet('memories','Memories',btn('log:milestone','Add milestone')+
   (memories.length?memories.map(e=>btn('edit:'+e.id,(e.photo?'<img src="'+E(e.photo)+'" alt="" loading="lazy">':'')+'<strong>'+E(e.name||'Milestone')+'</strong><small>'+date(e.at)+'</small><p>'+E(e.note)+'</p>','memoryCard')).join(''):hint('Add a first smile, a new word or a moment you want to remember.')));break
  }
  case 'units':return save({us:!S.us},S.us?'Switched to metric':'Switched to US units');
  case 'widget':return save({widget:!S.widget},S.widget?'Widget details hidden':'Name and latest times shown on widget');
  case 'about':return about();
  case 'share':case 'backup':return shareMenu(op);
  case 'seal':return passwordForm(k);
  case 'receive':return Native.pick('backup');
  case 'merge':return applyMerge();
  case 'nara':return sheet('nara','Import Nara Baby',hint('In Nara Baby, open Activity, tap the avatar next to the child’s name and choose Export Data. Save the CSV to this device.')+
    hint('Choose a single child’s CSV for <b>'+E(active().name)+'</b>. You’ll see a preview before saving. Some Nara versions use different columns. Always keep the original.')+btn('pickNara','Choose CSV file'));
  case 'pickNara':return Native.pick('nara');
  case 'order':order=k;naraPreview();break;
  case 'import':{
   const n=importRows.length;if(!n)return;
   const p=active().id,now=Date.now();
   try{
    let incomingRows=importRows.map(r=>({...r,id:id(),profile:p,updated:now}));
    let next=Pack.merge(snapshot(),{profiles:[active()],entries:incomingRows});
    if(save(next,n+' activities imported')){switchTab('timeline');when=0;render()}
   }catch(e){notice(e.message)}
   break
  }
 }
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b&&!b.disabled)action(b.dataset.act)});
document.addEventListener('change',ev=>{
 const x=ev.target;
 if(x.name==='stage'){
  $('#birth').hidden=x.value!=='Born';$('#due').hidden=x.value==='Born';$('#birth input').disabled=$('#birth').hidden;$('#due input').disabled=$('#due').hidden;return
 }
 if(x.id==='stats')rangeKey=x.value;
 else if(x.id==='metric')metric=x.value;
 else if(x.id==='datepick'&&x.value){when=+new Date(x.value+'T00:00');limit=35}
 else if(x.id==='filter'){filter=x.value;limit=35}
 else return;
 render()
});
document.addEventListener('submit',ev=>{
 ev.preventDefault();
 const f=ev.target,d=Object.fromEntries(new FormData(f)),kind=f.dataset.kind;
 if(kind==='profile'){
  const pid=f.dataset.id||id(),name=d.name.trim(),birth=d.stage==='Born'?d.birth:'',due=d.stage!=='Born'?d.due:'';
  if(!name)return notice('Enter a name or nickname.');
  if(d.stage==='Expecting'&&!due)return notice('Choose a due date.');
  if(birth&&birth>iso(Date.now()))return notice('Choose a birth date up to today.');
  const p={id:pid,name,birth:birth||'',due:due||'',updated:Date.now()};
  let ps=f.dataset.id?S.profiles.map(x=>x.id===pid?p:x):S.profiles.concat(p);
  if(save({profiles:ps,current:pid,us:d.units?d.units==='US':S.us}))switchTab('today')
 }else if(kind==='entry')saveEntry(f,d,ev.submitter?.value==='remind');
 else if(kind==='alarm'){
  const at=+new Date(d.at);
  if(!Number.isFinite(at)||at<=Date.now())return notice('Choose a time in the future.');
  if(!d.name.trim())return notice('Give the reminder a name.');
  save({alarms:S.alarms.concat({id:id(),profile:active().id,name:d.name.trim(),at})},'Reminder saved')
 }else if(kind==='report'){Native.print(patientReport(active(),entries(),parseInt(d.days)));closeModal()}
 else if(kind==='pack')transfer(f,d)
});
function shortcut(k){
 if(!active())return;
 if(k==='medicine'){
  let items=S.alarms.filter(a=>profiles().some(p=>p.id===a.profile)).sort((a,b)=>b.at-a.at);
  sheet('alerts','Care reminders',hint('Across all profiles · Times shown are scheduled times.')+items.map(a=>'<div class="sample"><strong>'+E(a.name)+'</strong><small>'+E(profiles().find(p=>p.id===a.profile)?.name)+' · '+date(a.at)+' · '+time(a.at)+'</small></div>').join('')+btn('reminders','Manage current profile'));return
 }
 switchTab('today');log(k)
}
function androidBack(){
 if(modalId){closeModal();return true}
 if(tab!=='today'){switchTab('today');return true}
 return false
}
function refreshTimers(){
 let now=Date.now();
 document.querySelectorAll('[data-timer]').forEach(el=>{let t=S.timers.find(t=>t.id===el.dataset.timer);if(t)el.textContent=digital(tickTimer(t,now).elapsed)});
 if(!modalId&&tab==='today'&&active()&&lastDay!==iso(now)){lastDay=iso(now);render()}
}
window.addEventListener('error',()=>notice('Something went wrong. Reopen LittleSteps to reload saved records.'));
function boot(){
 try{
  const raw=Native.load();
  if(raw!=null){
   const state=JSON.parse(raw);
   if(!state||typeof state.welcomed!=='boolean'||!['entries','profiles','timers','alarms'].every(k=>Array.isArray(state[k])))throw Error();
   S=state;
  }
  render();
  if(S.alarms.length)schedule();
  if(S.widget)syncWidget();
 }catch(err){
  $('#app').innerHTML='<main class="intro">'+brand()+'<h2>Couldn’t open your records</h2>'+hint('Reopen LittleSteps and check Android System WebView for updates. Keep your app data intact. Your records have not been overwritten.')+'</main>';
  return
 }
 setInterval(refreshTimers,1000);setInterval(()=>{if(active()&&!modalId&&tab==='today'&&!document.hidden)render()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&active()&&!modalId)render()})
}
boot();

