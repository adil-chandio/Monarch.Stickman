'use strict';
// B4-inspired code-only opening. Camera is 2D; no reference image is embedded.
const a=require('../scene.cjs'); const {defs,room,figure,foreground,closeFace,glove,P,G,T,ease,caps}=a;
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const shots=[
 {start:0,end:2.23,z0:1.05,z1:1.13,x0:0,x1:-22,y0:0,y1:-18, label:'POWER IS NOT LOUD'},
 {start:2.23,end:4.10,z0:1.00,z1:1.07,x0:0,x1:6,y0:0,y1:-12,label:'CHOOSE CALM'},
 {start:4.10,end:5.801,z0:1.07,z1:1.13,x0:8,x1:0,y0:0,y1:-10,label:'STAND YOUR GROUND'},
 {start:5.801,end:8.8,z0:1.04,z1:1.10,x0:0,x1:-12,y0:0,y1:-8,label:'01 / CONTROL'},
 {start:8.8,end:10.6,z0:1.05,z1:1.13,x0:0,x1:-16,y0:0,y1:-20,label:'PAUSE BEFORE REACTING'}
];
const mix=(a,b,u)=>a+(b-a)*u, n=x=>Math.round(x*100)/100;
function camera(t,shot,body){let p=ease(t,shot.start,shot.end),z=mix(shot.z0,shot.z1,p),x=mix(shot.x0,shot.x1,p),y=mix(shot.y0,shot.y1,p);return `<g transform="translate(${n(360+x)} ${n(700+y)}) scale(${n(z)}) translate(-360 -700)">${body}</g>`;}
function frame(t){let shot=shots.find(s=>t>=s.start&&t<s.end)||shots[shots.length-1], body='';
 if(t<2.23){let gesture=ease(t,.32,1.0); body+=room(t)+figure(238,932,1.28,{t,lean:-2,mood:'calm'});body+=figure(523,941,1.08,{t,lean:-10-6*gesture,mood:'angry',arm:.25+.5*gesture,other:true});body+=`<g opacity="${n(.3+.45*gesture)}">`+P('M414 670 Q385 680 382 702 M395 648 Q349 665 343 709','none','#e36b59',5)+'</g>'+foreground();
 }else if(t<4.10){body=closeFace(t);
 }else if(t<5.801){body=room(t)+figure(365,940,1.5,{t,lean:Math.sin(t*4)*3,mood:'calm'})+P('M0 1030 Q250 1005 720 1030 L720 1280 H0Z','#2d414f','none',0)+P('M0 1030 Q250 1005 720 1030','none','#8797a0',3);
 }else if(t<8.8){let g=ease(t,6.8,8.3);body=room(t)+figure(240,932,1.28,{t,mood:'calm'})+figure(519,940,1.08,{t,lean:-11,mood:'angry',arm:.2+g*.7,other:true})+`<g opacity="${n(.35+g*.45)}">`+P('M414 675 Q385 685 382 704 M396 652 Q350 671 346 712','none','#e36b59',5)+'</g>'+foreground();
 }else{let raised=ease(t,8.8,9.45);body=room(t)+figure(340,1008,1.65,{t,mood:'calm',raise:raised})+G(624,700,1.7,P('M40 -60 Q-5 -38 -30 2','none','#111823',9)+glove(-30,2,100,1.15,true))+P('M0 1055 Q360 1040 720 1065 L720 1280 H0 Z','#293d4a','none',0);}
 let s=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">${defs()}${camera(t,shot,body)}`;
 // Camera excludes UI: title and subtitles stay within a stable phone safe area.
 s+='<rect x="0" y="0" width="720" height="164" fill="#111e2b" opacity=".70"/>';
 s+=T(45,76,shot.label,27,'#f3e9d9','700','start', 'letter-spacing="1"')+P('M45 99 H202','none','#e36b59',4);
 let cap=caps.find(c=>t>=c[0]&&t<c[1]); if(cap)s+='<rect x="0" y="1145" width="720" height="135" fill="#111c2b" opacity=".82"/>'+T(360,1212,cap[2],27,'#f8f3e9','700','middle','paint-order="stroke" stroke="#101823" stroke-width="4" stroke-linejoin="round"');
 return s+'</svg>';}
module.exports={frame,shots};
