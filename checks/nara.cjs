'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert').strict;
const parseNara = new Function(fs.readFileSync(path.join(__dirname, '../app/src/main/assets/nara.js'),'utf8') + '; return parseNara;')();
function csv(lines) {
  const keys = [...new Set(lines.flatMap(Object.keys))];
  const quote = v => '"' + String(v==null?'':v).replace(/"/g,'""') + '"';
  return '\ufeff' + [keys, ...lines.map(r => keys.map(k=>r[k]))].map(a=>a.map(quote).join(',')).join('\r\n');
}
const at=Date.UTC(2026,0,15,4,10), name='Test profile';
const stamp = {'Profile Name':name,'Start Date/time':'2026-01-14 23:10:00','Start Date/time (Epoch)':at, 'Time Zone':'America/New_York'};
const sample=csv([
  {Type:'Profile','[Profile] Birth Date':'2026-01-11'},
  {...stamp,Type:'Breastfeed','[Breastfeed] Begin Side':'Right','[Breastfeed] End Side':'Left','[Breastfeed] Left Duration (Seconds)':65,'[Breastfeed] Right Duration (Seconds)':110},
  {...stamp,Type:'Sleep','[Sleep] End Date/time (Epoch)':(at+4345000)/1000,'[Sleep] Duration (Seconds)':4345},
  {...stamp,Type:'Bottle Feed','[Bottle Feed] Type':'Formula','[Bottle Feed] Formula Name':'Example','[Bottle Feed] Formula Volume':3,'[Bottle Feed] Formula Volume Unit':'oz'},
  {...stamp,Type:'Bottle Feed','[Bottle Feed] Type':'Combined','[Bottle Feed] Formula Volume':25,'[Bottle Feed] Formula Volume Unit':'mL','[Bottle Feed] Breast Milk Volume':35,'[Bottle Feed] Breast Milk Volume Unit':'mL','[Bottle Feed] Volume':60,'[Bottle Feed] Volume Unit':'mL'},
  {...stamp,Type:'Diaper','[Diaper] Type':'Wet & Dirty','[Diaper] Dirty Texture':'soft',Note:'Line 1, "two"\nline 2'},
  {...stamp,Type:'Pump','[Pump] Left Volume':38,'[Pump] Left Volume Unit':'ml','[Pump] Right Volume':41,'[Pump] Right Volume Unit':'ml','[Pump] Duration (Seconds)':600},
  {...stamp,Type:'Growth','[Growth] Weight':3200,'[Growth] Weight Unit':'g','[Growth] Height':21,'[Growth] Height Unit':'in','[Growth] Head Size':35,'[Growth] Head Size Unit':'cm'},
  {...stamp,Type:'Medication','[Medication] Name':'Example','[Medication] Dose':'as recorded','[Medication] Unit':'mL'},
  {...stamp,Type:'New Thing','[New Thing] Detail':'retain me','_familyKey':'private','_activityKey':'sensitive'}
]);
const a=parseNara(sample);
assert.equal(a.skipped,1);assert.equal(a.rows.length,9);assert.equal(a.profileName,name);
a.rows.forEach(row=>assert.equal(row.at,at));
let [n,s,b,m,d,p,g,rx,other]=a.rows;
assert.equal(n.side,'Both');assert.equal(n.leftSec,65);assert.equal(n.rightSec,110);assert.equal(n.end,at+175000);
assert.equal(s.end,at+4345000);
assert.equal(b.milk,'Formula');assert.equal(b.volume,88.72);assert.match(b.note,/Example/);
assert.equal(m.milk,'Other');assert.equal(m.volume,60);assert.match(m.note,/35 mL/);
assert.equal(d.diaper,'Both');assert.match(d.note,/Line 1, "two"\nline 2/);assert.match(d.note,/soft/);
assert.equal(p.volume,79);assert.equal(p.end,at+600000);
assert.equal(g.weight,3.2);assert.equal(g.head,35);assert.equal(g.length,53.34);
assert.equal(rx.name,'Example');assert.equal(rx.dose,'as recorded mL');
assert.equal(other.type,'other');assert.match(other.note,/retain me/);assert.doesNotMatch(other.note,/private|sensitive/);
const basic=csv([{Type:'Bottle Feed','Start Date/time':'2026-01-14 23:10:00','Time Zone':'America/New_York','[Bottle Feed] Type':'Breast Milk','[Bottle Feed] Breast Milk Volume (mL)':65}]);
assert.deepEqual(parseNara(basic).rows[0],{at,type:'bottle',volume:65,milk:'Breast milk',note:''});
const sep = parseNara('sep=;\r\nActivity;Date;Time;Amount;Unit;Feed Type\r\nBottle;14/01/2026;11:10 pm;2,5;fl oz;Breast milk',{dateOrder:'DMY'});
assert.equal(sep.rows[0].at,new Date(2026,0,14,23,10).getTime());assert.equal(sep.rows[0].volume,73.93);
const d1=parseNara('Type\tStart Date/time\t[Sleep] End Date/time\nSleep\t2026-01-14T23:10:00-05:00\t2026-01-15T06:00:01Z').rows[0];
assert.equal(d1.at,at);assert.equal(d1.end,Date.UTC(2026,0,15,6,0,1));
const d2=parseNara('Type,Start Time,End Time\nNap,02/03/2026 12:10 AM,02/03/2026 12:15 PM').rows[0];
assert.equal(d2.at,new Date(2026,1,3,0,10).getTime());assert.equal(d2.end,new Date(2026,1,3,12,15).getTime());
const invalid=parseNara('Type,Start,Amount\nBottle,2026-01-02,4\nNap,2025-02-29,\nSleep,malformed,\nDiaper,2026-01-18T24:59,\nBad,2026-01-14T00:00:00,,surplus');
assert.equal(invalid.skipped,4);assert.equal(invalid.rows[0].volume,undefined);assert.match(invalid.rows[0].note,/4/);
assert.equal(parseNara('Type,Start,Profile Name\nSleep,2026-01-02,A\nDiaper,2026-01-02,B').rows.length,0);
for (const text of ['','oops','Nope,also nope\nData,data','Type,Start,Note\nNap,2026-01-01,"unfinished','\0binary']){
  const result = parseNara(text);assert.equal(result.rows.length,0);assert.ok(result.warnings.length>0);
}
console.log('PASS: synthetic Nara export, generic headers, CSV quoting, units, dates, time zones, mixed profiles and error handling.');
