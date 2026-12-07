import {createCanvas} from '@napi-rs/canvas';
import {writeFileSync} from 'node:fs';
import {drawHuman, pose, EXPR} from '/home/user/Monarch.Stickman/video_anim/lib/body.mjs';
import {paperTexture, vignette} from '/home/user/Monarch.Stickman/video_anim/lib/draw.mjs';
const W=1500,H=900, c=createCanvas(W,H), ctx=c.getContext('2d');
ctx.fillStyle='#efe9dc'; ctx.fillRect(0,0,W,H);
paperTexture(ctx,W,H,0,{density:1});
const S=165/740;
// 1) full-height 1704 px figure would not fit; render a close-up of the head at big scale on a strip
const c2=createCanvas(700,900), x2=c2.getContext('2d');
x2.fillStyle='#efe9dc'; x2.fillRect(0,0,700,900);
drawHuman(x2,{base:[360, 512], scale:0.92, p:pose({lean:0}), expr:EXPR.neutral, facing:1});
// 2) the three poses at moderate size
const sole=840; const S2=520/740;
drawHuman(ctx,{base:[260, sole-380*S2], scale:S2, p:pose({lean:0}), expr:EXPR.neutral, facing:1});
drawHuman(ctx,{base:[700, sole-380*S2], scale:S2, p:pose({lean:14, handR:[830,580], bend:-6}), expr:EXPR.strain, facing:1});
drawHuman(ctx,{base:[1150, sole-380*S2], scale:S2, p:pose({lean:-8, headTilt:14, shoulderTilt:-4}), expr:EXPR.tired, facing:-1});
vignette(ctx,W,H,{strength:0.16});
writeFileSync('/tmp/hum.png', c.toBuffer('image/png'));
writeFileSync('/tmp/hum_big.png', c2.toBuffer('image/png'));
console.log('ok');
