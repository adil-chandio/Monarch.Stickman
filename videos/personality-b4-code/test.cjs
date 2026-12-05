'use strict';
const assert=require('node:assert/strict'),{frame}=require('./scene.cjs');
for(let i=0;i<318;i++){let s=frame(i/30);assert.match(s,/^<svg /);assert.match(s,/<\/svg>$/);assert.doesNotMatch(s,/(?:NaN|Infinity|<image\b|data:image)/);}
assert.match(frame(1),/STRENGTH IS QUIET/);assert.match(frame(7),/CONTROL YOUR EMOTIONS/);assert.match(frame(9.5),/PAUSE FIRST/);console.log('318 generated SVG frames; finite coordinates; no image plates');
