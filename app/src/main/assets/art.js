'use strict';
const drawings={
 today:'M3 10L12 3l9 7v9a2 2 0 0 1-2 2h-5v-6h-4v6H5a2 2 0 0 1-2-2Z',
 timeline:'M3 6v4h4M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
 insights:'M4 20V10m8 10V4m8 16V7',
 family:'M2 20a6 6 0 0 1 12 0M11.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM16 9a3 3 0 1 1 0 6m1 1q5 0 5 4',
 moon:'M20.5 15A9 9 0 0 1 9 3.5a9 9 0 1 0 11.5 11.5M16 3v6m-3-3h6',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0',
 gear:'M10 2h4l1 2.4 2 1.1 2.3-.4 2 3.6L20 10.6v2.8l1.3 2-2 3.6-2.3-.5-2 1.1L14 22h-4l-1-2.4-2-1.1-2.3.4-2-3.6 1.3-2v-2.8l-1.3-2 2-3.5 2.3.5 2-1.1ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
 calendar:'M3 6Q3 5 5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2ZM3 10h18M8 3v4m8-4v4m-9 8h3m3 0h3',
 bottle:'M8 9h9l1 3v7q0 2-2 2H9q-2 0-2-2v-7ZM6 6h13v3H6ZM9 6q0-2 2-2V3a1.5 1.5 0 0 1 3 0v1q2 0 2 2M7 13h4m-4 4h3',
 nursing:'M7 21a6 6 0 1 1 1-12M10 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 13q3 4 9 3t3 3q-6 4-13 2',
 diaper:'M2 6a65 65 0 0 0 20 0c0 10-3 13-10 13S2 16 2 6ZM3 11q6 0 6 7m12-7q-6 0-6 7M3 9h3m12 0h3',
 sleep:'M17 15A8 8 0 0 1 8 5a8 8 0 1 0 9 10M15 3h6l-6 6h6',
 pump:'M6 10h9v3H6ZM7 13l-1 3v4q0 1 2 1h5q2 0 2-1v-4l-1-3M9 10V7h5l6 3V2l-6 3H9Q4 5 3 10M6 17h3',
 solid:'M2 11h20q0 8-10 8T2 11M7 20h10M13 11l5-8m-8 8a3 3 0 1 0-6 0M6 5l2-2',
 medicine:'M4 12l8-8a5.65 5.65 0 0 1 8 8l-8 8a5.65 5.65 0 1 1-8-8M8 8l8 8',
 vaccine:'M4 20l3-3m-2-2 4 4m-3-3 9-10 4 4-10 9m4-15 8 8m-4-4 3-3m-2-2 4 4M10 12l2 2',
 growth:'M4 20V4m0 16h16M7 14l5-5 3 3 6-7M16 5h5v5',
 milestone:'M12 2l3.3 6.4 6.7 1-5 5 .99 7L12 18l-6 3.4 1-7-5-5 7-1Z',
 routine:'M5 4h14v17H5ZM9 2v4m6-4v4M8 13l3 3 5-6',
 pregnancy:'M12 21C-8 8 7-2 12 7 17-2 32 8 12 21ZM12 10v6m-3-3h6',
 postpartum:'M12 20Q2 16 2 6q10 1 10 14ZM12 20Q22 16 22 6q-10 1-10 14M8 8l4-6 4 6',
 other:'M5 3h14v13l-5 5H5ZM14 21v-5h5M9 8h6m-6 4h4',
 more:'M5 5h5v5H5ZM15 5h5v5h-5ZM5 15h5v5H5ZM15 17.5h5m-2.5-2.5v5',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',plus:'M5 12h14m-7-7v14',x:'M6 6l12 12M6 18 18 6',
 bell:'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4ZM10 20q2 3 4 0M12 3V2',
 check:'M4 13l5 5L20 6',play:'M6 3v18l15-9Z',pause:'M8 5v14M16 5v14',
 share:'M7 12h14l-5-5m5 5-5 5M3 4v16',import:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
 photo:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
 print:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6ZM17 11h1',
 trash:'M4 6h16M7 6l1 15h8l1-15m-7-3h4'
};
function icon(t,z=23){return '<svg aria-hidden="true" class="ico" width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path '+(t==='bottle'?'transform="rotate(24 12 12)"':'')+' d="'+(drawings[t]||drawings.other)+'"/></svg>'}
function brand(){return '<div class="brand"><svg viewBox="0 0 40 42" width="32" height="36" aria-hidden="true"><g transform="rotate(-20 10 23)"><ellipse cx="10" cy="27" rx="6.5" ry="10" fill="currentColor"/><circle cx="15" cy="12" r="3.2" fill="currentColor"/><circle cx="8" cy="11" r="2.6" fill="currentColor"/><circle cx="3" cy="15" r="2" fill="currentColor"/></g><g fill="#ee905c" transform="translate(21 -4) rotate(18 9 16)"><ellipse cx="10" cy="23" rx="6.5" ry="10"/><circle cx="5" cy="9" r="3.2"/><circle cx="12" cy="8" r="2.6"/><circle cx="17" cy="12" r="2"/></g></svg>LittleSteps</div>'}
// Original fox illustration. Drawn in layers so only the breathing and stars animate.
function fox(){return `<svg class="fox" viewBox="0 0 230 186" aria-hidden="true">
<g fill="#ffdc9d" class="spark"><path d="M71 26Q72 39 83 40Q72 41 71 54Q70 41 59 40Q70 39 71 26M203 48Q204 55 212 56Q204 57 203 65Q202 57 195 56Q202 55 203 48"/><circle cx="91" cy="21" r="2.1"/><circle cx="45" cy="72" r="2"/><circle cx="188" cy="24" r="1.5"/></g>
<path d="M157 13a25 25 0 1 0 21 36q-31 4-21-36" fill="#ffda8f"/>
<g stroke="#85b9a0" stroke-width="2" fill="#6ca592"><path d="M201 158q-13-19 15-65M51 164Q3 155 18 108" fill="none"/><path d="M202 119q-21-9-12-25 13 9 12 25M205 124q8-19 21-13-4 13-21 13M31 153Q6 152 4 139q21-1 27 14M18 137q1-18 17-20 0 12-17 20M204 146q5-18 22-14-7 15-22 14"/></g>
<ellipse cx="123" cy="164" rx="94" ry="12" fill="#134d46" opacity=".55"/>
<g class="breathe"><path d="M77 149q21-80 89-70 52 6 43 60-7 34-70 27Z" fill="#d56d3f"/>
<path d="M89 144q25-63 75-61 39 1 40 43l-21 26Z" fill="#f6a259"/>
<path d="M42 95Q34 72 45 53q22 4 37 25 18-4 32 1 16-18 34-20 7 24-4 46Q164 146 109 153 37 157 36 119Z" fill="#f79251"/>
<path d="M49 91q-5-17 0-29l23 18ZM120 82l23-14q2 15-5 28Z" fill="#9e4f37"/>
<path d="M35 104Q70 93 90 127q30-31 60-17 5 38-57 46-60-8-58-52" fill="#fff0d0"/>
<path d="M58 114q8 10 17 2m33 1q9 9 17-1" fill="none" stroke="#543536" stroke-width="3.3" stroke-linecap="round"/>
<path d="M85 129q6-4 13 0-4 11-9 5Z" fill="#473131"/><ellipse cx="55" cy="126" rx="7" ry="3" fill="#f4a587"/><ellipse cx="128" cy="128" rx="7" ry="3" fill="#f4a587"/></g>
<path d="M204 110q-4 28-47 29-54-1-96 10-11 19 36 18 94 9 109-22 6-23-2-35" fill="#f28b45"/><path d="M101 144q-30 2-44-11-29 37 54 35l-13-7 12-5-12-4 10-7" fill="#ffebcd"/><path d="M162 147q21 1 32-14" fill="none" stroke="#ffc58b" stroke-width="3" stroke-linecap="round"/>
<g fill="#ffce74"><circle cx="32" cy="161" r="3"/><circle cx="211" cy="153" r="3.6"/><circle cx="218" cy="160" r="2"/></g></svg>`}

