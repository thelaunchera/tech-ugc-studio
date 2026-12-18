import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=readFileSync(new URL('../backup-center.js',import.meta.url),'utf8');
test('portfolio recovery export is mounted only in emergency owner mode',()=>{
 const line=html.split('\n').find(l=>l.includes('portfolioDeviceRecovery(recoveryHost)'));
 assert.ok(line?.startsWith('if(localOnly){'));
 assert.equal(html.match(/portfolioDeviceRecovery\(recoveryHost\)/g)?.length,1);
});
test('portfolio recovery reads local candidates and never publishes or restores',()=>{
 const body=source.split('export function portfolioDeviceRecovery(root)')[1];
 assert.ok(body);
 for(const key of ['ugc-creator-settings-draft-v1','ugc-portfolio-draft-v1','ugc-portfolio-release-candidate-v1']) assert.ok(body.includes(key));
 assert.ok(body.includes('await files()'));
 assert.ok(body.includes('URL.createObjectURL'));
 assert.doesNotMatch(body,/fetch\(|\.setItem\(|restore\(|readwrite|ugc-studio-v1/);
});
