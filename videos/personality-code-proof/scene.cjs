'use strict';
// Code-drawn B1-style proof. No raster art or generated-image plates.
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
const smooth = (t,a,b) => { const x=clamp((t-a)/(b-a)); return x*x*(3-2*x); };
const mix = (a,b,u) => a+(b-a)*u;
const f = n => Number(n.toFixed(2));
const ink='#242321', red='#c8443d', paper='#fbfaf8', gray='#a19c96';
function path(d,width=5,color=ink,fill='none',extra='') { return `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`; }
function text(x,y,s,size=29,color=ink,weight=400,anchor='middle') { return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="DejaVu Sans, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${s}</text>`; }
function draw(d,len,p,width=5,color=ink) {return path(d,width,color,'none',`stroke-dasharray="${len} ${len}" stroke-dashoffset="${f(len*(1-clamp(p)))}"`);}
function arm(x1,y1,ex,ey,x2,y2) {return path(`M${f(x1)} ${f(y1)} Q${f(ex)} ${f(ey)} ${f(x2)} ${f(y2)}`,6);}
function actor(t, mode) {
 const calm=smooth(t,1.8,2.8), gesture=mode==='control'?smooth(t,7.05,8.65):0;
 const sway=mode==='opening' ? (1-calm)*Math.sin(t*18)*2 + calm*Math.sin(t*2)*1.5 : Math.sin(t*2)*1.5;
 const wind=mode==='opening'?smooth(t,3.55,4.25)*(1-smooth(t,5.25,5.8)):0;
 const lean=mode==='opening' ? mix(-11,0,calm) + 7*wind*Math.sin(t*5) : 0;
 const breath=Math.sin(t*2.3)*1.8;
 const h=mode==='opening' ? mix(-5,0,calm) : -2;
 const bx=360+sway, hy=655+breath;
 // Body, arms and face are continuously positioned with the body, never separate static cels.
 let s=path(`M${f(bx+lean)} ${f(hy+51)} Q${f(bx+lean)} ${f(hy+143)} ${f(bx+1)} ${f(hy+213)}`,7);
 s+=path(`M${f(bx+1)} ${f(hy+213)} Q${f(bx-34)} ${f(hy+279)} ${f(bx-60)} ${f(hy+338)} l-17 3`,7);
 s+=path(`M${f(bx+1)} ${f(hy+213)} Q${f(bx+37)} ${f(hy+279)} ${f(bx+59)} ${f(hy+338)} l18 3`,7);
 const shout=mode==='opening' ? (1-calm)*smooth(t,.1,.55) : 0;
 const leftX=mix(bx-64,bx-94,shout), leftY=mix(hy+177,hy+73,shout);
 s+=arm(bx+lean-2,hy+78,bx-54,hy+109,leftX,leftY);
 const hx=mix(mix(bx+65,bx+96,shout),bx+105,gesture), hyHand=mix(mix(hy+175,hy+72,shout),hy+36,gesture);
 s+=arm(bx+lean+3,hy+77,mix(bx+55,bx+57,gesture),mix(hy+115,hy+57,gesture),hx,hyHand);
 if(gesture>.1) s+=path(`M${f(hx)} ${f(hyHand)} l${f(9*gesture)} ${f(-18*gesture)} m${f(-9*gesture)} ${f(18*gesture)} l${f(16*gesture)} ${f(-9*gesture)}`,4);
 s+=`<g transform="translate(${f(bx+lean)} ${f(hy+h)}) rotate(${f(mode==='opening'?(1-calm)*-8:0)})">`;
 s+=path('M-57 -4 C-58 -38 -35 -61 0 -61 C36 -61 59 -38 57 -4 C56 30 33 52 0 52 C-35 52 -58 30 -57 -4 Z',5,paper,paper).replace(`stroke="${paper}"`,`stroke="${ink}"`);
 // Brows, eyes, mouth: animated mood change rather than a static face.
 let angry=mode==='opening'?1-calm:0;
 s+=path(`M-29 ${f(-14-5*angry)} l17 ${f(4*angry)} M12 ${f(-14+4*angry)} l17 ${f(-4*angry)}`,3.2);
 s+=`<circle cx="-20" cy="-3" r="3.8" fill="${ink}"/><circle cx="20" cy="-3" r="3.8" fill="${ink}"/>`;
 s+=angry>.2 ? `<ellipse cx="0" cy="20" rx="${f(8+angry*5)}" ry="${f(3+angry*(5+3*Math.abs(Math.sin(t*12))))}" fill="none" stroke="${ink}" stroke-width="4"/>` : path('M-16 18 Q0 27 16 18',3.5);
 s+=path('M-21 -62 Q-7 -74 5 -64 M-6 -65 Q3 -78 13 -66',3);
 return s+'</g>';
}
const captions = [
 [0,2.23,'A powerful man is not loud.'],[2.23,3.22,'He is calm,'],[3.22,4.1,'focused, and'],[4.1,5.801,'impossible to shake.'],
 [5.801,7.063381,'Number one:'],[7.063381,8.847783,'control your emotions.'],[8.847783,10.61,'Pause before you react.']
];
function frame(t) {
 const mode=t<5.95?'opening':'control';
 let s=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280"><rect width="720" height="1280" fill="${paper}"/>`;
 const fadeIn=smooth(t,0,.35);
 if(mode==='opening') {
   const calm=smooth(t,1.8,2.8);
   s+=`<g opacity="${f(fadeIn)}">`;
   s+=text(62,127,'A POWERFUL MAN',34,ink,700,'start');
   s+=text(62,175,'IS NOT LOUD.',34,red,700,'start');
   s+=draw('M62 190 Q190 196 316 190',260,smooth(t,.4,1.1),4,red);
   // Shouting lines subside; wind arrives and bends around the rooted character.
   const loud=(1-smooth(t,1.6,2.55))*smooth(t,.3,.65);
   s+=`<g opacity="${f(loud)}">`+path('M436 616 L485 585 M446 644 L511 638 M441 672 L488 695',4,red)+path('M456 608 Q482 596 492 609 Q505 590 516 606',3.2,red)+`</g>`;
   const wind=smooth(t,3.4,4.2)*(1-smooth(t,5.35,5.85));
   for(let i=0;i<3;i++){ const y=600+i*83, drift=16*Math.sin(t*3+i); s+=`<g opacity="${f(wind*(.6+i*.1))}">`+path(`M${f(75+drift)} ${y} Q210 ${y-24} 282 ${y-5}`,3,gray)+path(`M${f(450+drift)} ${y+16} Q550 ${y-9} 634 ${y+5}`,3,gray)+`</g>`; }
   s+=actor(t,mode);
   s+=path('M235 1002 Q360 1008 485 1002',3,gray);
   const label=smooth(t,2.65,3.2); s+=`<g opacity="${f(label)}">`+text(360,1070,'CALM IS STRENGTH',25,red,700)+`</g></g>`;
 } else {
   const scene=smooth(t,5.95,6.25); s+=`<g opacity="${f(scene)}">`;
   s+=text(62,127,'RULE 01',25,gray,700,'start')+text(62,180,'CONTROL YOUR',34,ink,700,'start')+text(62,226,'EMOTIONS.',34,red,700,'start');
   s+=draw('M62 241 Q195 245 289 240',230,smooth(t,7.0,7.6),4,red);
   s+=actor(t,mode);
   s+=path('M235 1002 Q360 1008 485 1002',3,gray);
   // One fuse is progressively drawn, then the spark fades only after the raised hand meets it.
   let fuse=smooth(t,6.9,8.9), stop=smooth(t,8.8,9.3), x=mix(636,468,fuse);
   s+=path(`M638 690 Q${f((638+x)/2)} 702 ${f(x)} 690`,5,red);
   let spark=(1-stop)*smooth(t,6.9,7.15);
   if(spark>0) s+=`<g opacity="${f(spark)}" transform="translate(${f(x)} 690) rotate(${f(t*80)})">`+path('M-12 0 H12 M0 -12 V12 M-8 -8 L8 8 M8 -8 L-8 8',3,red)+`</g>`;
   const pause=smooth(t,8.9,9.35); s+=`<g opacity="${f(pause)}">`+text(360,1070,'PAUSE FIRST.',25,red,700)+`</g></g>`;
 }
 const cap=captions.find(c=>t>=c[0]&&t<c[1]);
 if(cap){s+=text(360,1170,cap[2],24,ink);}
 return s+'</svg>';
}
module.exports={frame};
