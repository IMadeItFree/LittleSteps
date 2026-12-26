'use strict';
const types={bottle:'Bottle',nursing:'Nursing',diaper:'Diaper',sleep:'Sleep',pump:'Pump',solid:'Solids',medicine:'Medicine',growth:'Growth',vaccine:'Vaccine',milestone:'Milestone',routine:'Routine',other:'Note',pregnancy:'Pregnancy',postpartum:'Postpartum'};
const parental=t=>['pregnancy','postpartum'].includes(t);
const fields=['weight','length','head'],axis={weight:'Weight',length:'Length',head:'Head size'};
const day=86400000, minute=60000, pad=n=>String(n).padStart(2,'0');
const time=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).replace(' AM',' am').replace(' PM',' pm');
const date=t=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
function iso(t){let d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function local(t){let d=new Date(t);return iso(t)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())}
function midnight(t,shift=0){let d=new Date(t);return +new Date(d.getFullYear(),d.getMonth(),d.getDate()+shift)}
function dayGap(a,b){return Math.round((midnight(a)-midnight(b))/day)}
function age(p,now=Date.now()){
 if(p.birth){
  const d=new Date(p.birth+'T00:00'),n=new Date(now),a=dayGap(n,d);
  let m=(n.getFullYear()-d.getFullYear())*12+n.getMonth()-d.getMonth()-(n.getDate()<d.getDate()?1:0);
  return a===0?'Born today':a<14?a+' day'+(a===1?'':'s')+' old':a<84?Math.floor(a/7)+' weeks old':m<24?m+' months old':Math.floor(m/12)+' years old'
 }
 return p.due?'Due '+date(p.due+'T12:00'):'Your little one'
}
function span(ms){let n=Math.max(0,Math.floor(ms/1000));return n<60?n+'s':n<3600?Math.floor(n/60)+'m':Math.floor(n/3600)+'h '+pad(Math.floor(n/60)%60)+'m'}
function ago(t){let n=Date.now()-t;return n<0?'Later':n<minute?'Just now':n>=day?Math.floor(n/day)+'d ago':span(n)+' ago'}
function digital(ms){let n=Math.max(0,Math.floor(ms/1000));return (n>=3600?Math.floor(n/3600)+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60)}
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const unit=(key,us=S.us)=>key==='volume'?(us?'fl oz':'mL'):key==='weight'?(us?'lb':'kg'):(us?'in':'cm');
const factor=(key,us=S.us)=>!us?1:key==='volume'?29.5735295625:key==='weight'?0.45359237:2.54;
const display=(key,n,us=S.us)=>Number((n/factor(key,us)).toFixed(2));
const amount=(key,n)=>display(key,n)+' '+unit(key);
function detail(e){
 const duration=e.elapsed!=null?span(e.elapsed):e.end!=null?span(e.end-e.at):'';
 let a=[e.name,e.milk,e.side,e.diaper,e.dose,e.mood];
 if(e.volume!=null)a.push(amount('volume',e.volume));
 if(e.leftSec||e.rightSec)a.push('L '+span(1000*(e.leftSec||0))+' / R '+span(1000*(e.rightSec||0)));
 if(duration)a.push(duration);
 for(let k of fields)if(e[k]!=null)a.push((k==='head'?'Head ':'')+amount(k,e[k]));
 return a.filter(Boolean).join(' · ')||e.note||'Logged'
}
function summary(entries,d){
 let next=midnight(d,1),total={feeds:0,bottle:0,pump:0,diaper:0,sleep:0,nursing:0};
 for(const e of entries){
  let t=e.type;
  if(t==='sleep'&&e.end>d&&e.at<next){
   total.sleep+=Math.max(0,Math.min(e.end,next)-Math.max(e.at,d));
  }
  if(e.at<d||e.at>=next)continue;
  if(t==='bottle'||t==='nursing')total.feeds++;
  if(t==='diaper')total.diaper++;
  if(t==='pump'||t==='bottle')total[t]+=e.volume||0;
  if(t==='nursing')total.nursing+=e.elapsed??((e.end||e.at)-e.at)
 }
 return total
}
function tickTimer(t,now=Date.now()){
 const delta=t.paused?0:Math.max(0,now-t.last);
 let left=t.left+(t.side==='Left'?delta:0),right=t.right+(t.side==='Right'?delta:0);
 return {...t,left,right,elapsed:t.elapsed+delta,last:now}
}
function finishTimer(t,now=Date.now()){
 const e=tickTimer(t,now);
 let out={id:id(),profile:t.profile,type:t.type,at:t.at,end:t.paused?t.last:now,updated:now,note:'',elapsed:e.elapsed};
 if(t.type==='nursing')Object.assign(out,{side:e.left&&e.right?'Both':t.side,leftSec:Math.floor(e.left/1000),rightSec:Math.floor(e.right/1000)});
 return out
}
function escapeText(s){return String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch])}
function fingerprint(r){
 const keys=['type','at','end','volume','milk','side','diaper','weight','length','head','name','dose','note','rightSec','leftSec'];
 return JSON.stringify(keys.map(k=>r[k]??''))
}
function newImport(rows,existing){
 const known=new Set(existing.map(fingerprint));
 return rows.filter(r=>{let key=fingerprint(r);if(known.has(key))return false;known.add(key);return true})
}
function patientReport(p,rows,days){
 const start=midnight(Date.now(),1-days),items=rows.filter(e=>!parental(e.type)&&(e.at>=start||(e.type==='sleep'&&e.end>start))&&e.at<=Date.now());
 const E=escapeText;
 return '<!doctype html><html><head><meta charset="utf-8"><title>LittleSteps care log</title><style>body{font:12px sans-serif;color:#163d38;padding:20px}h1{font-size:24px}p{line-height:1.6}table{width:100%;border-collapse:collapse;margin:16px 0;table-layout:fixed}td,th{padding:7px;border-bottom:1px solid #cadcd7;vertical-align:top;text-align:left;word-break:break-word;white-space:pre-wrap}thead{display:table-header-group}th{background:#eef5f2}tr{break-inside:avoid}@page{margin:14mm}</style></head><body><h1>'+E(p.name)+' · Care log</h1><p>LittleSteps &nbsp; '+date(start)+' – '+date(Date.now())+(p.birth?' &nbsp; Born '+date(p.birth+'T12:00'):'')+'<br>Local times. Only completed baby records are included. Blank fields mean no value was recorded. Notes are caregiver observations.</p><h2>Daily totals</h2><table><thead><tr><th>Day</th><th>Feeds</th><th>Bottle</th><th>Nursing</th><th>Diapers</th><th>Sleep</th></tr></thead><tbody>'+
 Array.from({length:days},(_,i)=>{let d=midnight(start,i),s=summary(items,d);return '<tr>'+[date(d),s.feeds,amount('volume',s.bottle),span(s.nursing),s.diaper,span(s.sleep)].map(v=>'<td>'+E(v)+'</td>').join('')+'</tr>'}).join('')+
 '</tbody></table><h2>Recorded activities ('+items.length+')</h2><table><thead><tr><th style="width:21%">Start</th><th style="width:17%">Activity</th><th>Details</th></tr></thead><tbody>'+items.map(e=>'<tr><td>'+date(e.at)+'<br>'+time(e.at)+'</td><td>'+E(types[e.type])+'</td><td>'+E(detail(e))+(e.end?' · Ended '+date(e.end)+' '+time(e.end):'')+(e.note&&e.note!==detail(e)?'<br>'+E(e.note):'')+'</td></tr>').join('')+'</tbody></table></body></html>'
}
