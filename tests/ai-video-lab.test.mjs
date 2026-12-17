import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizePlan,makePlan,frameAt,styleFor,chooseMime,extensionFor,STYLES} from '../ai-video-lab.js';
import {builtInSkills} from '../video-skills.js';
const plan=()=>normalizePlan({title:'Hair ritual',skillId:'reels-glass-edit',style:'glass',scenes:[{title:'First',seconds:2},{title:'Second',seconds:3,caption:'Real description',motion:'pan'}]});
test('all existing video skills generate bounded scene plans with their own shot directions',()=>{
 for(const skill of builtInSkills){const p=makePlan(skill,'Product campaign');assert.equal(p.skillId,skill.id);assert.equal(p.scenes[0].title,'Product campaign');assert.equal(p.scenes.length,skill.shots.length);assert.equal(p.scenes[0].direction,skill.shots[0]);assert.ok(p.duration<=60);assert.ok(STYLES.includes(p.style))}
 assert.equal(styleFor('reels-glass-edit'),'glass');assert.equal(styleFor('reels-split-card'),'split');assert.equal(styleFor('reels-motion-studio'),'motion');
});
test('timeline picks correct scene at boundaries',()=>{const p=plan();assert.equal(p.duration,5);assert.equal(frameAt(p,0).index,0);assert.equal(frameAt(p,2).index,1);assert.equal(frameAt(p,2.5).local,.5);assert.equal(frameAt(p,99).index,1);assert.equal(frameAt(p,-2).index,0)});
test('JSON validation bounds scenes and duration, ignores external code or arbitrary fields',()=>{
 assert.throws(()=>normalizePlan({scenes:[]}));assert.throws(()=>normalizePlan({scenes:[{seconds:0}]}));assert.throws(()=>normalizePlan({scenes:Array.from({length:5},()=>({seconds:15}))}));assert.throws(()=>normalizePlan({scenes:Array.from({length:25},()=>({seconds:1}))}));
 const p=normalizePlan({style:'untrusted',background:'bad',remote:'https://example.test',scenes:[{seconds:1,title:' x ',direction:'shot',src:'https://example.test',motion:'unknown'}]});
 assert.equal(p.background,'#171717');assert.equal(p.style,'editorial');assert.equal(p.scenes[0].title,'x');assert.equal(p.scenes[0].motion,'zoom');assert.ok(!('remote'in p));assert.ok(!('src'in p.scenes[0]));
});
test('MP4 preferred when supported, WebM fallback is labeled accurately',()=>{assert.equal(extensionFor(chooseMime({isTypeSupported:t=>t==='video/mp4'})),'mp4');assert.equal(extensionFor(chooseMime({isTypeSupported:t=>t==='video/webm'})),'webm');assert.equal(chooseMime({isTypeSupported:()=>false}),'');assert.equal(extensionFor('application/octet-stream'),'')});
test('lab mounts only in authenticated Studio, not public portfolio',()=>{const html=readFileSync('index.html','utf8');assert.match(html,/if\(active==='AI Video Lab'\)\{optionalMount\(view,\(\)=>import\('\.\/ai-video-lab\.js\?v=16'\)/);assert.match(html,/onDispose:fn=>mediaDisposers\.add\(fn\)/);assert.doesNotMatch(readFileSync('creator/index.html','utf8'),/ai-video-lab\.js/);assert.ok(html.indexOf("if(active==='AI Video Lab')")>html.indexOf('function startStudio(session,lock)'))});

test('V1 plans migrate without requiring effects or changing duration',()=>{const p=plan();assert.equal(p.version,2);assert.equal(p.duration,5);assert.deepEqual(p.scenes[0].effects,[]);assert.equal(p.scenes[0].focusX,.5);assert.equal(p.soundFX,false)});
test('normalizes V2 properties, supports short photo cuts and drops unknown effects',()=>{const p=normalizePlan({mode:'energy',skillIds:['one','two','one'],bpm:125,soundFX:true,scenes:[{seconds:.5,effects:['photo','photo','punch','untrusted'],focusX:7,endX:-1,start:5,role:'product'}]});assert.equal(p.duration,.5);assert.deepEqual(p.skillIds,['one','two']);assert.deepEqual(p.scenes[0].effects,['photo','punch']);assert.equal(p.scenes[0].focusX,1);assert.equal(p.scenes[0].endX,0);assert.equal(p.scenes[0].start,5)});

test('Thumbnail Studio remains private and accepts rendered video handoff',()=>{const html=readFileSync('index.html','utf8');const lab=readFileSync('ai-video-lab.js','utf8');assert.match(html,/if\(active==='Thumbnail Studio'\)/);assert.ok(html.indexOf("if(active==='Thumbnail Studio')")>html.indexOf('function startStudio(session,lock)'));assert.match(html,/initialFile:pending\?\.file/);assert.match(lab,/onCreateCover\(shareFile,snapshot.title,\{captionStyle:snapshot.captionStyle/);assert.doesNotMatch(readFileSync('creator/index.html','utf8'),/thumbnail-studio\.js/)});

test('original cover handoff preserves selected source and position without rendered captions',()=>{const lab=readFileSync('ai-video-lab.js','utf8');assert.match(lab,/Create Cover · archivo original/);assert.match(lab,/originalTime:\(f.scene.start\|\|0\)\+f.local/)});

test('video recovery checkpoints keep private edits and media in IndexedDB',()=>{const s=readFileSync('ai-video-lab.js','utf8');assert.match(s,/__ugc_video_lab_recovery_v1__/);assert.match(s,/await localFiles\(recoveryId,job.snapshot\)/);assert.match(s,/script:voiceScript.value/);assert.match(s,/srt:srt.value/);assert.match(s,/await localFiles\(id,\{\.\.\.captureRecovery\(\),plan:snapshot\}\)/);assert.match(s,/saved.baseUpdatedAt/);assert.match(s,/document.removeEventListener\('visibilitychange',checkpoint\)/)});
