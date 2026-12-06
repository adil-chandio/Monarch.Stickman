'use strict';
const assert=require('node:assert/strict'),{frame,shots}=require('./scene.cjs');
assert.equal(shots[0].start,0);for(let i=0;i<shots.length;i++){assert.ok(shots[i].end-shots[i].start<=3);if(i)assert.equal(shots[i-1].end,shots[i].start);}
for(let i=0;i<318;i++){const s=frame(i/30);assert.match(s,/^<svg /);assert.match(s,/<\/svg>$/);assert.doesNotMatch(s,/(?:NaN|Infinity|<image\b|data:image)/);}
assert.match(frame(9.4),/PAUSE BEFORE REACTING/);console.log('318 frames, five continuous shots, no embedded image plates');
