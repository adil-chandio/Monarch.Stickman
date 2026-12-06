'use strict';
// Render SVG geometry frame-by-frame and mux the existing dry narration + music.
// Set NODE_PATH to the installed skill's node_modules, and FFMPEG to ffmpeg.
const fs=require('fs'), path=require('path'), {spawn}=require('child_process');
const sharp=require('sharp'); const {frame}=require('./scene.cjs');
const out=path.resolve(process.argv[2]||path.join(__dirname,'output','proof.mp4'));
const root=path.resolve(__dirname,'../powerful-personality-b5/scene');
const voice=path.join(root,'audio','voice.wav'), music=path.join(root,'audio','bgm.mp3');
const fps=30, frames=318; // 10.6 s, the end of "react"
const ffmpeg=process.env.FFMPEG||'ffmpeg';
fs.mkdirSync(path.dirname(out),{recursive:true});
const args=['-y','-loglevel','warning','-f','image2pipe','-framerate',String(fps),'-vcodec','png','-i','pipe:0','-i',voice,'-stream_loop','-1','-i',music,'-filter_complex','[1:a]volume=1.0[voice];[2:a]volume=0.09,afade=t=out:st=10:d=0.6[music];[voice][music]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9[a]','-map','0:v','-map','[a]','-frames:v',String(frames),'-t','10.6','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart',out];
const child=spawn(ffmpeg,args,{stdio:['pipe','inherit','inherit']});
let failed; child.on('error',err=>{failed=err});
child.stdin.on('error',err=>{failed=err});
(async()=>{try {for(let i=0;i<frames;i++){if(failed)throw failed; const png=await sharp(Buffer.from(frame(i/fps))).png().toBuffer(); if(!child.stdin.write(png)) await new Promise((ok,fail)=>{child.stdin.once('drain',ok);child.stdin.once('error',fail)}); if(i%60===0)console.log(`frame ${i}/${frames}`);}child.stdin.end();}catch(e){console.error(e);child.kill();process.exitCode=1;}})();
child.on('close',code=>{if(code!==0){console.error('ffmpeg exited',code);process.exitCode=1}else console.log('Wrote',out)});
