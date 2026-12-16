import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const file='out/mask-smoke.mp4';
const inspect=(t,x,y)=>{
 const r=spawnSync('ffmpeg',['-v','error','-ss',String(t),'-i',file,'-vf','crop=2:2:'+x+':'+y+',format=rgb24','-frames:v','1','-f','rawvideo','pipe:1'],{maxBuffer:1024*1024});
 assert.equal(r.status,0,r.stderr?.toString());assert.equal(r.stdout.length,12);
 return [0,1,2].map(c=>(r.stdout[c]+r.stdout[c+3]+r.stdout[c+6]+r.stdout[c+9])/4);
};
for(const time of [.2,.7]){
 const foreground=inspect(time,540,600),background=inspect(time,260,400);
 assert.ok(foreground[0]>140&&foreground[1]<80&&foreground[2]<80,'Expected preserved red product at '+time+': '+foreground);
 assert.ok(background.every(c=>c<65),'Expected replaced green background at '+time+': '+background);
 console.log('Masked foreground and background verified',time,foreground,background);
}
