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
test('emergency owner mode keeps the complete local Studio and portfolio editor available',()=>{
 const start=html.slice(html.indexOf('function startStudio(session,lock)'),html.indexOf("if(!localOnly)void importPrivateQueue()"));
 for(const module of ['Dashboard','Calendario','Producción','CRM','Campañas','Portfolio','Ajustes','AI Video Lab'])
  assert.ok(start.includes("'"+module+"'"),module);
 assert.doesNotMatch(start,/const allowed=new Set/);
 assert.match(start,/mountCreatorSettings\(settingsHost,\{frame,localOnly,/);
 assert.match(start,/if\(!localOnly&&location\.origin==='https:\/\/ugc\.thelaunchera\.com'\)/);
 const editor=readFileSync(new URL('../creator-settings-panel.js',import.meta.url),'utf8');
 assert.match(editor,/localOnly=false/);
 assert.match(editor,/Editor local activo/);
 assert.match(editor,/Publicar cuando Neon vuelva/);
});
