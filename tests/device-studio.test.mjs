import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const app=read('device-studio.js');
test('every original Studio module is listed in the local directory',()=>{
 const modules=s=>s.match(/const modules=\[(.*?)\];/)[1].split(',');
 const original=modules(read('index.html'));
 assert.deepEqual(modules(app),original);
 const directory=read('control-center/control-center.js').split('const directory =')[1].split('const box=')[0];
 for(const name of original)assert.ok(directory.includes(name),name);
});
test('local edition excludes account startup and background sync',()=>{
 assert.doesNotMatch(app,/createStudioSession|mountStudioEntry|session\.saveWorkspace|importPrivateQueue/);
 assert.ok(read('device-studio.html').includes('device-storage.js'));
 assert.match(read('device-storage.js'),/credentials:'omit'/);
});
