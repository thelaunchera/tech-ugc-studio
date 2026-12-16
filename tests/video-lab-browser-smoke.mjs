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
  const file=resolve(root,'.'+path),ext=extname(file),modelAsset=process.env.UGC_SMART_CUTOUT==='1'&&file.startsWith(root+'/local-ai-kit/'),whisperAsset=process.env.UGC_WHISPER==='1'&&file.startsWith(root+'/local-whisper-kit/');
  const types={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.tflite':'application/octet-stream'};
  if(!file.startsWith(root+'/')||!(ext==='.js'||(modelAsset&&types[ext])||whisperAsset)){res.writeHead(404);res.end();return}
  res.setHeader('content-type',types[ext]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
const chrome=spawn(bin,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-port=0','--user-data-dir='+dir,'http://127.0.0.1:'+port+'/'],{stdio:['ignore','ignore','pipe']});
let startupLog='',spawnError;chrome.stderr.on('data',chunk=>{startupLog=(startupLog+chunk.toString()).slice(-6000)});chrome.on('error',error=>{spawnError=error});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let debugPort;for(let i=0;i<300;i++){if(spawnError||chrome.exitCode!==null)break;try{debugPort=(await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];if(debugPort)break}catch{}await wait(100)}
 assert.ok(debugPort,'Chrome debugging endpoint unavailable; exit='+chrome.exitCode+'; '+(spawnError?.message||'')+'\n'+startupLog);
 let page;for(let i=0;i<150;i++){if(chrome.exitCode!==null)break;try{const tabs=await (await fetch('http://127.0.0.1:'+debugPort+'/json/list',{signal:AbortSignal.timeout(2000)})).json();page=tabs.find(t=>t.type==='page'&&t.url.includes('127.0.0.1:'+port));if(page)break}catch{}await wait(100)}
 assert.ok(page,'Synthetic test page unavailable\n'+startupLog);
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
 // A target URL in the DevTools listing does not mean navigation has committed.
 let nextId=10;
 const evaluate=expression=>new Promise((resolve,reject)=>{const id=nextId++;const finish=()=>{clearTimeout(timer);ws.removeEventListener('message',receive)};const receive=ev=>{const data=JSON.parse(ev.data);if(data.id!==id)return;finish();resolve(data)};const timer=setTimeout(()=>{finish();reject(Error('Page readiness evaluation timed out'))},2000);ws.addEventListener('message',receive);ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true}}))});
 const origin='http://127.0.0.1:'+port;
 let ready=false;for(let i=0;i<150;i++){try{const v=await evaluate('location.origin==='+JSON.stringify(origin)+' && document.readyState==="complete" && !!document.getElementById("c")');if(v.result?.result?.value===true){ready=true;break}}catch{}await wait(100)}
 assert.ok(ready,'Chrome navigation did not complete for '+origin+'\n'+startupLog);
 const expression=String.raw`(async()=>{
 const {normalizePlan,renderVideo,extensionFor,drawFrame}=await import(new URL('/ai-video-lab.js',location.origin).href);
 const canvas=document.querySelector('#c'),image=document.createElement('canvas');image.width=200;image.height=300;const g=image.getContext('2d');g.fillStyle='#9cbbb1';g.fillRect(0,0,200,300);g.fillStyle='#fff';g.fillRect(55,70,80,160);const png=await new Promise(r=>image.toBlob(r,'image/png'));const file=new File([png],'synthetic.png',{type:'image/png'});
 const {foregroundFor,lastCoverage}=await import(new URL('/video-lab-masks.js',location.origin).href);const mask={mode:'border',color:'#9cbbb1',tolerance:15,feather:0,placement:'cutout'};const fg=foregroundFor(image,mask);if(!fg||lastCoverage(image)<.6||fg.getContext('2d').getImageData(0,0,1,1).data[3]!==0||fg.getContext('2d').getImageData(80,100,1,1).data[3]!==255)throw Error('Synthetic foreground mask failed');
 const {openSmartCutout}=await import(new URL('/video-lab-smart-cutout.js',location.origin).href);let smartChecked=false;
 if(SMART_CUTOUT_FLAG){const {probeKit}=await import(new URL('/video-lab-kit.js',location.origin).href);const inventory=await probeKit();if(inventory.files!==6||inventory.bytes<=0)throw Error('Invalid hosted kit inventory');const session=await openSmartCutout();try{const cut=session.select(image,.47,.5,.5),p=cut.getContext('2d').getImageData(0,0,cut.width,cut.height).data;if(p[(150*cut.width+95)*4+3]<128)throw Error('Tapped product is missing from real ML mask');if(p[3]>128)throw Error('Expected transparent background corner');smartChecked=true}finally{session.close()}}
 else{try{const session=await openSmartCutout();session.close();throw Error('Unexpected enabled model kit')}catch(e){if(!e.message.includes('no está instalado'))throw e}}
 let whisperChecked=false;
 if(WHISPER_FLAG){const {runWhisper,transcriptionCues}=await import(new URL('/video-lab-whisper.js',location.origin).href);const res=await fetch('/local-whisper-kit/qa-audio.f32');if(!res.ok)throw Error('Missing generated speech fixture');const pcm=new Float32Array(await res.arrayBuffer());let energy=0;for(const v of pcm){if(!Number.isFinite(v))throw Error('Invalid PCM');energy+=v*v}if(pcm.length<16000||pcm.length>960000||Math.sqrt(energy/pcm.length)<.005)throw Error('Silent or invalid fixture');const duration=pcm.length/16000;const result=await runWhisper(pcm,'en');const cues=transcriptionCues(result,0,duration);if(!cues.length||!/\b(hello|world|test)\b/i.test(cues.map(c=>c.text).join(' ')))throw Error('Real Whisper recognition failed; raw='+JSON.stringify(result).slice(0,1200)+'; cues='+JSON.stringify(cues));whisperChecked=true;}
 const layerPlan=normalizePlan({scenes:[{seconds:1,edit:{layers:[{kind:'shape',color:'#ff0000',x:.5,y:.25,width:.3,size:.07}]}}]});drawFrame(canvas,layerPlan,.5,[null]);const overlay=canvas.getContext('2d').getImageData(180,160,1,1).data;if(overlay[0]<230||overlay[1]>20||overlay[2]>20)throw Error('Layer not rendered into actual canvas pixels');
 const pip=document.createElement('canvas');pip.width=pip.height=64;pip.getContext('2d').fillStyle='#00ff00';pip.getContext('2d').fillRect(0,0,64,64);const pipPlan=normalizePlan({scenes:[{seconds:1,overlays:[{id:'pip',name:'pip.png',x:.5,y:.25,width:.4,height:.3,shape:'animated',maskStart:.2,maskEnd:1}]}]});drawFrame(canvas,pipPlan,.5,[null],{pip});const p=canvas.getContext('2d').getImageData(180,160,1,1).data;if(p[1]<230||p[0]>20||p[2]>20)throw Error('Picture-in-picture pixels missing');const edge=canvas.getContext('2d').getImageData(241,160,1,1).data;if(edge[1]>230&&edge[0]<20)throw Error('Animated mask did not clip overlay');const pipFile=new File([await new Promise(r=>pip.toBlob(r,'image/png'))],'pip.png',{type:'image/png'});
 const effectPlan=normalizePlan({background:'#000000',accent:'#000000',scenes:[{seconds:1,creative:{transition:'dip-white',intensity:1,duration:.3}}]});drawFrame(canvas,effectPlan,0,[null]);const bright=canvas.getContext('2d').getImageData(10,10,1,1).data;if(bright[0]<250||bright[1]<250||bright[2]<250)throw Error('White transition missing');drawFrame(canvas,effectPlan,.5,[null]);const dark=canvas.getContext('2d').getImageData(10,10,1,1).data;if(dark[0]>10||dark[1]>10||dark[2]>10)throw Error('Transition remains outside boundary');
 const captionPlan=normalizePlan({background:'#000000',accent:'#000000',captionMode:'word',captionLook:{custom:true,highlight:'#ff0000',background:'#00ff00',opacity:1,y:.5},scenes:[{seconds:1,caption:'one two'}]});drawFrame(canvas,captionPlan,.75,[null]);const captionPixels=canvas.getContext('2d').getImageData(100,290,160,60).data;let green=0,red=0;for(let i=0;i<captionPixels.length;i+=4){if(captionPixels[i]<20&&captionPixels[i+1]>230&&captionPixels[i+2]<20)green++;if(captionPixels[i]>230&&captionPixels[i+1]<20&&captionPixels[i+2]<20)red++}if(!green||!red)throw Error('Custom caption background or active word missing');
 const plan=normalizePlan({title:'Synthetic',scenes:[{seconds:.7,title:'Product',mask,creative:{transition:'light-leak',entrance:'rise',light:'warm',title:'typewriter'},overlays:[{id:'pip',name:'pip.png',x:.75,y:.2,width:.3,height:.25}],effects:['punch','photo','kinetic']},{seconds:.7,title:'Details',mask:{...mask,placement:'behind'},effects:['glass','spotlight','split']}],soundFX:true});
 const blob=await renderVideo({canvas,plan,files:[file,file],overlayFiles:{pip:pipFile}});if(!blob.size||!extensionFor(blob.type))throw Error('Empty export');
 const video=document.createElement('video');video.muted=true;video.playsInline=true;const url=URL.createObjectURL(blob);
 try{await new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('Decode timed out')),10000);video.onloadeddata=()=>{clearTimeout(timer);r()};video.onerror=()=>{clearTimeout(timer);j(Error('Cannot decode output'))};video.src=url;video.load()});return {bytes:blob.size,type:blob.type,width:video.videoWidth,height:video.videoHeight,smartChecked,whisperChecked}}finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
 })()`.replace('SMART_CUTOUT_FLAG',process.env.UGC_SMART_CUTOUT==='1'?'true':'false').replace('WHISPER_FLAG',process.env.UGC_WHISPER==='1'?'true':'false');
 const response=await new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('Real browser smoke timeout')),(process.env.UGC_WHISPER==='1'?240000:90000));ws.addEventListener('message',ev=>{const data=JSON.parse(ev.data);if(data.id===1){clearTimeout(timer);r(data)} });ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}}))});
 if(response.result?.exceptionDetails)throw Error(JSON.stringify(response.result.exceptionDetails));const v=response.result?.result?.value;assert.ok(v?.bytes>1000);assert.equal(v.width,360);assert.equal(v.height,640);if(process.env.UGC_SMART_CUTOUT==='1')assert.equal(v.smartChecked,true);if(process.env.UGC_WHISPER==='1')assert.equal(v.whisperChecked,true);console.log('Decoded browser-rendered synthetic Reel:',v);
}finally{ws?.close();chrome.kill('SIGTERM');server.close();await wait(500);await rm(dir,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}
