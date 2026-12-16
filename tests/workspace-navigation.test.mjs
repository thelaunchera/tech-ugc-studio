import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceLayouts,mountWorkspaceTabs,recordMatches} from '../workspace-navigation.js';
class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={}}append(...nodes){this.children.push(...nodes)}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}focus(){this.focused=true}}
globalThis.document={createElement:t=>new Node(t)};
test('sixteen workspaces retain a records view and unique tabs',()=>{assert.equal(Object.keys(workspaceLayouts).length,16);for(const layout of Object.values(workspaceLayouts)){assert.ok(layout.some(([id])=>id==='records'));assert.equal(new Set(layout.map(([id])=>id)).size,layout.length)}});
test('switching preserves existing nodes and rejects user changes during save',()=>{const root=new Node('main');let allowed=true;const tabs=mountWorkspaceTabs(root,'Producción',{initial:'board',canLeave:()=>allowed});const existing=new Node('article');tabs.panels.board.append(existing);assert.equal(tabs.active(),'board');allowed=false;assert.equal(tabs.show('records',true),false);assert.equal(tabs.active(),'board');allowed=true;assert.equal(tabs.show('records',true),true);assert.equal(tabs.panels.board.hidden,true);assert.equal(tabs.panels.records.hidden,false);assert.equal(tabs.panels.board.children[0],existing)});
test('accent-insensitive record search and exact category filters',()=>{const row={Título:'Grabación',Categoría:'Tech'};assert.equal(recordMatches(row,'grabacion','Categoría','Tech'),true);assert.equal(recordMatches(row,'grabacion','Categoría','Beauty'),false);assert.equal(recordMatches(row,'missing','Categoría',''),false)});
test('invalid remembered tab falls back and single view has accessible label',()=>{const root=new Node('main');const tabs=mountWorkspaceTabs(root,'Ideas',{initial:'missing'});assert.equal(tabs.active(),'records');assert.equal(tabs.panels.records.attrs['aria-label'],'Ideas');assert.equal(root.children.length,1)});

import {animationEpisodes} from '../animation-series.js';
test('AI series tab and independent episode sorting',()=>{
 assert.equal(workspaceLayouts['Producción'][0][0],'series');
 const records=[{AnimationSeries:'Series',AnimationEpisode:3,AnimationScenes:[]},{Título:'Normal video'},{AnimationSeries:'Series',AnimationEpisode:1,AnimationScenes:[{}]}];
 assert.deepEqual(animationEpisodes(records).map(x=>x.AnimationEpisode),[1,3]);
});

import {validAnimationMedia} from '../animation-series.js';
test('AI scene upload receipts must be private UUID media with supported MIME and bounded size',()=>{
 const image={mediaId:'12345678-1234-4234-8234-123456789012',mimeType:'image/png',sizeBytes:512000};
 assert.equal(validAnimationMedia(image,'image'),true);
 assert.equal(validAnimationMedia(image,'video'),false);
 for(const patch of [{mediaId:'https://evil.test/file'},{sizeBytes:0},{sizeBytes:16777217},{mimeType:'image/svg+xml'}])assert.equal(validAnimationMedia({...image,...patch},'image'),false);
 assert.equal(validAnimationMedia({...image,mimeType:'video/mp4'},'video'),true);
});

import {parseAnimationImageBundle} from '../animation-series.js';
test('AI photo bundle maps by scene ID and rejects duplicate or wrong chapter',()=>{
 const row={AnimationSeries:'Series',AnimationEpisode:1,AnimationScenes:[{id:'ep01-s01',imageAsset:{mediaId:'existing'}},{id:'ep01-s02'}]};
 const bytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.from([0,0,0,13]),Buffer.from('IHDR'),Buffer.alloc(8)]);
 const entry={sceneId:'ep01-s02',filename:'ep01-s02-planner.png',mimeType:'image/png',base64:bytes.toString('base64')};
 const bundle={schema:'ugc-animation-image-bundle-v1',series:'Series',episode:1,images:[entry]};
 assert.equal(parseAnimationImageBundle(bundle,row)[0].scene,row.AnimationScenes[1]);
 assert.equal(parseAnimationImageBundle(bundle,row)[0].bytes.length,bytes.length);
 assert.throws(()=>parseAnimationImageBundle({...bundle,episode:2},row));
 assert.throws(()=>parseAnimationImageBundle({...bundle,images:[entry,entry]},row));
 assert.throws(()=>parseAnimationImageBundle({...bundle,images:[{...entry,filename:'ep01-s01-wrong.png'}]},row));
 assert.throws(()=>parseAnimationImageBundle({...bundle,images:[{...entry,base64:'invalid'}]},row));
 assert.equal(row.AnimationScenes[0].imageAsset.mediaId,'existing');
});
