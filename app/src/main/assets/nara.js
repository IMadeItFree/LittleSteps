'use strict';
/*
 * Local, preview-only CSV reader. No storage, external requests or live timers.
 * Nara exports vary by child. The public field matrix for the core categories
 * is at github.com/GrekMaR/nara-baby-exporter/blob/master/schema/FIELD_MAPPING.md
 * Extended categories and generic CSV aliases are best effort. Keep the CSV.
 */
function parseNara(text, opts = {}) {
  const result = {rows: [], skipped: 0, warnings: [], profileName: ''};
  const risks = new Map();
  function warn(msg) { risks.set(msg, (risks.get(msg) || 0) + 1); }
  function finish() {
    risks.forEach((n, msg) => result.warnings.push(n === 1 ? msg : msg + ' (×' + n + ')'));
    return result;
  }
  function reject(msg) {
    result.skipped += result.rows.length;
    result.rows.length = 0;
    result.warnings.unshift(msg);
    return result;
  }
  if (typeof text !== 'string' || !text.trim()) return reject('Choose a non-empty CSV export.');
  if (/\x00/.test(text)) return reject('Save the CSV as UTF-8 and try again.');
  const source = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const sep = source.match(/^sep=([,;\t])\n/i);
  const head = source.trimStart().split('\n', 1)[0].replace(/"(?:[^"]|"")*"/g, '');
  const delim = sep ? sep[1] : [',',';','\t'].sort((a,b) => head.split(b).length-head.split(a).length)[0];
  // Preserve quoted line breaks, escaped quotes and trailing empty cells.
  function* records() {
    let row = [], field = '', quoted = false, closed = false, bad = false, index = 0;
    for (let i = sep ? sep[0].length : 0; i <= source.length; i++) {
      let ch = i === source.length ? '\n' : source[i];
      if (quoted) {
        if (ch !== '"') field += ch;
        else if (source[i+1] === '"') {field += '"'; i++;}
        else {quoted = false; closed = true;}
      } else if (ch === delim || ch === '\n') {
        row.push(field.trim()); field = ''; closed = false;
        if (ch === '\n') {
          ++index;
          if (row.some(Boolean)) yield {row,bad,index};
          row = []; bad = false;
        }
      } else if (ch === '"' && !field.trim() && !closed) {
        field = ''; quoted = true;
      } else if (closed && !/\s/.test(ch)) bad = true;
      else field += ch;
    }
    if (quoted) yield {row, bad:true, index:index+1, unclosed:true};
  }
  const normalize = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const starts = ['startdatetime','starttime','start','timestamp','datetime','time','date','startdate'];
  const epochs = ['startdatetimeepoch','starttimeepoch','startepoch','timestampms','epoch','epochms'];
  const typeKeys = ['type','activity','activitytype','event','eventtype','category'];
  const aliases = {
    nursing: ['breastfeed','breastfeeding','breastfed','nurse','nursing','breast'],
    bottle: ['bottlefeed','bottlefeeding','bottle','formulafeed','formula'],
    pump: ['pump','pumping','express','expressing'],
    sleep: ['sleep','sleeping','nap','nightsleep'],
    diaper: ['diaper','diaperchange','nappy','nappychange','wet','dirty'],
    growth: ['growth','weight','height','headsize','measurements','measurement','length'],
    medicine: ['medicine','medication','medications','medicines','meds'],
    vaccine: ['vaccine','vaccination','vaccines','immunization','immunisation'],
    milestone: ['milestone','milestones','developmentalmilestone'],
    routine: ['routine','routines','bathtime','tummytime','bath','storytime','custom'],
    solid: ['solid','solids','solidfood','solidfeed','solidfeeding','food','meal','snack']
  };
  const kind = value => Object.keys(aliases).find(k => aliases[k].includes(normalize(value))) || 'other';
  const zoneFormatters = new Map();
  function epoch(s) {
    if (!/^\d{9,13}(?:\.\d+)?$/.test(s)) return;
    const n = Math.round(Number(s) * (Number(s) < 1e10 ? 1000 : 1));
    if (n >= Date.UTC(1970,0,1) && n < Date.UTC(2200,0,1)) return n;
  }
  function absolute(localAsUTC, zone) {
    if (/^(?:GMT|UTC|Z)$/i.test(zone)) return localAsUTC;
    const offset = zone.match(/^(?:GMT|UTC)?([+-])(\d{1,2}):?(\d{2})$/i);
    if (offset && +offset[2] <= 14 && +offset[3] < 60)
      return localAsUTC - (offset[1] === '-' ? -1 : 1)*(+offset[2]*60 + +offset[3])*60000;
    if (!zone.includes('/')) return;
    try {
      if (!zoneFormatters.has(zone)) {
        if (zoneFormatters.size >= 32) return;
        zoneFormatters.set(zone, new Intl.DateTimeFormat('en-US', {
          timeZone:zone,year:'numeric',month:'numeric',day:'numeric',hourCycle:'h23',
          hour:'numeric',minute:'numeric',second:'numeric'
        }));
      }
      const dtf = zoneFormatters.get(zone);
      let guess = localAsUTC;
      for (let attempt=0; attempt<4; attempt++) {
        const p = {};
        dtf.formatToParts(guess).forEach(k => { p[k.type]=Number(k.value); });
        const diff = localAsUTC - Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute,p.second,localAsUTC%1000);
        if (diff === 0) return guess;
        guess += diff;
      }
    } catch (ignored) { /* Unsupported time zone. Do not invent a UTC offset. */ }
  }
  function stamp(raw, zone) {
    if (!raw) return;
    const asEpoch = epoch(raw);
    if (asEpoch !== undefined) return asEpoch;
    const x = raw.replace(/\s+at\s+/i,' ').replace(/[\u00a0\u202f]/g,' ').match(
      /^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})(?:[T,\s]+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?\s*([AP]\.?M\.?)?)?\s*(Z|(?:UTC|GMT)?[+-]\d{2}:?\d{2})?$/i);
    if (!x) return;
    let y=+x[1], m=+x[2], d=+x[3], h=+(x[4]||0), mi=+(x[5]||0), s=+(x[6]||0);
    const ms = Number(((x[7]||'')+'000').slice(0,3));
    if (x[1].length !== 4) {
      if (x[3].length < 4) return;
      const first = y;
      y = d;
      if (opts.dateOrder === 'DMY') d = first;
      else {d=m; m=first;}
      if (m<=12 && d<=12 && m!==d) warn('Check day and month order in the preview.');
    }
    if (x[8]) {
      if (h<1 || h>12) return;
      h=h%12 + (/^p/i.test(x[8]) ? 12 : 0);
    }
    if (y<1970 || y>=2200 || m<1 || m>12 || d<1 || h>23 || mi>59 || s>59) return;
    const utc=Date.UTC(y,m-1,d,h,mi,s,ms);
    if (new Date(utc).getUTCDate() !== d) return;
    if (!x[4]) warn('Dates without times use midnight.');
    if (x[9] || zone) return absolute(utc, x[9] || zone);
    const dt=new Date(y,m-1,d,h,mi,s,ms);
    if (dt.getHours()===h) return dt.getTime();
  }
  function scalar(s) {
    const x=String(s).trim();
    if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(x)) return;
    const n=Number(x.replace(',','.'));
    if (Number.isFinite(n) && n < 1e7) return n;
  }
  function elapsed(raw, suffix) {
    if (!raw) return;
    const colon=raw.match(/^(\d{1,3}):([0-5]\d):([0-5]\d)$/);
    if (colon) return +colon[1]*3600 + +colon[2]*60 + +colon[3];
    const marked = raw.match(/^(?:(\d+)\s*h(?:ours?|rs?)?\s*)?(?:(\d+)\s*m(?:in(?:ute)?s?)?\s*)?(?:(\d+)\s*s(?:ec(?:ond)?s?)?)?$/i);
    if (marked) return +(marked[1]||0)*3600 + +(marked[2]||0)*60 + +(marked[3]||0);
    const n = scalar(raw);
    if (n !== undefined && suffix) return Math.round(n*suffix);
  }
  const factors = {
    volume:{ml:1,mls:1,milliliter:1,milliliters:1,millilitres:1,oz:29.5735295625,ounce:29.5735295625,ounces:29.5735295625,floz:29.5735295625,usfloz:29.5735295625,l:1000},
    weight:{kg:1,kgs:1,kilograms:1,g:.001,grams:.001,lbs:.45359237,lb:.45359237,pound:.45359237,pounds:.45359237,oz:.028349523125},
    length:{cm:1,centimeters:1,centimetres:1,mm:.1,in:2.54,inch:2.54,inches:2.54}
  };
  let labels, keys;
  const profiles=new Set(), names=new Set();
  for (const record of records()) {
    const {row,bad,index,unclosed}=record;
    if (unclosed) return reject('The CSV has an unfinished quoted field. Export it again.');
    if (!labels) {
      if (bad) return reject('The CSV header could not be read.');
      labels=row;
      keys=labels.map(label=>{
        const m=label.match(/^\[([^\]]+)\]\s*(.*)$/);
        return {key:normalize(m ? m[2] : label),group:m ? m[1] : ''};
      });
      if (!keys.some(x=>!x.group && typeKeys.includes(x.key)) ||
          !keys.some(x=>[...starts,...epochs].includes(x.key)))
        return reject('Choose a CSV with activity type and start date columns.');
      continue;
    }
    if (bad || row.slice(labels.length).some(Boolean)) {
      result.skipped++; warn('Skipped rows with misplaced fields or invalid quotes.'); continue;
    }
    const cells=Object.create(null), extra=new Set();
    const rawType=typeKeys.map(k=>row[keys.findIndex(x=>!x.group&&x.key===k)]).find(Boolean);
    if (!rawType || normalize(rawType)==='profile') {
      result.skipped++;
      warn(rawType ? 'Profile information is separate from activity history.' : 'Skipped entries with no activity type.');
      continue;
    }
    let type=kind(rawType);
    row.forEach((value,i)=>{
      if (!value || !keys[i]) return;
      const {key,group}=keys[i];
      if (!['familykey','profilekey','activitykey'].includes(key)) extra.add(i);
      if (group && normalize(group)!==normalize(rawType) && (type==='other' || kind(group)!==type)) return;
      // Keep subtype fields distinct from the global Type.
      const field=group&&key==='type' ? 'subtype' : key;
      if (!cells[field]) cells[field]={i,value};
    });
    function get(...fields) {
      for (const f of fields) if (cells[f]) {extra.delete(cells[f].i);return cells[f].value;}
      return '';
    }
    get(...typeKeys);
    const child=get('profilename','childname','babyname'),profileKey=get('profilekey');
    if (child) names.add(child);
    if (profileKey) profiles.add(profileKey);
    if (profiles.size>1 || names.size>1)
      return reject('This file contains several profiles. Export one child at a time.');
    if (child) result.profileName=child;
    const zone=get('timezone'), ts=get(...epochs);
    let first=get('startdatetime','start','timestamp','datetime');
    const date=get('startdate','date'), tm=get('starttime','time');
    if (!first) first=tm && /[-/]/.test(tm) ? tm : [date,tm].filter(Boolean).join(' ');
    const anchor=epoch(ts);
    const at=anchor!==undefined ? anchor : stamp(first,zone);
    if (!Number.isFinite(at)) {
      result.skipped++;warn('Skipped missing or invalid dates, times or time zones. Check date order.');continue;
    }
    if (anchor===undefined && !zone && !/(?:Z|[+-]\d\d:?\d\d)$/i.test(first)) warn('Times without a zone use this device’s local time.');
    const notes=[get('note','notes','comment','comments')].filter(Boolean);
    const rowOut={at,type};
    const endNum=get('enddatetimeepoch','endtimeepoch','endepoch','endtimestampms');
    const endText=get('enddatetime','end','endtime','stoptime','finish');
    let end=epoch(endNum);
    if (end===undefined) end=stamp(endText,zone);
    if ((endText || endNum) && !(end>=at)) {
      notes.push('Original end time '+(endText||endNum));end=undefined;
      warn('Invalid end times are preserved in notes.');
    }
    function duration(prefix) {
      for (const [tail,mul] of [['seconds',1],['second',1],['sec',1],['s',1],['minutes',60],['mins',60],['min',60],['hours',3600],['',0]]) {
        const name=prefix+'duration'+tail, key=cells[name] ? name : prefix+tail;
        if (!tail && key!==name) continue;
        if (!cells[key]) continue;
        const seconds=elapsed(cells[key].value,mul);
        if (Number.isSafeInteger(seconds) && seconds>=0 && seconds<31536000) {
          get(key);return seconds;
        }
        warn('Unclear durations are preserved in notes.');return;
      }
    }
    function quantity(field,...bases) {
      for (const base of bases) {
        const table=factors[field], unitInHeader=Object.keys(table).find(unit=>cells[base+unit]);
        const key=unitInHeader ? base+unitInHeader : base;
        if (!cells[key]) continue;
        const val=cells[key].value;
        const alternate=base.replace(/(volume|amount)$/,'');
        const named=[base+'unit',base+'units',alternate+'unit',field+'unit','amountunit','unit','units'].find(k=>cells[k]);
        const match=val.match(/^([\d,.]+)\s*([a-zA-Z. ]*)$/);
        if (match) {
          const unit=normalize(match[2]||unitInHeader||(named&&cells[named].value)||'');
          const number=scalar(match[1]),factor=table[unit];
          if (typeof factor==='number' && number!==undefined && Number.isFinite(number*factor*10000)) {
            get(key);if(named)get(named);
            return number*factor;
          }
        }
        if (field==='weight') {
          const pair=val.match(/^(\d{1,6})\s*(?:lb|lbs|pounds?)\s*(\d+(?:\.\d+)?)\s*(?:oz|ounces?)$/i);
          if (pair && +pair[2]<16) {get(key);return +pair[1]*table.lb + +pair[2]*table.oz;}
        }
        warn('Measurements without clear units are kept in notes.');return null;
      }
    }
    if (['feed','feeding'].includes(normalize(rawType))) {
      const how=cells.feedtype||cells.subtype;
      if (how && /bottle|formula/i.test(how.value)) type='bottle';
      else if (how && /nurs|breastfeed/i.test(how.value)) type='nursing';
      else if (how && /solid/i.test(how.value)) type='solid';
      rowOut.type=type;
    }
    if (type==='nursing') {
      const left=duration('left'),right=duration('right');
      const side=get('side','breastside'),begin=get('beginside','startside'),last=get('endside');
      if (left!=null) rowOut.leftSec=left;
      if (right!=null) rowOut.rightSec=right;
      const sides=[side,begin,last].map(normalize);
      const l=left>0 || sides.includes('left') || sides.includes('l');
      const r=right>0 || sides.includes('right') || sides.includes('r');
      if ((l&&r) || sides.includes('both')) rowOut.side='Both';
      else if(l||r) rowOut.side=l?'Left':'Right';
      if (begin) notes.push('First side '+begin);
      if (last) notes.push('Last side '+last);
      if (side && !rowOut.side) notes.push('Side '+side);
      if (end===undefined && (left||right)) end=at+((left||0)+(right||0))*1000;
    }
    if (type==='nursing'||type==='sleep'||type==='pump'||type==='routine') {
      const sec=duration('');
      if (sec>0 && end===undefined) end=at+sec*1000;
      else if (sec>0 && Math.abs(end-at-sec*1000)>1000) notes.push('Recorded duration '+sec+' s');
      if (!end && type==='sleep') warn('Sleep logs without end times need review.');
    }
    if (end>at) rowOut.end=end;
    if (type==='bottle'||type==='pump') {
      let volume=quantity('volume','totalvolume','volume','totalamount','amount','quantity');
      if (type==='bottle') {
        const subtype=get('subtype','milktype','feedtype','bottletype','milk','contents');
        const bm=quantity('volume','breastmilkvolume','breastmilkamount','milkvolume');
        const formula=quantity('volume','formulavolume','formulaamount');
        if (volume===undefined && bm!==null && formula!==null && (bm!=null || formula!=null))
          volume=(bm||0)+(formula||0);
        const mix=(bm>0 && formula>0) || /mixed|both|combin/i.test(subtype);
        rowOut.milk=mix?'Other':formula>0 || /formula/i.test(subtype||rawType) ? 'Formula' :
          bm>0 || /breast|expressed|ebm/i.test(subtype) ? 'Breast milk' : 'Other';
        if (subtype && rowOut.milk==='Other') notes.push('Milk '+subtype);
        if (mix || (bm>0 && volume!==bm) || (formula>0 && volume!==formula)) {
          if (bm>0) notes.push('Breast milk '+Number(bm.toFixed(2))+' mL');
          if (formula>0) notes.push('Formula '+Number(formula.toFixed(2))+' mL');
        }
      } else {
        let l=quantity('volume','leftvolume','leftamount'),r=quantity('volume','rightvolume','rightamount');
        if (volume===undefined && l!==null && r!==null && (l!=null || r!=null)) volume=(l||0)+(r||0);
        if (l!=null) notes.push('Left '+Number(l.toFixed(2))+' mL');
        if (r!=null) notes.push('Right '+Number(r.toFixed(2))+' mL');
      }
      if (volume!=null) rowOut.volume=Number(volume.toFixed(2));
    }
    if (type==='diaper') {
      const raw=get('subtype','diapertype','nappytype','status','change','contents')||rawType;
      const n=normalize(raw), wet=/wet|pee|urine/.test(n), dirty=/dirty|poo|soiled|stool|bowel/.test(n);
      if (/both|mixed/.test(n)||wet&&dirty) rowOut.diaper='Both';
      else if (wet) rowOut.diaper='Wet';
      else if (dirty) rowOut.diaper='Dirty';
      else if (n==='dry'||n==='clean') rowOut.diaper='Dry';
      else {notes.push('Diaper '+raw);warn('Check diaper entries without a recognized wet or dirty status.');}
    }
    if (type==='growth') {
      const weight=quantity('weight','weight','bodyweight');
      const length=quantity('length','height','length');
      const head=quantity('length','headsize','headcircumference','head');
      if (weight!=null) rowOut.weight=Number(weight.toFixed(4));
      if (length!=null) rowOut.length=Number(length.toFixed(2));
      if (head!=null) rowOut.head=Number(head.toFixed(2));
    }
    if (['medicine','vaccine','milestone','routine','solid'].includes(type)) {
      const name=get('name','medicationname','medicinename','vaccinename','foodname','routinename','milestonename',
        'title','medication','medicine','vaccine','food','foods','routine','milestone','subtype');
      if (name) rowOut.name=name;
      else notes.push('Activity '+rawType);
      if (type==='medicine'||type==='vaccine') {
        const dose=get('dose','dosage','amount'),unit=dose?get('doseunit','dosageunit','amountunit','unit'):'';
        if (dose) rowOut.dose=[dose,unit].filter(Boolean).join(' ');
      }
      warn('Review names and details on extended activity types.');
    } else if (type==='other') {
      notes.unshift('Activity '+rawType);
      warn('Unknown activities are kept as notes under Other.');
    }
    for (const i of extra) notes.push((labels[i]||'Column '+(i+1))+' '+row[i]);
    rowOut.note=notes.join('\n');
    if (Object.values(rowOut).some(v=>typeof v==='string' && v.length>65536)) {
      result.skipped++;warn('Skipped entries containing more than 64K characters in one field.');continue;
    }
    result.rows.push(rowOut);
  }
  if (!labels) return reject('The file contains no CSV header.');
  if (!result.rows.length && !result.skipped) warn('The CSV has column headings but no activities.');
  return finish();
}
