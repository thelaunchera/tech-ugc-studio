import test from 'node:test';
import assert from 'node:assert/strict';
import {applyConfidence, KIT_VERSION} from '../video-lab-smart-cutout.js';
test('probability masks preserve original pixels and alpha with smooth edges',()=>{
 const input=new Uint8ClampedArray([200,50,20,255,200,50,20,128,200,50,20,255]);
 const mask=new Float32Array([0,.5,1]);
 const out=applyConfidence(input,3,1,mask,3,1,.5,.2);
 assert.deepEqual([...out.rgba],[200,50,20,0,200,50,20,64,200,50,20,255]);
 assert.equal(input[3],255);assert.ok(out.coverage>.4&&out.coverage<.45);
});
test('scaled probabilities retain orientation and reject invalid dimensions',()=>{
 const src=new Uint8ClampedArray(4*4*4).fill(255),mask=new Float32Array([0,1,0,1]);
 const out=applyConfidence(src,4,4,mask,2,2);
 assert.equal(out.rgba[3],0);assert.equal(out.rgba[15],255);
 assert.throws(()=>applyConfidence(src,9999,9999,mask,2,2));
 assert.throws(()=>applyConfidence(src,4,4,new Float32Array([NaN,1,1,1]),2,2));
 assert.match(KIT_VERSION,/^mp-/);
});
