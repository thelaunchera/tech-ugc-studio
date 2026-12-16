import test from 'node:test';
import assert from 'node:assert/strict';
import {speechRegions,alignScript,splitScript,toSRT,alignCuts} from '../video-lab-voiceover.js';
import {parseSRT} from '../video-lab-effects.js';
const rate=8000;
const synth=(regions,duration=8)=>{const data=new Float32Array(rate*duration);for(const [start,end] of regions)for(let i=start*rate;i<end*rate;i++)data[i]=.2*Math.sin(i*2*Math.PI*180/rate);return{sampleRate:rate,length:data.length,numberOfChannels:1,getChannelData:()=>data}};
test('acoustic regions preserve genuine pauses and reject silence',()=>{const regions=speechRegions(synth([[1,3],[4,7]]));assert.deepEqual(regions,[{start:1,end:3},{start:4,end:7}]);assert.deepEqual(speechRegions(synth([])),[]);assert.deepEqual(speechRegions(synth([[1,3],[4,7]]),4),[{start:1,end:3}])});
test('script words remain unchanged; timings stay within real voice extent',()=>{const text='Hoy comienzo algo nuevo. Esta es mi primera oportunidad. Una nueva era.';const cues=alignScript(text,[{start:1,end:3},{start:4,end:7}],8);assert.equal(cues.map(c=>c.text).join(' '),text);assert.equal(cues[0].start,1);assert.equal(cues.at(-1).end,7);assert.deepEqual(parseSRT(toSRT(cues)),cues);assert.throws(()=>alignScript(text,[],8));assert.ok(splitScript('I am starting my UGC journey today.').length>0)});
test('scene boundaries snap to pauses without changing total duration or retaining obsolete trajectory',()=>{const scenes=[{seconds:2,track:[{t:.5,x:.4,y:.4}]},{seconds:2},{seconds:2}];const result=alignCuts(scenes,[{start:0,end:1.8},{start:2.6,end:3.7},{start:4.3,end:6}]);assert.equal(result[0].seconds,2.2);assert.deepEqual(result[0].track,[]);assert.ok(Math.abs(result.reduce((s,c)=>s+c.seconds,0)-6)<.00001);assert.equal(scenes[0].seconds,2)});
