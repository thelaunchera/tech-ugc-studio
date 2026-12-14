import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('creator/index.html','utf8');
const css=readFileSync('creator/style.css','utf8');
const js=readFileSync('creator/app.js','utf8');
const media=JSON.parse(readFileSync('creator/media.json','utf8'));
test('independent portfolio includes original SOVA, gallery, lab and contact',()=>{
 for(const id of ['work','films','photos','lab','about','kit','contact','viewer','videoGrid','photoGrid','aiGrid'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(html,/https:\/\/thelaunchera\.com\/demos\/sova\//);
 assert.match(html,/not a sponsored collaboration/);
 assert.match(html,/Nothing is submitted automatically/);
 assert.match(html,/dailincreatesugc1@gmail\.com/);
 assert.doesNotMatch(html,/ownerbar|studio-session|indexedDB|localStorage|private.*token/i);
});
test('public media starts empty, with explicit approval and local asset checks',()=>{
 assert.deepEqual(media.items,[]);
 assert.equal(media.hero,null);
 assert.match(js,/r\.visible!==true/);
 assert.match(js,/u\.origin!==base\.origin/);
 assert.match(js,/base\.pathname\+'media\/'/);
 assert.doesNotMatch(js,/innerHTML|eval\(/);
});
test('motion and mobile accessibility',()=>{
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/@media\(max-width:800px\)/);
 assert.match(css,/:focus-visible/);
 assert.match(html,/aria-pressed="false"/);
 assert.match(js,/playsInline=true/);
});
