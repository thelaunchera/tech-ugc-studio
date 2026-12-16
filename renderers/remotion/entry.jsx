import React from 'react';
import {AbsoluteFill,Composition,Sequence,Img,OffthreadVideo,Audio,Freeze,useCurrentFrame,useVideoConfig,registerRoot,staticFile,interpolate} from 'remotion';
import {normalizePlan} from '../../ai-video-lab.js';
import {captionAt,frameMotion} from '../../video-lab-effects.js';
const safeName=(v)=>typeof v==='string'&&v.length<=160&&!/[\\/:\u0000-\u001f]/.test(v)&&v!=='.'&&v!=='..'&&v.length?v:'';
const local=(name)=>{const n=safeName(name);if(!n)throw Error('Use a local filename, not a URL or path.');return staticFile(n)};
const demo={title:'Motion Studio',scenes:[{seconds:1,title:'Private creative lab',effects:['kinetic']}]};
const Scene=({scene,plan,from,previous})=>{
 const frame=useCurrentFrame(),{fps}=useVideoConfig(),t=frame/fps,progress=Math.min(1,t/scene.seconds),fx=scene.effects,m=frameMotion(scene,progress,t),style=scene.styleOverride||plan.style;
 const enter=interpolate(frame,[0,Math.max(1,Math.round(.38*fps))],[0,1],{extrapolateRight:'clamp'}),split=fx.includes('split')||style==='split'||style==='journal';
 const visual=(s,extra={})=>{
  if(!s?.mediaName)return null;
  const isVideo=/\.(mp4|mov|webm|m4v)$/i.test(s.mediaName),mediaStyle={width:'100%',height:'100%',objectFit:fx.includes('cutout')&&scene.cutout?'contain':'cover',objectPosition:(m.focus.x*100)+'% '+(m.focus.y*100)+'%',transform:'scale('+m.zoom+')',...extra};
  if(!isVideo)return <Img src={local(s.mediaName)} style={mediaStyle}/>;
  const node=<OffthreadVideo muted src={local(s.mediaName)} trimBefore={Math.round(s.start*fps)} style={mediaStyle}/>;
  return fx.includes('freeze')&&progress>.65?<Freeze frame={Math.round(scene.seconds*.65*fps)}>{node}</Freeze>:node;
 };
 const caption=captionAt(plan,scene,(from+frame)/fps,t),text=caption.word>=0?caption.text.split(/\s+/).slice(Math.max(0,caption.word-2),caption.word+1).join(' '):caption.text;
 return <AbsoluteFill style={{backgroundColor:plan.background,color:plan.foreground,fontFamily:'Arial, sans-serif',overflow:'hidden'}}>
  <AbsoluteFill style={{height:split?'64%':'100%',overflow:'hidden'}}>{visual(scene)}</AbsoluteFill>
  {fx.includes('split')&&previous?.mediaName&&<div style={{position:'absolute',top:'45%',height:'19%',left:'5%',width:'90%',overflow:'hidden',border:'4px solid '+plan.foreground}}>{visual(previous)}</div>}
  {!split&&<AbsoluteFill style={{background:'linear-gradient(transparent 40%, rgba(0,0,0,.85))'}}/>}
  {fx.includes('spotlight')&&<AbsoluteFill style={{background:'radial-gradient(circle at '+m.focus.x*100+'% '+m.focus.y*100+'%, transparent 15%, rgba(0,0,0,.45) 100%)'}}/>}
  <div style={{position:'absolute',left:72,right:72,top:split?'68%':'64%',opacity:enter,transform:'translateY('+((1-enter)*28)+'px)',padding:fx.includes('glass')||style==='glass'?24:0,background:fx.includes('glass')||style==='glass'?'rgba(20,20,20,.7)':'transparent',clipPath:fx.includes('kinetic')?'inset(0 '+((1-enter)*100)+'% 0 0)':'none'}}>
   {scene.title&&<><div style={{width:135,height:6,background:plan.accent,marginBottom:22}}/><div style={{fontSize:76,fontWeight:750,lineHeight:1.1,overflowWrap:'anywhere'}}>{scene.title}</div></>}
  </div>
  {fx.includes('photo')&&<AbsoluteFill style={{inset:32,border:'18px solid '+plan.foreground,pointerEvents:'none'}}/>}
  {fx.includes('flash')&&t<.1&&<AbsoluteFill style={{background:'#fff',opacity:.28*(1-t/.1)}}/>}
  {text&&<div style={{position:'absolute',bottom:195,left:60,right:60,background:'rgba(0,0,0,.7)',padding:18,color:caption.word>=0?plan.accent:'#fff',fontSize:39}}>{text}</div>}
 </AbsoluteFill>
};
const Reel=props=>{const plan=normalizePlan(props);let from=0;const parts=plan.scenes.map((scene,i)=>{const next=Math.round((plan.scenes.slice(0,i+1).reduce((a,s)=>a+s.seconds,0))*30),durationInFrames=Math.max(1,next-from),start=from;from=next;return <Sequence key={i} from={start} durationInFrames={durationInFrames}><Scene scene={scene} plan={plan} from={start} previous={plan.scenes[i-1]}/></Sequence>});return <AbsoluteFill>{parts}{plan.audioName&&<Audio src={local(plan.audioName)}/>}</AbsoluteFill>};
registerRoot(()=> <Composition id="UGC-Reel" component={Reel} fps={30} width={1080} height={1920} durationInFrames={30} defaultProps={demo} calculateMetadata={({props})=>({durationInFrames:Math.max(1,Math.round(normalizePlan(props).duration*30))})}/>);
