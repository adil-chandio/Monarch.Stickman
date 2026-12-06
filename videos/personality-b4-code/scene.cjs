'use strict';
// Original B4-inspired procedural animation. All visuals are vector geometry,
// not reference plates or generated stills. Story is an editorial metaphor.
const W=720,H=1280, ink='#111823', ivory='#f6f4e9', red='#e36b59';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=(t,a,b)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
const lerp=(a,b,t)=>a+(b-a)*t;
const n=x=>Math.round(x*100)/100;
const P=(d,fill='none',stroke=ink,w=4,attrs='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${attrs}/>`;
const R=(x,y,w,h,fill,stroke=ink,sw=4,rx=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const C=(x,y,r,fill,stroke=ink,w=4)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const G=(x,y,s,body,rot=0)=>`<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(s)})">${body}</g>`;
const T=(x,y,txt,size,color=ivory,weight='700',anchor='middle',extra='')=>`<text x="${x}" y="${y}" fill="${color}" font-family="DejaVu Sans, sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" ${extra}>${txt}</text>`;
function defs(){return `<defs><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#536a80"/><stop offset="1" stop-color="#2c4053"/></linearGradient><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#243b59"/><stop offset="1" stop-color="#617589"/></linearGradient><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#112235" stop-opacity="0"/><stop offset="1" stop-color="#101825" stop-opacity=".7"/></linearGradient><linearGradient id="warm" x2="1" y2="1"><stop stop-color="#f4c381"/><stop offset="1" stop-color="#b87957"/></linearGradient><clipPath id="glass"><path d="M77 236 H641 V748 H77Z"/></clipPath></defs>`;}
function skyline(){let s='';const buildings=[[64,450,85,258],[152,404,80,304],[235,491,67,217],[299,364,110,344],[411,435,73,273],[485,387,72,321],[558,465,87,243]];
 for(const [x,y,w,h] of buildings){s+=R(x,y,w,h,'#30465e','#223448',3);for(let row=0;row<4;row++) for(let col=0;col<3;col++) if((row+col+x)%3!==0){s+=R(x+12+col*19,y+30+row*44,9,15,(row+col)%3?'#e3bb7c':'#7c93a1','none',0,1);}} return s;}
function windowScene(t){let s=R(52,207,616,562,'#172b41',ink,9,4)+R(77,236,564,512,'url(#sky)',ink,4);
 s+=`<g clip-path="url(#glass)">${skyline()}`;
 for(let i=0;i<36;i++){let x=(i*131+43)%660,y=220+((i*89+t*75)%550);s+=P(`M${n(x)} ${n(y)} l-11 30`,'none','#adc0ce',2,`opacity=".35"`);}s+='</g>';
 s+=P('M360 235 V748 M78 486 H640','none','#1a2938',8)+P('M70 751 H649','none','#a78b71',10)+P('M82 228 H633','none','#96a7ad',2,`opacity=".4"`);return s;}
function room(t){let s=R(0,0,720,1280,'url(#wall)','none',0)+P('M0 865 L720 865 L720 1280 L0 1280 Z','#344352','none',0);
 s+=P('M0 866 H720 M0 885 H720','none','#172532',7);
 for(let i=0;i<5;i++)s+=P(`M${i*210-70} 1280 L${i*90+100} 885`,'none','#253542',3);
 s+=windowScene(t);
 // practical lamp, shelves and papers are drawn as part of the room, not images
 s+=R(18,787,88,27,'#6c7476',ink,4)+R(29,815,65,37,'#3d505e',ink,4)+P('M60 786 V710 M28 714 Q60 674 92 714Z','url(#warm)',ink,4)+P('M35 713 H85','none','#fae1a3',3);
 s+=R(662,341,30,347,'#4d6170',ink,4)+P('M663 425 H692 M663 509 H692 M663 592 H692','none','#1a2834',4);
 s+=P('M0 0 H720 V1280 H0 Z','url(#shade)','none',0); return s;}
function glove(x,y,angle=0,s=1,open=false){const d=open?'M-12 5 Q-17 -1 -15 -9 L-13 -23 Q-12 -29 -8 -28 Q-4 -27 -4 -21 L-4 -30 Q-3 -36 1 -35 Q5 -34 5 -28 L5 -20 L8 -27 Q10 -31 13 -28 Q16 -26 13 -20 L10 -12 Q18 -18 21 -13 Q23 -10 18 -5 L9 5 Q3 10 -5 10 Z':'M-14 -6 Q-16 -15 -8 -18 L5 -18 Q14 -17 14 -8 L14 0 Q11 8 1 9 L-9 8 Q-15 6 -14 -6 Z';return G(x,y,s,P(d,ivory,ink,3)+P('M-6 -14 L-5 -5 M1 -15 L1 -5 M8 -14 L7 -5','none','#81909a',1.5),angle);}
// Continuous skeleton: hands are attached to arms; legs meet the same pelvis.
function figure(x,y,s,opts={}) {const {mood='calm',lean=0,arm=0,raise=0,t=0,other=false}=opts;
 let body='';const sh={x:lean,y:-138},hip={x:0,y:0};const ax=lerp(-56,-83,arm),ay=lerp(-64,-155,arm), bx=lerp(61,99,raise),by=lerp(-51,-151,raise);
 body+=P(`M${sh.x} ${sh.y} Q${lean*.8} -74 0 0 M0 0 Q-21 55 -36 116 L-48 120 M0 0 Q27 55 42 116 L54 120`,'none',ink,8);
 body+=P(`M${sh.x} -130 Q-44 -115 ${n(ax)} ${n(ay)} M${sh.x} -130 Q55 -112 ${n(bx)} ${n(by)}`,'none',ink,8);
 body+=glove(ax,ay,-15,0.85,arm>.4)+glove(bx,by,raise>0?-40:15,0.85,raise>.4);
 const headY=-193+Math.sin(t*2)*1.4;
 body+=G(lean,headY,1,`<ellipse cx="0" cy="0" rx="62" ry="65" fill="#e9edf0" stroke="${ink}" stroke-width="5"/>`+
 P('M-58 -5 Q-61 46 -23 58 Q-35 24 -35 -47 Q-52 -35 -58 -5Z','#a3b6ca','none',0)+
 `<ellipse cx="-19" cy="-3" rx="5" ry="${mood==='worried'?8:6}" fill="${ink}"/><ellipse cx="20" cy="-3" rx="5" ry="${mood==='worried'?8:6}" fill="${ink}"/>`+
 (mood==='angry'?P('M-35 -21 L-14 -14 M12 -14 L34 -22','none',ink,4)+`<ellipse cx="1" cy="24" rx="9" ry="${n(6+Math.abs(Math.sin(t*8))*5)}" fill="#2c2730" stroke="${ink}" stroke-width="3"/>`:mood==='worried'?P('M-35 -18 Q-25 -27 -14 -20 M12 -20 Q24 -27 35 -18 M-9 26 Q0 18 9 26','none',ink,3):P('M-29 -18 Q-20 -22 -12 -18 M12 -18 Q20 -22 29 -18 M-10 23 Q0 26 10 23','none',ink,3)));
 return G(x,y,s,body,other?-3:0);}
function foreground(){return P('M0 1060 L125 995 L450 1015 L720 1100 L720 1280 H0 Z','#344653',ink,6)+P('M0 1060 L125 995 L450 1015 L720 1100 L720 1134 L454 1051 L127 1037 L0 1101 Z','#647988',ink,5)+P('M80 1064 L190 1043 L280 1054 L178 1079 Z','#d9d0bc',ink,3)+P('M128 1061 L203 1054','none','#a89c89',2);}
function title(label,redWord){return T(46,92,label,26,'#f3e7d2','700','start',`letter-spacing="2"`)+P('M46 110 H178','none',red,4)+T(46,151,redWord,21,'#eac1aa','700','start',`letter-spacing="1"`);}
function closeFace(t){const calm=ease(t,2.2,3.05),look=ease(t,3.1,3.85);let s=room(t);
 s+=P('M0 790 Q360 698 720 790 L720 1280 H0Z','#344e62','none',0);
 s+=G(360,650,2.9, P('M0 16 Q0 112 -20 180 M0 39 Q50 99 80 132','none',ink,9)+glove(80,132,20,1.1));
 s+=G(360,522,2.35,`<ellipse cx="0" cy="0" rx="74" ry="77" fill="#e9edf0" stroke="${ink}" stroke-width="5"/>`+P('M-69 -12 Q-72 50 -30 68 Q-39 18 -38 -60 Q-62 -43 -69 -12Z','#a6b9cc','none',0)+
 `<ellipse cx="${n(-24+look*4)}" cy="-3" rx="6" ry="${n(7+3*(1-calm))}" fill="${ink}"/><ellipse cx="${n(24+look*4)}" cy="-3" rx="6" ry="${n(7+3*(1-calm))}" fill="${ink}"/>`+
 P(`M-35 -23 Q-23 ${n(-34+10*calm)} -13 -23 M12 -23 Q23 ${n(-34+10*calm)} 35 -23`,'none',ink,3.3)+P(`M-13 30 Q0 ${n(22+10*calm)} 13 30`,'none',ink,3.2));
 s+=P('M0 0 H720 V1280 H0 Z','url(#shade)','none',0);return s;}
const caps=[[0,2.23,'A powerful man is not loud.'],[2.23,3.22,'He is calm,'],[3.22,4.1,'focused, and'],[4.1,5.801,'impossible to shake.'],[5.801,7.063,'Number one:'],[7.063,8.848,'control your emotions.'],[8.848,10.6,'Pause before you react.']];
function frame(t){let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs()}`;
 if(t<2.23){s+=room(t);s+=figure(238,932,1.28,{t,lean:-2,mood:'calm'});s+=figure(523,941,1.08,{t,lean:-14,mood:'angry',arm:.75+.18*Math.sin(t*5),other:true});
 let wave=.55+.25*Math.sin(t*5);s+=`<g opacity="${n(wave)}">`+P('M414 670 Q385 680 382 702 M395 648 Q349 665 343 709','none',red,5)+`</g>`+foreground()+title('A POWERFUL MAN','STRENGTH IS QUIET');
 }else if(t<4.1){s+=closeFace(t)+title('HE IS CALM','FOCUS UNDER PRESSURE');
 }else if(t<5.801){s+=room(t);s+=figure(365,940,1.5,{t,lean:Math.sin(t*4)*3,mood:'calm'});
 s+=P('M0 1030 Q250 1005 720 1030 L720 1280 H0Z','#2d414f','none',0)+P('M0 1030 Q250 1005 720 1030','none','#8797a0',3)+title('UNSHAKEN','EVEN UNDER PRESSURE');
 }else if(t<8.8){s+=room(t);s+=figure(240,932,1.28,{t,lean:0,mood:'calm',raise:0});const gesture=ease(t,6.8,8.3);s+=figure(519,940,1.08,{t,lean:-11,mood:'angry',arm:.2+gesture*.7,other:true});
 s+=`<g opacity="${n(.4+gesture*.4)}">`+P('M414 675 Q385 685 382 704 M396 652 Q350 671 346 712','none',red,5)+`</g>`+foreground()+title('RULE 01','CONTROL YOUR EMOTIONS');
 }else{ s+=room(t); const raised=ease(t,8.848,9.45);s+=figure(340,1008,1.65,{t,mood:'calm',raise:raised,lean:0});
 s+=G(624,700,1.7, P('M40 -60 Q-5 -38 -30 2','none',ink,9)+glove(-30,2,100,1.15,true));
 s+=P('M0 1055 Q360 1040 720 1065 L720 1280 H0 Z','#293d4a','none',0)+title('BEFORE YOU REACT','PAUSE FIRST'); }
 const cap=caps.find(c=>t>=c[0]&&t<c[1]);if(cap)s+=`<rect x="0" y="1150" width="720" height="130" fill="#121d2b" opacity=".70"/>`+T(360,1215,cap[2],26,ivory,'700','middle',`paint-order="stroke" stroke="#101823" stroke-width="4" stroke-linejoin="round"`);
 return s+'</svg>';}
module.exports={frame, defs, room, figure, foreground, closeFace, glove, title, P, R, C, G, T, ease, caps};
