// Real browser smoke test: local synthetic PNG + rendered video, no private media.
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const bin=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!bin)throw Error('Chrome is required for the real browser render smoke test.');
const root=process.cwd(),dir=await mkdtemp(join(tmpdir(),'ugc-chrome-'));
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><title>Local video smoke</title><canvas id="c" width="360" height="640"></canvas>');return}
  const file=resolve(root,'.'+path);if(!file.startsWith(root+'/')||extname(file)!=='.js'){res.writeHead(404);res.end();return}
  res.setHeader('content-type','text/javascript');res.end(await readFile(file));
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
const chrome=spawn(bin,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-port=0','--user-data-dir='+dir,'http://127.0.0.1:'+port+'/'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let debugPort;for(let i=0;i<100;i++){try{debugPort=(await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];if(debugPort)break}catch{}await wait(100)}
 assert.ok(debugPort,'Chrome debugging endpoint');
 let page;for(let i=0;i<60;i++){const tabs=await (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json();page=tabs.find(t=>t.type==='page'&&t.url.includes('127.0.0.1:'+port));if(page)break;await wait(100)}
 assert.ok(page,'Synthetic test page');
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
 const expression=String.raw`(async()=>{
 const {normalizePlan,renderVideo,extensionFor}=await import('/ai-video-lab.js');
 const canvas=document.querySelector('#c'),image=document.createElement('canvas');image.width=200;image.height=300;const g=image.getContext('2d');g.fillStyle='#9cbbb1';g.fillRect(0,0,200,300);g.fillStyle='#fff';g.fillRect(55,70,80,160);const png=await new Promise(r=>image.toBlob(r,'image/png'));const file=new File([png],'synthetic.png',{type:'image/png'});
 const {foregroundFor,lastCoverage}=await import('/video-lab-masks.js');const mask={mode:'border',color:'#9cbbb1',tolerance:15,feather:0,placement:'cutout'};const fg=foregroundFor(image,mask);if(!fg||lastCoverage(image)<.6||fg.getContext('2d').getImageData(0,0,1,1).data[3]!==0||fg.getContext('2d').getImageData(80,100,1,1).data[3]!==255)throw Error('Synthetic foreground mask failed');
 const plan=normalizePlan({title:'Synthetic',scenes:[{seconds:.7,title:'Product',mask,effects:['punch','photo','kinetic']},{seconds:.7,title:'Details',mask:{...mask,placement:'behind'},effects:['glass','spotlight','split']}],soundFX:true});
 const blob=await renderVideo({canvas,plan,files:[file,file]});if(!blob.size||!extensionFor(blob.type))throw Error('Empty export');
 const video=document.createElement('video');video.muted=true;video.playsInline=true;const url=URL.createObjectURL(blob);
 try{await new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('Decode timed out')),10000);video.onloadeddata=()=>{clearTimeout(timer);r()};video.onerror=()=>{clearTimeout(timer);j(Error('Cannot decode output'))};video.src=url;video.load()});return {bytes:blob.size,type:blob.type,width:video.videoWidth,height:video.videoHeight}}finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
 })()`;
 const response=await new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('Real browser smoke timeout')),30000);ws.addEventListener('message',ev=>{const data=JSON.parse(ev.data);if(data.id===1){clearTimeout(timer);r(data)} });ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}}))});
 if(response.result?.exceptionDetails)throw Error(JSON.stringify(response.result.exceptionDetails));const v=response.result?.result?.value;assert.ok(v?.bytes>1000);assert.equal(v.width,360);assert.equal(v.height,640);console.log('Decoded browser-rendered synthetic Reel:',v);
}finally{ws?.close();chrome.kill('SIGTERM');server.close();await wait(500);await rm(dir,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}
