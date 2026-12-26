// LittleSteps v1 portable family records. All encryption is local to WebCrypto.
// v1 fixes the algorithms and iteration count; an incoming file cannot override them.
(function (root) {
  'use strict';
  const KiB = 1024, MiB = KiB * KiB;
  const MAX_BYTES = 24 * MiB;
  const FORMAT = 'LittleSteps', VERSION = 1;
  const TYPES = new Set([
    'nursing','bottle','pump','diaper','sleep','growth','medicine','vaccine',
    'milestone','routine','solid','other','pregnancy','postpartum'
  ]);
  const TEXT_KEYS = new Set([
    'id','profile','type','name','note','mood','dose','side','milk','diaper','photo',
    'birth','due'
  ]);
  const METRICS = new Set(['volume','length','head','weight','leftSec','rightSec']);
  const UNSAFE_KEYS = new Set(['__proto__','constructor','prototype','toString','valueOf','toJSON']);
  const codec = new TextEncoder();

  function check(ok, msg) {
    if (!ok) throw new Error(msg || 'The file contains an invalid LittleSteps record.');
  }
  function object(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function own(x, k) { return Object.prototype.hasOwnProperty.call(x, k); }
  function id(s) {
    return typeof s === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(s) && !UNSAFE_KEYS.has(s);
  }
  function date(s) {
    if (s === '') return true;
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return isFinite(d.getTime()) && d.toISOString().substring(0, 10) === s;
  }
  function stamp(n) { return Number.isSafeInteger(n) && n >= -62135596800000 && n < 253402300800000; }
  function record(x, profile) {
    check(object(x) && id(x.id) && stamp(x.updated));
    const keys = Object.keys(x);
    check(keys.length <= 80);
    const row = {};
    for (const k of keys) {
      check(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(k) && !UNSAFE_KEYS.has(k));
      const v = x[k];
      if (v === undefined || (x.deleted && k === 'photo')) continue;
      if (k === 'deleted') check(typeof v === 'boolean');
      else if (k === 'photo') {
        check(typeof v === 'string' && v.length <= 2 * MiB);
        if (v) {
          const p = 'data:image/jpeg;base64,';
          check(v.startsWith(p + '/9j/') && v.length % 4 === p.length % 4);
          check(!/[^a-z0-9+/=]/i.test(v.substring(p.length)));
        }
      } else if (typeof v === 'string') {
        check(v.length <= 64 * KiB && !METRICS.has(k));
      } else {
        check(Number.isFinite(v) && !TEXT_KEYS.has(k));
        if (METRICS.has(k)) check(v >= 0 && v < 1e9);
      }
      row[k] = v;
    }
    if (profile) {
      check(typeof row.name === 'string' && (row.deleted || row.name.trim().length > 0));
      check(date(row.birth) && date(row.due));
    } else {
      check(id(row.profile) && TYPES.has(row.type) && stamp(row.at));
      if (own(row,'end')) check(stamp(row.end) && row.end >= row.at);
    }
    return row;
  }

  function validate(s) {
    check(object(s) && Array.isArray(s.profiles) && Array.isArray(s.entries),
          'Choose a LittleSteps family file.');
    const seenProfiles = new Set(), seenEntries = new Set();
    const profiles = s.profiles.map(p => {
      const row = record(p, true);
      check(!seenProfiles.has(row.id), 'Duplicate child ID in the file.');
      seenProfiles.add(row.id);
      return row;
    });
    const entries = s.entries.map(e => {
      const row = record(e, false);
      check(!seenEntries.has(row.id), 'Duplicate activity ID in the file.');
      check(seenProfiles.has(row.profile), 'An activity has no matching child in the file.');
      seenEntries.add(row.id);
      return row;
    });
    return {profiles, entries};
  }

  function bytes(snapshot) {
    const plain = codec.encode(JSON.stringify(snapshot));
    check(plain.length <= MAX_BYTES, 'Family data exceeds 24 MiB. Try fewer photos or one profile at a time.');
    return plain;
  }
  function base64(data) {
    // Keep each conversion small and align non-final chunks on a 3-byte boundary.
    const out = [];
    for (let i=0; i<data.length; i+=24576)
      out.push(btoa(String.fromCharCode.apply(null, data.subarray(i, i+24576))));
    return out.join('');
  }
  function unbase64(text, size) {
    const invalid = 'The backup file is incomplete or damaged.';
    check(typeof text === 'string' && text.length > 0 && text.length % 4 === 0, invalid);
    if (size) check(text.length === 4 * Math.ceil(size / 3), invalid);
    const n = text.length / 4 * 3 - (text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0);
    check(size ? n === size : (n >= 17 && n <= MAX_BYTES + 16), invalid);
    const out = new Uint8Array(n);
    let offset = 0;
    for (let i=0; i<text.length; i+=32768) {
      let part;
      try { part = atob(text.substring(i, i+32768)); }
      catch (_) { throw new Error(invalid); }
      check(offset + part.length <= n, invalid);
      for (let j=0; j<part.length; j++) out[offset++] = part.charCodeAt(j);
    }
    check(offset === n, invalid);
    return out;
  }

  function cryptoReady() {
    check(root.crypto && root.crypto.subtle, 'Update Android System WebView to use encrypted transfers.');
    return root.crypto;
  }
  async function keyFor(pass, salt, usage) {
    check(typeof pass === 'string' && pass.trim().length >= 12 && pass.length <= 256,
          'Choose a passphrase with 12 to 256 characters.');
    const subtle = cryptoReady().subtle;
    const encoded = codec.encode(pass.normalize('NFC'));
    let base;
    try { base = await subtle.importKey('raw', encoded, 'PBKDF2', false, ['deriveKey']); }
    finally { encoded.fill(0); }
    return subtle.deriveKey(
      {name:'PBKDF2', hash:'SHA-256', salt, iterations:600000}, base,
      {name:'AES-GCM', length:256}, false, [usage]
    );
  }
  function cipher(iv) {
    return {name:'AES-GCM', iv, tagLength:128, additionalData:codec.encode('LittleSteps family file v1')};
  }

  async function seal(snapshot, pass) {
    const api = cryptoReady();
    const salt = api.getRandomValues(new Uint8Array(16));
    const iv = api.getRandomValues(new Uint8Array(12));
    const plain = bytes(validate(snapshot));
    try {
      const key = await keyFor(pass, salt, 'encrypt');
      const encrypted = await api.subtle.encrypt(cipher(iv), key, plain);
      return JSON.stringify({format:FORMAT, version:VERSION, salt:base64(salt), iv:base64(iv),
                             ciphertext:base64(new Uint8Array(encrypted))});
    } finally { plain.fill(0); }
  }

  async function open(text, pass) {
    check(typeof text === 'string' && text.length <= 48 * MiB, 'Choose a LittleSteps file under 48 MiB.');
    let input;
    try { input = JSON.parse(text); }
    catch (_) { throw new Error('Choose an encrypted LittleSteps file.'); }
    check(object(input) && input.format === FORMAT && input.version === VERSION,
          'This file is not a supported LittleSteps backup.');
    const salt = unbase64(input.salt,16), iv = unbase64(input.iv,12);
    const ciphertext = unbase64(input.ciphertext);
    const key = await keyFor(pass, salt, 'decrypt');
    let plain, snapshot;
    try {
      plain = new Uint8Array(await cryptoReady().subtle.decrypt(cipher(iv), key, ciphertext));
    } catch (_) { throw new Error('Could not unlock this file. Check the passphrase and file.'); }
    try { snapshot = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain)); }
    catch (_) { throw new Error('The decrypted file is not readable.'); }
    finally { plain.fill(0); }
    return validate(snapshot);
  }

  // Keep deleted records to prevent stale imports from restoring a removed item.
  // Equal timestamps use deletion first, then a stable serialization as a tie-break.
  function mergeRows(local, incoming, activity) {
    const byId = new Map(local.map(x => [x.id,x]));
    const canonical = x => JSON.stringify(x,Object.keys(x).sort());
    for (const x of incoming) {
      const old = byId.get(x.id);
      if (old && activity) check(old.profile === x.profile, 'A matching entry belongs to another child.');
      if (!old || x.updated > old.updated || (x.updated === old.updated &&
          (!!x.deleted !== !!old.deleted ? x.deleted : canonical(x) > canonical(old)))) byId.set(x.id,x);
    }
    return Array.from(byId.values());
  }
  function merge(local, incoming) {
    const a = validate(local), b = validate(incoming);
    const snapshot = {profiles:mergeRows(a.profiles,b.profiles,false),
                      entries:mergeRows(a.entries,b.entries,true)};
    bytes(snapshot);
    return snapshot;
  }
  root.Pack = Object.freeze({seal, open, merge});
})(typeof window !== 'undefined' ? window : globalThis);
