'use strict';
const assert = require('node:assert/strict');
const {frame} = require('./scene.cjs');
for (let i=0;i<318;i++) {
  const svg=frame(i/30);
  assert.match(svg, /^<svg /);
  assert.match(svg, /<\/svg>$/);
  assert.doesNotMatch(svg, /(?:NaN|Infinity|<image\b|data:image)/);
}
assert.match(frame(1),/IS NOT LOUD/);
assert.match(frame(7.5),/CONTROL YOUR/);
assert.match(frame(9.5),/PAUSE FIRST/);
console.log('318 SVG frames pass; no image elements or non-finite geometry');
