'use strict';
const fs=require('node:fs'), path=require('node:path'),vm=require('node:vm');
const ctx={assert:require("node:assert/strict"), crypto:require('node:crypto').webcrypto};
process.env.TZ="America/New_York";
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../app/src/main/assets/core.js'),'utf8')+`
const S={us:true};
assert.equal(age({birth:'2026-12-26'},new Date('2026-12-26T13:00')),'Born today');
assert.equal(age({birth:'2026-12-26'},new Date('2027-01-09T13:00')),'2 weeks old');
assert.equal(display('volume',3.5*factor('volume')),3.5);
assert.equal(display('weight',2.8*factor('weight')),2.8);
assert.equal(display('weight',2.8,false),2.8);
for(const [k,hours] of [['2026-03-08',23],['2026-11-01',25],['2026-12-26',24]]){
 const start=+new Date(k+'T00:00'),stop=midnight(start,1);
 const items=[{type:'sleep',at:start-20*minute,end:stop+30*minute},
  {type:'bottle',at:start,volume:80},{type:'nursing',at:start,elapsed:6000,end:stop},
  {type:'diaper',at:start},{type:'diaper',at:stop}];
 const s=summary(items,start);
 assert.equal(s.sleep,hours*60*minute);
 assert.equal(s.feeds,2);assert.equal(s.diaper,1);
 assert.equal(s.bottle,80);assert.equal(s.nursing,6000);
 assert.equal(summary(items,stop).sleep,30*minute);
 assert.equal(summary(items,midnight(start,-1)).sleep,20*minute);
}
let t={type:'nursing',side:'Left',left:0,right:0,elapsed:0,last:0,at:0,profile:'child'};
t=tickTimer(t,5000);
t=tickTimer({...t,paused:true},12000);
let e=finishTimer({...t,side:'Right',paused:false},19000);
assert.equal(e.leftSec,5);assert.equal(e.rightSec,7);assert.equal(e.elapsed,12000);assert.equal(e.side,'Both');
let d=midnight(Date.now(),-6);
let html=patientReport({name:'A&B'},[{type:'sleep',at:d-minute,end:d+45*minute},{type:'postpartum',at:d,note:'privatenote'}],7);
assert(html.includes('45m'));assert(html.includes('A&amp;B'));assert(!html.includes('privatenote'));
assert.equal(newImport([e,e],[e]).length,0);
assert.equal(newImport([e,e],[]).length,1);
`,ctx);
console.log('PASS timers, units, day boundaries, DST, cross-midnight reports, privacy, duplicates');
