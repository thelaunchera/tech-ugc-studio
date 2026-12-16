import React,{useCallback,useLayoutEffect,useRef} from 'react';
import {AbsoluteFill,Composition,Sequence,Img,OffthreadVideo,Audio,Freeze,useCurrentFrame,useVideoConfig,registerRoot,staticFile,interpolate,delayRender,continueRender,cancelRender} from 'remotion';
import {normalizePlan} from '../../ai-video-lab.js';
import {captionAt,frameMotion} from '../../video-lab-effects.js';
import {maskRGBA,normalizeMask} from '../../video-lab-masks.js';
import {exportSize,transformAt} from '../../video-lab-editor.js';
import {overlayFrame} from '../../video-lab-overlays.js';
import {creativeFrame,titleReveal,drawCreativeLight,drawBoundary} from '../../video-lab-creative.js';
import {gainAt,drawStyledCaption} from '../../video-lab-audio.js';
const safeName=(v)=>typeof v==='string'&&v.length<=160&&!/[\\/:\u0000-\u001f]/.test(v)&&v!=='.'&&v!=='..'&&v.length?v:'';
const local=(name)=>{const n=safeName(name);if(!n)throw Error('Use a local filename, not a URL or path.');return staticFile(n)};
const demo={title:'Motion Studio',scenes:[{seconds:1,title:'Private creative lab',effects:['kinetic']}]};
// Pixel processing uses the same local mask algorithm as the browser Lab.
const MaskedVisual=({scene,src,isVideo,mediaStyle,fps})=>{
 const canvas=useRef(null),mask=normalizeMask(scene.mask);
 const paint=useCallback(source=>{
  const target=canvas.current;if(!target||!source)throw Error('Missing mask canvas or frame');
  const w=source.videoWidth||source.naturalWidth||source.width,h=source.videoHeight||source.naturalHeight||source.height;if(!w||!h)throw Error('Mask source has no dimensions');
  const factor=Math.min(1,(isVideo?480:900)/Math.max(w,h)),dw=Math.max(1,Math.round(w*factor)),dh=Math.max(1,Math.round(h*factor));
  if(target.width!==dw||target.height!==dh){target.width=dw;target.height=dh}
  const ctx=target.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,dw,dh);ctx.drawImage(source,0,0,dw,dh);
  const pixels=ctx.getImageData(0,0,dw,dh);pixels.data.set(maskRGBA(pixels.data,dw,dh,mask));ctx.putImageData(pixels,0,0);
 },[mask.mode,mask.color,mask.tolerance,mask.feather,isVideo]);
 // Explicitly block capture until the still image has decoded and the mask has been painted.
 useLayoutEffect(()=>{
  if(isVideo)return;
  const handle=delayRender('Decode and paint foreground still');let active=true,settled=false;
  const finish=()=>{if(!settled){settled=true;continueRender(handle)}};
  const image=new Image();image.src=src;
  image.decode().then(()=>{if(!active)return;paint(image);finish()}).catch(error=>{if(active){settled=true;cancelRender(error)}});
  return ()=>{active=false;finish()};
 },[src,isVideo,paint]);
 return <AbsoluteFill>
  <AbsoluteFill><canvas ref={canvas} style={{...mediaStyle,display:'block'}}/></AbsoluteFill>
  {isVideo&&<AbsoluteFill><OffthreadVideo muted src={src} trimBefore={Math.round(scene.start*fps)} onVideoFrame={paint} style={{opacity:0}}/></AbsoluteFill>}
 </AbsoluteFill>;
};
// Render the exact same light and boundary algorithms as the live Canvas editor.
const CreativeCanvas=({creative,width,height,bg,boundary=false})=>{
 const ref=useRef(null);useLayoutEffect(()=>{const target=ref.current;if(!target)return;const ctx=target.getContext('2d');ctx.clearRect(0,0,width,height);if(boundary)drawBoundary(ctx,creative,width,height,bg);else drawCreativeLight(ctx,creative,width,height)},[creative,width,height,bg,boundary]);
 return <canvas ref={ref} width={width} height={height} style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}/>;
};
const StyledCaption=({caption,look,width,height})=>{const ref=useRef(null);useLayoutEffect(()=>{const canvas=ref.current;if(!canvas)return;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,width,height);drawStyledCaption(ctx,caption,look,width,height)},[caption,look,width,height]);return <canvas ref={ref} width={width} height={height} style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}/>};
const Scene=({scene,plan,from,previous})=>{
 const frame=useCurrentFrame(),{fps,width,height}=useVideoConfig(),t=frame/fps,progress=Math.min(1,t/scene.seconds),fx=scene.effects,m=frameMotion(scene,progress,t),style=scene.styleOverride||plan.style;
 const enter=interpolate(frame,[0,Math.max(1,Math.round(.38*fps))],[0,1],{extrapolateRight:'clamp'}),split=fx.includes('split')||style==='split'||style==='journal';
 const mask=normalizeMask(scene.mask),masked=mask.mode!=='none'&&!!scene.mediaName;
 const base=transformAt(scene.edit,progress),creative=creativeFrame(scene,t),pose=creative.pose,tr={x:base.x+pose.x,y:base.y+pose.y,scale:base.scale*pose.scale,rotation:base.rotation+pose.rotation,opacity:base.opacity*pose.opacity},transformed={transform:'translate('+tr.x*width+'px,'+tr.y*height+'px) rotate('+tr.rotation+'deg) scale('+tr.scale+')',opacity:tr.opacity};
 const layers=position=>scene.edit.layers.filter(l=>l.position===position&&progress>=l.start&&progress<l.end).map((l,i)=><div key={i} style={{position:'absolute',left:l.x*width,top:l.y*height,width:l.width*width,transform:'translate(-50%,-50%) rotate('+l.rotation+'deg)',opacity:l.opacity,color:l.color,background:l.kind==='shape'?l.color:'transparent',height:l.kind==='shape'?l.size*width:undefined,fontSize:l.size*width,fontWeight:700,textAlign:'center',whiteSpace:'nowrap',overflow:'hidden',pointerEvents:'none'}}>{l.kind==='text'?l.text:null}</div>);
 const mediaLayers=position=>scene.overlays.filter(o=>o.position===position&&overlayFrame(o,scene.seconds,t)).map(o=>{const state=overlayFrame(o,scene.seconds,t),start=Math.ceil(o.start*scene.seconds*fps),trim=Math.round(o.offset*fps),style={width:'100%',height:'100%',objectFit:'cover'};return <div key={o.id} style={{position:'absolute',left:o.x*width,top:o.y*height,width:o.width*width,height:o.height*height,transform:'translate(-50%,-50%) rotate('+o.rotation+'deg)',opacity:o.opacity,overflow:'hidden',clipPath:o.shape==='rectangle'?'none':'ellipse('+(50*state.mask)+'% '+(50*state.mask)+'% at 50% 50%)'}}>{o.kind==='video'?<Sequence from={start} layout="none"><OffthreadVideo muted src={local(o.name)} trimBefore={trim} style={style}/></Sequence>:<Img src={local(o.name)} style={style}/>}</div>});
 const visual=(s,extra={},applyMask=false)=>{
  if(!s?.mediaName)return null;
  const isVideo=/\.(mp4|mov|webm|m4v)$/i.test(s.mediaName),mediaStyle={width:'100%',height:'100%',objectFit:fx.includes('cutout')&&scene.cutout?'contain':'cover',objectPosition:(m.focus.x*100)+'% '+(m.focus.y*100)+'%',transform:'scale('+m.zoom+')',...extra};
  if(applyMask){const node=<MaskedVisual scene={s} src={local(s.mediaName)} isVideo={isVideo} mediaStyle={mediaStyle} fps={fps}/>;return isVideo&&fx.includes('freeze')&&progress>.65?<Freeze frame={Math.round(scene.seconds*.65*fps)}>{node}</Freeze>:node;}
  if(!isVideo)return <Img src={local(s.mediaName)} style={mediaStyle}/>;
  const node=<OffthreadVideo muted src={local(s.mediaName)} trimBefore={Math.round(s.start*fps)} style={mediaStyle}/>;
  return fx.includes('freeze')&&progress>.65?<Freeze frame={Math.round(scene.seconds*.65*fps)}>{node}</Freeze>:node;
 };
 const caption=captionAt(plan,scene,(from+frame)/fps,t),text=caption.word>=0?caption.text.split(/\s+/).slice(Math.max(0,caption.word-2),caption.word+1).join(' '):caption.text;
 return <AbsoluteFill style={{backgroundColor:plan.background,color:plan.foreground,fontFamily:'Arial, sans-serif',overflow:'hidden'}}>
  <AbsoluteFill style={transformed}>{masked&&mask.placement==='cutout'?<AbsoluteFill style={{top:'6%',height:'68%',left:'6%',width:'88%',overflow:'hidden'}}>{visual(scene,{objectFit:'contain',transform:'scale('+(1+progress*.04)+')'},true)}</AbsoluteFill>:<AbsoluteFill style={{height:split?'64%':'100%',overflow:'hidden'}}>{visual(scene)}</AbsoluteFill>}</AbsoluteFill>
  {!masked&&fx.includes('split')&&previous?.mediaName&&<div style={{position:'absolute',top:'45%',height:'19%',left:'5%',width:'90%',overflow:'hidden',border:'4px solid '+plan.foreground}}>{visual(previous)}</div>}
  {!split&&<AbsoluteFill style={{background:'linear-gradient(transparent 40%, rgba(0,0,0,.85))'}}/>}
  {fx.includes('spotlight')&&<AbsoluteFill style={{background:'radial-gradient(circle at '+m.focus.x*100+'% '+m.focus.y*100+'%, transparent 15%, rgba(0,0,0,.45) 100%)'}}/>}
  {creative.light!=='none'&&<CreativeCanvas creative={creative} width={width} height={height} bg={plan.background}/>}
  {layers('behind')}{mediaLayers('behind')}
  <div style={{position:'absolute',left:72,right:72,top:masked&&mask.placement==='behind'?'35%':split?'68%':'64%',opacity:enter,transform:'translateY('+((1-enter)*28)+'px)',padding:fx.includes('glass')||style==='glass'?24:0,background:fx.includes('glass')||style==='glass'?'rgba(20,20,20,.7)':'transparent',clipPath:fx.includes('kinetic')?'inset(0 '+((1-enter)*100)+'% 0 0)':'none'}}>
   {scene.title&&<><div style={{width:135,height:6,background:plan.accent,marginBottom:22}}/><div style={{fontSize:Math.min(76,height*.065),fontWeight:750,lineHeight:1.1,overflowWrap:'anywhere',transform:creative.title==='slide'?'translateX('+(-16*(1-creative.titleProgress))+'%)':creative.title==='stamp'?'scale('+(.75+.25*creative.titleProgress)+')':undefined,transformOrigin:'left top',color:creative.title==='outline'?'transparent':undefined,WebkitTextStroke:creative.title==='outline'?'2px '+plan.foreground:undefined}}>{titleReveal(scene.title,creative)}</div></>}
  </div>
  {masked&&mask.placement==='behind'&&<AbsoluteFill style={transformed}><AbsoluteFill style={{height:split?'64%':'100%',overflow:'hidden'}}>{visual(scene,{},true)}</AbsoluteFill></AbsoluteFill>}
  {fx.includes('photo')&&<AbsoluteFill style={{inset:32,border:'18px solid '+plan.foreground,pointerEvents:'none'}}/>}
  {fx.includes('flash')&&t<.1&&<AbsoluteFill style={{background:'#fff',opacity:.28*(1-t/.1)}}/>}
  {layers('front')}{mediaLayers('front')}
  {creative.transition!=='none'&&<CreativeCanvas creative={creative} width={width} height={height} bg={plan.background} boundary/>}
  {text&&plan.captionLook.custom&&<StyledCaption caption={caption} look={plan.captionLook} width={width} height={height}/>}
  {text&&!plan.captionLook.custom&&<div style={{position:'absolute',bottom:Math.min(195,height*.2),left:60,right:60,background:plan.captionStyle==='pop'?plan.accent:plan.captionStyle==='minimal'?'transparent':'rgba(0,0,0,.7)',textShadow:plan.captionStyle==='minimal'?'0 2px 8px #000':undefined,padding:18,color:plan.captionStyle==='pop'?'#191919':caption.word>=0?plan.accent:'#fff',fontSize:Math.min(39,height*.06)}}>{text}</div>}
 </AbsoluteFill>
};
const Reel=props=>{const plan=normalizePlan(props);if((plan.audioName&&(plan.audioMix.gate||plan.audioMix.voiceTrack.eq!=='flat'))||(plan.musicName&&plan.audioMix.musicTrack.eq!=='flat')||(plan.audioName&&plan.musicName&&plan.audioMix.duck))throw Error('Use the browser render for EQ, noise gate or automatic ducking, or provide a pre-mixed track.');let from=0;const parts=plan.scenes.map((scene,i)=>{const next=Math.round((plan.scenes.slice(0,i+1).reduce((a,s)=>a+s.seconds,0))*30),durationInFrames=Math.max(1,next-from),start=from;from=next;return <Sequence key={i} from={start} durationInFrames={durationInFrames}><Scene scene={scene} plan={plan} from={start} previous={plan.scenes[i-1]}/></Sequence>});const audioTrack=(name,base,track)=>{if(!name||track.delay>=plan.duration)return null;const start=Math.round(track.delay*30),len=Math.max(1,Math.round(Math.min(track.length||plan.duration,plan.duration-track.delay)*30)),volume=frame=>{const t=(frame+start)/30;return base*gainAt(track.keys,t)*(plan.audioMix.fade?Math.max(0,Math.min(1,t/plan.audioMix.fade,(plan.duration-t)/plan.audioMix.fade)):1)};return <Sequence from={start} durationInFrames={len} layout='none'><Audio src={local(name)} trimBefore={Math.round(track.trim*30)} volume={volume}/></Sequence>};return <AbsoluteFill>{parts}{audioTrack(plan.audioName,plan.audioMix.voice,plan.audioMix.voiceTrack)}{audioTrack(plan.musicName,plan.audioMix.music,plan.audioMix.musicTrack)}</AbsoluteFill>};
registerRoot(()=> <Composition id="UGC-Reel" component={Reel} fps={30} width={1080} height={1920} durationInFrames={30} defaultProps={demo} calculateMetadata={({props})=>{const plan=normalizePlan(props);return {...exportSize(plan.format,1080),durationInFrames:Math.max(1,Math.round(plan.duration*30))}}}/>);
