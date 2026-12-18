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
 assert.match(html,/Your details are used to respond to your inquiry/);assert.match(html,/id="briefStatus"/);assert.match(js,/\/v1\/public-portfolio\/inquiry/);assert.doesNotMatch(js,/location\.href\s*=\s*['"]mailto:/);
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

test('Studio opens the approved primary portfolio without replacing private drafts',()=>{
 const editor=readFileSync('portfolio-editor.js','utf8');
 assert.match(editor,/https:\/\/ugc\.thelaunchera\.com\/creator\//);
 assert.match(editor,/primary\.dataset\.primaryPortfolio='creator'/);
 assert.match(editor,/intro\.append\(primary\)/);
 assert.match(editor,/ugc-portfolio-draft-v1/);
 assert.match(editor,/ugc-portfolio-media/);
 assert.match(editor,/Biblioteca y editor privado/);
 assert.match(editor,/Ningún cambio se publica automáticamente/);
});

test('owner can upload privately and explicitly publish to the main portfolio',()=>{
 const editor=readFileSync('portfolio-editor.js','utf8');
 const panel=readFileSync('creator-publication.js','utf8');
 const migration=readFileSync('db/002_public_portfolio.sql','utf8');
 assert.match(editor,/creatorPublicationPanel\(intro,\{mediaClient\}\)/);
 assert.match(panel,/Aprobar y publicar/);
 assert.match(panel,/approved:true/);
 assert.match(panel,/client\.upload/);
 assert.match(panel,/client\.list/);
 assert.match(panel,/Retirar del portafolio/);
 assert.match(js,/return read\('\/v1\/public-portfolio',\{credentials:'omit',cache:'no-store'\}\)/);
 assert.match(migration,/ENABLE ROW LEVEL SECURITY/);
 assert.match(migration,/REVOKE ALL ON ugc\.portfolio_publications FROM PUBLIC,ugc_worker/);
});

test('Studio displays only the actual creator portfolio and refreshes after publication',()=>{
 const studio=readFileSync('index.html','utf8');
 const editor=readFileSync('portfolio-editor.js','utf8');
 const panel=readFileSync('creator-publication.js','utf8');
 assert.match(studio,/mountPreviewSync\(frame,/);
 assert.ok(studio.indexOf('view.append(mainPortfolio)')<studio.indexOf('view.append(publication)'));
 assert.match(studio,/creatorPublicationPanel\(publication,\{mediaClient,vaultClips:data\.Clips\|\|\[\],collections:data\.CreativeCollections\|\|\[\],onMediaLinked:/);
 assert.match(studio,/onPublished:\(\)=>\{previewSync\.refresh\(\);settingsHost/);
 assert.doesNotMatch(studio,/portfolioEditor\(/);assert.doesNotMatch(studio,/import \{portfolioEditor\}/);assert.match(studio,/canvas\.append\(frame\)/);assert.match(studio,/viewport\.append\(canvas\)/);
 assert.match(editor,/if\(!legacyOnly&&currentTab==='inicio'\)creatorPublicationPanel/);
 assert.equal((panel.match(/onPublished\(\);/g)||[]).length,5);
});

test('portrait slots are separate from gallery and editable independently',()=>{
 const panel=readFileSync('creator-publication.js','utf8');
 const migration=readFileSync('db/003_portfolio_portraits.sql','utf8');
 assert.match(panel,/Identidad visual/);
 assert.match(panel,/post\('portrait',\{slot,mediaId:pending.mediaId,approved:true\}\)/);
 assert.match(panel,/client\.download\(item\)/);
 const portraits=readFileSync('creator/portraits.js','utf8');assert.match(portraits,/for\(const slot of \['hero','about'\]\)/);
 assert.match(portraits,/applyPortrait\(slot,approved\?\.src\)/);
 assert.match(migration,/PRIMARY KEY\(owner_id,slot\)/);
 assert.match(migration,/FOREIGN KEY\(owner_id,media_id\)/);
 assert.match(migration,/REVOKE ALL ON ugc\.portfolio_portraits FROM PUBLIC,ugc_worker/);
});

test('creator libraries precede compact concepts and studio controls precede preview',()=>{
 assert.ok(html.indexOf('id="films"')<html.indexOf('id="work"'));
 assert.ok(html.indexOf('id="photos"')<html.indexOf('id="work"'));
 assert.ok(html.indexOf('id="lab"')<html.indexOf('id="work"'));
 assert.match(html,/class="concept-card"/);
 assert.doesNotMatch(html,/class="project reveal"/);
 assert.match(css,/\.video-grid\s*\{/);
 assert.match(readFileSync('index.html','utf8'),/view\.append\(publication\)/);
});

test('editorial services and creator identity sections exist without invented testimonials',()=>{for(const id of ['content-style','formats','services','process','why'])assert.ok(html.includes('id="'+id+'"'));assert.match(html,/Request a quote/);assert.match(html,/class="hero-title-main">Dailin<\/span> <i class="hero-title-accent">Creates\./);});

test('native media UI uploads directly without Drive controls and no arched portrait frames',()=>{const panel=readFileSync('creator-publication.js','utf8'),studio=readFileSync('index.html','utf8'),client=readFileSync('drive-media-client.js','utf8');assert.doesNotMatch(panel,/Sincronizar Google Drive|Diagnosticar Google Drive/);assert.doesNotMatch(studio,/Comprobar Drive|Respaldo opcional en Google Drive/);assert.match(client,/\/v1\/media\/native/);assert.doesNotMatch(client,/XMLHttpRequest|googleapis\.com/);assert.doesNotMatch(css,/border-radius:48% 48%|border-radius:45% 45%/);});

test('editorial cover keeps the landscape portrait and overlays its headline on mobile',()=>{assert.match(css,/aspect-ratio:16\/9;object-fit:contain/);assert.match(css,/\.hero\.has-creator-portrait \.hero-copy\{grid-area:1\/1/);assert.match(html,/class="hero-minimal-actions"/);assert.match(css,/\.hero-mobile-summary\[hidden\]\{display:none!important\}/);assert.doesNotMatch(html,/↗/);assert.match(js,/media-category/);assert.match(css,/#photoGrid,#aiGrid,#videoGrid,\.campaign-media-grid,\.seasonal-collection-grid\{display:grid;grid-template-columns:repeat\(4,minmax\(0,220px\)\)/);});

test('polished mobile cover has a quiet masthead, static specialty strip and uncluttered portrait',()=>{assert.match(html,/UGC &amp; creative direction/);assert.match(css,/\.hero\.has-creator-portrait \.folio\{display:none\}/);assert.match(css,/\.ticker \.track\{[^}]*animation:none/);assert.match(css,/#films\{background:var\(--paper\);color:var\(--ink\)\}/);});

test('initial cover geometry matches loaded state and About portrait is restrained',()=>{assert.match(html,/class="wrap hero has-creator-portrait cover-pending"/);assert.match(html,/width="1024" height="1536"/);assert.doesNotMatch(js,/classList\.remove\('has-creator-portrait'\)/);assert.match(js,/Promise\.allSettled\(\[read\('\.\/media\.json'/);assert.match(css,/#about \.about-art,#about \.about-art\.has-creator-portrait\{width:min\(52%,220px\)/);assert.match(css,/aspect-ratio:16\/9;min-height:0;max-height:780px/);});

test('soft editorial finishes use rounded rectangular portraits and compact honest empty states',()=>{assert.match(css,/border-radius:28px!important/);assert.match(css,/border-radius:24px!important/);assert.match(css,/width:min\(48%,190px\);justify-self:center/);assert.match(css,/#films \.library-empty\[hidden\],#photos \.library-empty\[hidden\],#lab \.library-empty\[hidden\]\{display:none!important\}/);assert.match(css,/#why \.format-cloud\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);assert.match(html,/Original photography in production/);});

test('vault picker keeps local selection private and reuses confirmed staged media',()=>{const panel=readFileSync('creator-publication.js','utf8');assert.match(panel,/await readLocalMedia\(c\.LocalMediaId\)/);assert.match(panel,/staged\.get\(c\.LocalMediaId\)/);assert.match(panel,/staged\.set\(localChoice\.value,result\)/);assert.match(panel,/blob\.size>16777216/);assert.match(panel,/publish\.disabled=busy\|\|!check\.checked/);assert.match(panel,/URL\.revokeObjectURL/);});

test('media library search and labels distinguish verified local, remote and public state',()=>{const panel=readFileSync('creator-publication.js','utf8');assert.match(panel,/Buscar archivos multimedia/);assert.match(panel,/Filtrar tipo de archivo/);assert.match(panel,/localStates\.set\(c\.LocalMediaId,\{label:'No disponible'\}\)/);assert.match(panel,/localStates\.set\(c\.LocalMediaId,\{label:'En este dispositivo',mime:blob\.type\}\)/);assert.match(panel,/item\.visible===true&&publicId/);assert.match(panel,/publicationKnown=false;publishedIds\.clear\(\);drawOptions\(\)/);assert.match(panel,/choice\.value='';receipt=null;check\.checked=false/);});

test('visual media gallery is bounded and private with explicit video preview',()=>{const panel=readFileSync('creator-publication.js','utf8');assert.match(panel,/Galería multimedia privada/);assert.match(panel,/rows\.slice\(0,galleryLimit\)/);assert.match(panel,/galleryLimit=12/);assert.match(panel,/IntersectionObserver/);assert.match(panel,/showRemotePreview\(row\.item\)/);assert.match(panel,/releaseGallery\(\)/);assert.match(panel,/if\(busy\)return/);assert.match(panel,/aria-pressed/);});

test('collections preserve private references and filter portfolio without publishing',async()=>{const {collectionMembers,collectionMatches}=await import('../creative-collections.js');const c={name:'Beauty',brand:'SOVA',clips:['c1'],prompts:['p1']};assert.equal(collectionMatches(c,'sova'),true);assert.equal(collectionMatches(c,'other'),false);assert.deepEqual(collectionMembers(c,[{ClipId:'c1'},{ClipId:'c2'}],[{CollectionPromptId:'p1'}]),{clips:[{ClipId:'c1'}],prompts:[{CollectionPromptId:'p1'}]});const panel=readFileSync('creator-publication.js','utf8');assert.match(panel,/Filtrar por colección/);const studio=readFileSync('index.html','utf8');assert.match(studio,/mountCollections\(view/);assert.match(studio,/Desvincula este archivo de sus colecciones/);});

test('campaign workspace links original campaign and production records without duplicating them',async()=>{const {campaignContext}=await import('../creative-campaign-workspace.js');const c={campaign:'Launch',brand:'SOVA',project:'Film',clips:['1'],prompts:['2']};const records={Clips:[{ClipId:'1'}],Prompts:[{CollectionPromptId:'2'}],Campañas:[{Título:'Launch',Marca:'SOVA'},{Título:'Launch',Marca:'Other'}],Producción:[{Título:'Film'}],Entregas:[{Campaña:'Launch',Marca:'SOVA'}]};const result=campaignContext(c,records);assert.equal(result.campaign.length,1);assert.equal(result.production.length,1);assert.equal(result.deliveries.length,1);assert.equal(result.clips.length,1);assert.equal(result.prompts.length,1);assert.match(readFileSync('index.html','utf8'),/NativeMediaId:mediaId/);assert.match(readFileSync('creative-collections.js','utf8'),/\.\.\.current\.find/);});

test('campaign dashboard counts approved and delivered records without cancelled items',async()=>{const {campaignSummary}=await import('../campaign-dashboard.js');const c={id:'1',campaign:'Launch',brand:'A',project:'Film',clips:['c'],prompts:[]};const x=campaignSummary(c,{Clips:[{ClipId:'c',NativeMediaId:'m'}],Producción:[{Título:'Film',Estado:'Listo'}],Entregas:[{Campaña:'Launch',Marca:'A',Estado:'Aprobado'},{Campaña:'Launch',Marca:'A',Estado:'Pendiente','Fecha de entrega':'2026-12-13'},{Campaña:'Launch',Marca:'A',Estado:'Cancelado'}]},'2026-12-14');assert.equal(x.percent,50);assert.equal(x.overdue,true);assert.equal(x.serverLinked,1);assert.equal(x.ready,1);assert.equal(campaignSummary({}, {}, '2026-12-14').percent,null)});

test('campaign navigation protects dirty brief and restores session position',()=>{const campaign=readFileSync('creative-campaign-workspace.js','utf8');const studio=readFileSync('index.html','utf8');assert.match(campaign,/i\.oninput=\(\)=>onDirty\(true\)/);assert.match(campaign,/tab===active\|\|!canLeave\(\)/);assert.match(campaign,/onDirty\(false\)/);assert.match(studio,/ugc-focused-collection/);assert.match(studio,/campaignTab/);assert.match(studio,/onDirty:value=>\{unsavedRecord=value\}/)});

test('workspace guards stale tab writes and sync acknowledgements',()=>{const s=readFileSync('index.html','utf8');assert.match(s,/stored!==lastLocalSnapshot/);assert.match(s,/lastLocalSnapshot=snapshot/);assert.match(s,/addEventListener\('storage'/);assert.match(s,/externalChange\|\|localStorage\.getItem\(version\)/);assert.match(s,/lastLocalSnapshot=JSON.stringify\(records\)/)});

test('original portfolio settings reject arbitrary markup keys and unsafe styles',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');assert.deepEqual(validateCreatorSettings({}),{});assert.deepEqual(validateCreatorSettings({paper:'#FAF8F3',heroX:42,hiddenSections:['films','films'],showRates:false}),{paper:'#FAF8F3',heroX:42,hiddenSections:['films'],showRates:false});for(const x of [{css:'body{}'},{paper:'url(x)'},{heroX:101},{headingFont:'url(x)'},{hiddenSections:['contact']},{showStats:'yes'}])assert.throws(()=>validateCreatorSettings(x));const studio=readFileSync('index.html','utf8');assert.match(studio,/mountCreatorSettings\(settingsHost,\{frame/);assert.match(studio,/import\('\.\/creator-settings-panel\.js\?v=portfolio\d+'\)/);assert.doesNotMatch(studio,/portfolioEditor\(/);const worker=readFileSync('backend/worker/src/index.js','utf8');assert.match(worker,/delete settings\.kitRates/);assert.match(worker,/delete settings\.kitStats/);assert.match(worker,/input\?\.approved!==true/);});

test('bilingual original portfolio has independent Spanish settings and protects private fields',async()=>{const {validateCreatorSettings,spanishTextFields}=await import('../creator-settings-schema.js');assert.equal(spanishTextFields.heroLine1Es,'Historias reales.');assert.deepEqual(validateCreatorSettings({heroLine1:'Real stories.',heroLine1Es:'Historias reales.'}),{heroLine1:'Real stories.',heroLine1Es:'Historias reales.'});assert.throws(()=>validateCreatorSettings({heroLine1Es:42}));assert.match(html,/data-language="en"/);assert.match(html,/data-language="es"/);const lang=readFileSync('creator/language.js','utf8');assert.match(lang,/creator-language/);const worker=readFileSync('backend/worker/src/index.js','utf8');assert.match(worker,/delete settings\.kitRatesEs/);assert.match(worker,/delete settings\.kitStatsEs/);assert.match(js,/dataset\.category===active/);});

test('phone frames, footer email and validated optional social links',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');assert.match(js,/phone-frame/);assert.match(js,/video-expand/);assert.match(html,/id="socialLinks"/);assert.match(html,/class="contact-email"/);assert.equal(validateCreatorSettings({instagramUrl:'https://www.instagram.com/example/'}).instagramUrl,'https://www.instagram.com/example/');assert.throws(()=>validateCreatorSettings({tiktokUrl:'https://evil.example/@fake'}));assert.match(readFileSync('creator-publication.js','utf8'),/Subir video · /);});

test('video replacement is explicit and preserves private original',()=>{const panel=readFileSync('creator-publication.js','utf8');const migration=readFileSync('db/007_portfolio_video_replacement.sql','utf8');assert.match(panel,/Confirmar y sustituir video/);assert.match(panel,/post\('replace-video'/);assert.match(migration,/UPDATE ugc\.portfolio_publications/);assert.doesNotMatch(migration,/DELETE FROM/);assert.match(migration,/p\.owner_id=o\.id/);});

test('expanded categories and presentation use approved public media',()=>{assert.match(html,/id="meetVideo"/);assert.match(js,/campaignCategories/);assert.match(js,/r.category==='Meet Dailin'/);const migration=readFileSync('db/008_portfolio_categories.sql','utf8');assert.match(migration,/Food & Beverage/);assert.match(migration,/Meet Dailin/);assert.match(readFileSync('creator-publication.js','utf8'),/Fashion & Accessories/);});

test('gallery presentation choices and introduction visibility are validated',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');assert.deepEqual(validateCreatorSettings({videoFrame:'plain',galleryLayout:'carousel',videoFit:'cover',hiddenSections:['meet']}),{videoFrame:'plain',galleryLayout:'carousel',videoFit:'cover',hiddenSections:['meet']});assert.throws(()=>validateCreatorSettings({videoFrame:'arbitrary'}));assert.match(html,/id="creativeEditTitle"/);assert.match(css,/data-gallery-layout=carousel/);});

test('per-media public presentation rejects private fields and unsafe identifiers',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');const id='11111111-1111-4111-8111-111111111111';const valid={mediaPresentation:{[id]:{campaign:'Summer',frame:'phone',fit:'cover',order:1,hidden:false}}};assert.deepEqual(validateCreatorSettings(valid),valid);assert.throws(()=>validateCreatorSettings({mediaPresentation:{bad:{campaign:'x'}}}));assert.throws(()=>validateCreatorSettings({mediaPresentation:{[id]:{privateUrl:'x'}}}));assert.match(html,/<script src="app\.js\?v=\d{8}-portfolio\d+" type="module">/);assert.match(js,/campaign-cover/);});

test('category aliases preserve server category IDs and reject unknown category names',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');assert.deepEqual(validateCreatorSettings({categoryLabels:{'Tech & Apps':{en:'Technology',es:'Tecnología'}}}),{categoryLabels:{'Tech & Apps':{en:'Technology',es:'Tecnología'}}});assert.throws(()=>validateCreatorSettings({categoryLabels:{unknown:{en:'x'}}}));assert.match(readFileSync('creator-settings-panel.js','utf8'),/sessionStorage\.setItem\(draftKey/);});

test('custom category and poster settings are bounded and typed',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');const id='11111111-1111-4111-8111-111111111111';assert.deepEqual(validateCreatorSettings({customCategories:[{id,en:'Travel',es:'Viajes'}],mediaPresentation:{[id]:{posterId:id,posterX:50,customCategory:id}}}).customCategories,[{id,en:'Travel',es:'Viajes'}]);assert.throws(()=>validateCreatorSettings({mediaPresentation:{[id]:{posterId:'https://private.example'}}}));assert.match(readFileSync('db/009_portfolio_posters.sql','utf8'),/EXISTS\(SELECT 1 FROM ugc.check_portfolio_poster/);});

test('saved cover preview resolves full private metadata before downloading',()=>{const panel=readFileSync('creator-settings-panel.js','utf8');assert.match(panel,/client\.download\(photo\)/);assert.match(panel,/pageOffset=page\.nextOffset/);assert.doesNotMatch(panel,/client\.download\(images\.get\(id\)\|\|\{mediaId:id\}/)});

test('approved portraits load independently of the optional gallery and settings modules',()=>{const portraits=readFileSync('creator/portraits.js','utf8');assert.match(html,/<script src="portraits\.js\?v=\d+" defer>/);assert.match(portraits,/r\.visible===true&&r\.kind===slot/);assert.match(portraits,/url\.origin!==location\.origin/);assert.match(portraits,/img\.onerror/);assert.doesNotMatch(portraits,/^import /m);});

test('device preview keeps actual iframe dimensions and supports touch scrolling, rotation and expanded view',()=>{const studio=readFileSync('index.html','utf8');assert.match(studio,/\['Laptop',1280,800\]/);assert.match(studio,/\['Tablet',820,1180\]/);assert.match(studio,/max-width:none!important/);assert.match(studio,/zoom==='fit'\?Math\.min/);assert.match(studio,/creator-preview-expanded/);assert.match(studio,/allow-forms/);assert.match(studio,/pointer-events:auto/);assert.match(studio,/viewport\.scrollLeft=0/);});

test('language selector loads independently and initializes exactly once',()=>{const lang=readFileSync('creator/language.js','utf8');const settings=readFileSync('creator/settings.js','utf8');assert.match(html,/<script src="language\.js\?v=\d+" type="module">/);assert.match(lang,/if\(initialized\)return/);assert.match(lang,/localStorage\.setItem\('creator-language',language\)/);assert.match(settings,/creator-language-change/);assert.match(js,/language\.js\?v=\d+/);});

test('editorial entrance reuses approved social settings and original portrait',()=>{assert.match(html,/data-social="instagramUrl"/);assert.match(html,/data-social="tiktokUrl"/);assert.match(html,/<a class="logo" href="#home" aria-label="Dailin Creates UGC"><img src="\.\.\/assets\/brand\/dailin-primary-v1\.png"/);assert.match(css,/#meet\.meet-section\{width:calc\(100% - 40px\);padding-block:24px 32px/);assert.match(css,/prefers-reduced-motion:reduce/);const settings=readFileSync('creator/settings.js','utf8');assert.match(settings,/querySelectorAll\('#'\+id/);assert.doesNotMatch(html,/https:\/\/www\.instagram\.com\/dailincreatesugc/);});

test('minimal cover uses the approved cutout, compact actions and no old copy',()=>{assert.match(html,/<h1><span class="hero-title-main">Dailin<\/span> <i class="hero-title-accent">Creates\.<\/i><\/h1>/);assert.match(html,/class="hero-signature"/);assert.match(html,/class="hero-minimal-actions"/);assert.doesNotMatch(html,/class="hero-mobile-summary"/);assert.match(css,/background:transparent;border-radius:0!important/);});

test('settings panel mounts with a fresh DOM and authenticated settings response',async()=>{
 const {mountCreatorSettings}=await import('../creator-settings-panel.js');
 const old={document:globalThis.document,location:globalThis.location,fetch:globalThis.fetch,window:globalThis.window};
 const node=(tag='div')=>({tag,children:[],style:{},dataset:{},value:'',type:'',append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},addEventListener(){},setAttribute(){},hidden:false});
 try{globalThis.window={addEventListener(){},removeEventListener(){}};globalThis.document={createElement:node};globalThis.location={origin:'https://ugc.thelaunchera.com'};globalThis.fetch=async()=>({ok:true,json:async()=>({settings:{instagramUrl:'https://www.instagram.com/dailincreatesugc'},items:[]})});const root=node(),frame=node();frame.contentWindow={postMessage(){}};const panel=mountCreatorSettings(root,{frame});await new Promise(resolve=>setImmediate(resolve));assert.ok(root.children.includes(panel));assert.equal(panel.children.find(n=>n.tag==='form')?.hidden,false);assert.match(panel.children.find(n=>n.tag==='p'&&n.textContent?.includes('cargados'))?.textContent||'',/cargados/);}finally{Object.assign(globalThis,old)}
});

test('separate publishing libraries retain private approval and support batch photos',()=>{const p=readFileSync('creator-publication.js','utf8');assert.match(p,/Bibliotecas del portafolio/);assert.match(p,/batchInput\.multiple=true/);assert.match(p,/libraryMode==='ai'/);assert.match(p,/Guardar fotografías en privado/);assert.match(p,/approved:true/);assert.match(p,/Editar título y categoría/);assert.match(p,/Retirar del portafolio/);});

test('creative edit replaces duplicate introduction and uses approved gallery covers',()=>{assert.match(html,/id="creativeEditTitle"/);for(const key of ['beauty','tech','lifestyle'])assert.ok(html.includes('data-showcase="'+key+'"'));assert.doesNotMatch(html,/id="meetIntro"|id="meetStory"/);assert.match(html,/id="about"/);assert.match(html,/id="meetVideo"/);assert.match(js,/allRows\.filter\(r=>!optionsFor\(r\)\.hidden&&cats\.includes\(r\.category\)\)/);assert.match(js,/showcaseFilters\[kind\]=effectiveCategory\(chosen\)/);});

test('showcase covers use three strict independent slots',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');const id='12345678-1234-1234-1234-123456789abc';assert.deepEqual(validateCreatorSettings({showcaseCovers:{beauty:{id,x:20,y:80}}}).showcaseCovers,{beauty:{id,x:20,y:80}});assert.throws(()=>validateCreatorSettings({showcaseCovers:{other:{id,x:20,y:80}}}));assert.throws(()=>validateCreatorSettings({showcaseCovers:{beauty:{id,x:101,y:80}}}));});

test('section editor provides separate media and portrait navigation',()=>{const studio=readFileSync('index.html','utf8');assert.match(studio,/Editar una sección/);assert.match(studio,/AI · Fotos/);assert.match(studio,/AI · Videos/);assert.match(studio,/selectEditorSection/);assert.match(readFileSync('creator-settings-panel.js','utf8'),/data-editor-group/)});

test('hero copy and device layers validate independently',async()=>{const {validateCreatorSettings}=await import('../creator-settings-schema.js');assert.deepEqual(validateCreatorSettings({heroCopy:{title:'Dailin'},heroDesign:{phone:{photoScale:150,layer:'behind'},desktop:{textScale:120}}}).heroDesign.phone,{photoScale:150,layer:'behind'});assert.throws(()=>validateCreatorSettings({heroDesign:{phone:{photoScale:201}}}));assert.throws(()=>validateCreatorSettings({heroDesign:{unknown:{layer:'behind'}}}));assert.throws(()=>validateCreatorSettings({heroCopy:{other:'x'}}));});

test('hero custom copy is not overwritten by language translation',()=>{assert.match(readFileSync('creator/language.js','utf8'),/managed='[^']*\.hero-signature/);assert.match(readFileSync('creator/settings.js','utf8'),/Object\.keys\(d\)\.length>0\|\|heroDrag/);});

test('shared hero composition ignores old phone zoom while preserving independent overrides',async()=>{const {resolveHeroDesign,validateCreatorSettings}=await import('../creator-settings-schema.js');const s=validateCreatorSettings({heroDesign:{phone:{photoScale:172,textScale:158,layer:'behind'},desktop:{textY:20}}});assert.deepEqual(resolveHeroDesign(s,'phone'),resolveHeroDesign(s,'desktop'));assert.deepEqual(resolveHeroDesign(s,'tablet'),resolveHeroDesign(s,'desktop'));assert.equal(resolveHeroDesign(s,'phone').photoScale,undefined);assert.equal(resolveHeroDesign({...s,heroSync:false},'phone').photoScale,172);assert.match(css,/data-hero-sync=true/);});

test('first paint reveals when ready or at a bounded deadline without entrance animation',()=>{const boot=readFileSync('creator/hero-start.js','utf8');assert.match(html,/data-hero-loading="true"/);assert.match(boot,/if\(portrait&&settings\)/);assert.match(css,/grid-template-rows:96cqw auto/);assert.match(css,/data-hero-loading=true/);assert.match(readFileSync('creator/portraits.js','utf8'),/creator-hero-portrait-settled/);assert.match(readFileSync('creator/settings.js','utf8'),/creator-hero-settings-settled/);});

test('approved logo files are PNGs with transparency and distinct brand roles',()=>{for(const name of ['primary','email']){const b=readFileSync('assets/brand/dailin-'+name+'-v1.png');assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(b.includes(Buffer.from('tRNS'))||[4,6].includes(b[25]));}assert.doesNotMatch(html,/dailin-email-v1\.png/);const worker=readFileSync('backend/worker/src/index.js','utf8');assert.match(worker,/https:\/\/ugc\.thelaunchera\.com\/assets\/brand\/dailin-email-v1\.png/);});

test('brand logo does not inherit image placeholder background and stays compact on mobile',()=>{assert.match(html,/class="creator-brand-mark"/);assert.match(html,/style\.css\?v=editorial\d+/);assert.match(css,/\.logo \.creator-brand-mark,\.creator-kit-mark\{background:transparent!important/);assert.match(css,/\.nav \.logo \.creator-brand-mark\{width:68px;max-height:44px\}/)});

test('brand kit includes exact palette derivatives, symbol and guidelines',()=>{for(const role of ['primary','email'])for(const color of ['white','olive']){const b=readFileSync('assets/brand/dailin-'+role+'-'+color+'.png');assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(b.includes(Buffer.from('tRNS')));const pos=b.indexOf(Buffer.from('PLTE'))+4;assert.deepEqual([...b.subarray(pos,pos+3)],color==='white'?[255,255,255]:[120,130,94]);}assert.match(html,/rel="icon" type="image\/svg\+xml"/);assert.match(readFileSync('assets/brand/brand-guidelines.md','utf8'),/Human stories\. Creative vision\./);});

test('cover picker uses authenticated image blobs and previews before changing draft',()=>{const panel=readFileSync('creator-settings-panel.js','utf8');assert.match(panel,/gallery\.dataset\.coverGallery=slot/);assert.match(panel,/coverURL\(photo\)\.then\(src=>/);assert.match(panel,/thumb\.loading='lazy'/);assert.match(panel,/select\(photo\.mediaId\);draw\(\)/);assert.match(panel,/coverSectionActive&&loaded\)coverGalleryStart\(\)/);assert.match(panel,/limit=8/);assert.match(readFileSync('index.html','utf8'),/creator-settings-panel\.js\?v=portfolio\d+/);assert.match(panel,/creator-private-cover-preview/);assert.match(panel,/URL\.revokeObjectURL/);assert.match(js,/e\.origin!==location\.origin\|\|e\.source!==window\.parent\|\|window\.parent===window/);assert.match(js,/privateCoverPreviews\[key\]\?\.id===cover\.id/);assert.match(js,/blob:'\+location\.origin/);assert.match(js,/\/v1\/public-portfolio\/showcase\//);});

test('portrait and video poster selectors use the same private visual picker',()=>{const a=readFileSync('creator-publication.js','utf8'),b=readFileSync('creator-settings-panel.js','utf8'),picker=readFileSync('private-photo-picker.js','utf8');assert.match(a,/privatePhotoPicker\(\{client,label:'Elegir retrato/);assert.match(b,/privatePhotoPicker\(\{client,label:'Elegir portada/);assert.match(picker,/client\.download\(p\)/);assert.match(picker,/ugc-private-media-saved/);assert.match(b,/if\(await privatePreview\(photo\.mediaId\)\)\{change\('posterId'/);assert.match(a,/batchInput\.onchange/);assert.match(a,/showRemotePreview\(item\)/);});
test('draft cover and video poster URLs are private only in embedded preview',()=>{assert.match(js,/privatePreview=next\.privatePreview===true&&window\.parent!==window/);assert.match(js,/privatePreview\?\(/);assert.match(js,/\/v1\/media\//);const settings=readFileSync('creator/settings.js','utf8');assert.match(settings,/event\.origin!==location\.origin\|\|event\.source!==window\.parent/);assert.match(settings,/privatePreview:draftActive/);});

test('confirmed portfolio uploads stage gallery and portrait drafts without publishing',()=>{const p=readFileSync('creator-publication.js','utf8'),studio=readFileSync('index.html','utf8'),portraits=readFileSync('creator/portraits.js','utf8');assert.match(p,/if\(selectedFile\)void upload.onclick\(\)/);assert.match(p,/stage\(result,prepared,kind.value,cat.value,title.value\)/);assert.match(p,/stage\(result,prepared,'photo',cat.value/);assert.match(p,/stage\(result,prepared,slot,'Meet Dailin'/);assert.match(p,/sessionStorage.setItem\(draftKey/);assert.match(p,/unstage\(item.mediaId\)/);assert.match(p,/confirm\('¿Publicar este archivo/);assert.match(studio,/creator-private-media-preview/);assert.match(js,/publicRows.filter\(r=>!ids.has\(mediaId\(r\)\)\)/);assert.match(portraits,/applyPortrait\(slot,x.src,true\)/);for(const source of [js,portraits])assert.match(source,/e.origin!==location.origin\|\|e.source!==window.parent\|\|window.parent===window/);});

test('seasonal collections have unique bilingual presets',async()=>{const {seasonalCollections}=await import('../creator-settings-schema.js');assert.ok(seasonalCollections.some(x=>x.en==='Christmas Collection'));assert.equal(new Set(seasonalCollections.map(x=>x.en)).size,seasonalCollections.length);assert.ok(html.includes('seasonalCollectionsGrid'));assert.ok(js.includes('function renderCollections()'));});

test('portfolio photo preparation supports Apple photo types and preserves small originals',async()=>{const {isPortfolioPhoto,preparePortfolioPhoto,portfolioPhotoAccept}=await import('../drive-media-client.js');assert.equal(isPortfolioPhoto({type:'image/heic',name:'IMG_123.HEIC'}),true);assert.equal(isPortfolioPhoto({type:'',name:'IMG_123.HEIC'}),true);assert.equal(isPortfolioPhoto({type:'video/mp4',name:'a.mp4'}),false);assert.ok(portfolioPhotoAccept.includes('.heic'));const small=new File([new Uint8Array([255,216,255])],'small.jpg',{type:'image/jpeg'});assert.equal(await preparePortfolioPhoto(small),small);await assert.rejects(preparePortfolioPhoto(new File(['x'],'x.txt',{type:'text/plain'})));});

test('compact galleries preserve photo proportions and full size viewer',()=>{assert.match(css,/#photoGrid \.media-card img,#aiGrid \.media-card img,\.seasonal-media img\{[^}]*max-height:220px;object-fit:contain/);assert.match(css,/repeat\(2,minmax\(0,180px\)\)/);assert.doesNotMatch(css,/grid-column:span 7\}|max-height:680px;object-fit:contain/);assert.match(css,/#viewerMedia video,#viewerMedia img\{max-height:75dvh;object-fit:contain/);assert.match(js,/show\('viewer'\)/);});

test('Hero decoration settings are bounded, optional and safe',async()=>{const {validateCreatorSettings,heroElementTypes}=await import('../creator-settings-schema.js');const element={id:'12345678-1234-1234-1234-123456789abc',type:'sparkle',text:'',textEs:'',x:78,y:45,size:10,rotation:0,opacity:100,color:'#344531',layer:'front',visible:true,devices:['phone','tablet','desktop']};assert.deepEqual(validateCreatorSettings({heroElements:[element]}).heroElements,[element]);assert.deepEqual(validateCreatorSettings({heroElements:[]}),{heroElements:[]});assert.throws(()=>validateCreatorSettings({heroElements:[{...element,x:101}]}));assert.throws(()=>validateCreatorSettings({heroElements:[{...element,type:'html'}]}));assert.throws(()=>validateCreatorSettings({heroElements:[{...element,url:'https://example.com'}]}));assert.throws(()=>validateCreatorSettings({heroElements:[element,element]}));assert.equal(heroElementTypes.length,11);const panel=readFileSync('creator-settings-panel.js','utf8'),settings=readFileSync('creator/settings.js','utf8');assert.ok(panel.includes('Hero · Elementos y capas'));assert.ok(settings.includes('renderHeroElements(s)'));assert.ok(settings.includes("target:'element'"));assert.ok(css.includes('html[data-hero-drag] .hero-element'));});

test('appearance supports safe textures, independent desktop sizes and bilingual stripe copy',async()=>{const {validateCreatorSettings,textureTypes,texturePresets,appearanceTargets}=await import('../creator-settings-schema.js');const a={global:{texture:'linen',base:'#faf8f3',intensity:30},why:{texture:'stripes',accent:'#b9c4a9',stripeWidth:14,stripeGap:20,angle:90,font:'Georgia',ink:'#344531'}};assert.deepEqual(validateCreatorSettings({appearance:a,desktopType:{hero:125,heading:115},stripeCopy:{why:{title:'Hello',titleEs:'Hola'}}}),{appearance:a,desktopType:{hero:125,heading:115},stripeCopy:{why:{title:'Hello',titleEs:'Hola'}}});for(const x of [{appearance:{unknown:{texture:'linen'}}},{appearance:{global:{texture:'url(x)'}}},{appearance:{why:{stripeWidth:0}}},{desktopType:{hero:151}},{stripeCopy:{why:{html:'x'}}}])assert.throws(()=>validateCreatorSettings(x));assert.ok(textureTypes.includes('marble'));assert.equal(Object.keys(texturePresets).length,5);assert.ok(appearanceTargets.includes('contact'));const settings=readFileSync('creator/settings.js','utf8'),panel=readFileSync('creator-settings-panel.js','utf8');assert.ok(settings.includes('applyAppearance(s)'));assert.ok(settings.includes('applyStripeCopy(s)'));assert.ok(panel.includes('Tipografía · Computadora'));assert.ok(css.includes('@media(min-width:1025px)'));assert.ok(html.includes('data-stripe-title'));});

test('cover selection persists before image download and publication is explicit',()=>{const panel=readFileSync('creator-settings-panel.js','utf8');const choose=panel.slice(panel.indexOf('const choose=async photo'),panel.indexOf('function draw(){if(!card.isConnected'));assert.ok(choose.indexOf('select(photo.mediaId)')<choose.indexOf('await coverURL(photo)'));assert.ok(panel.includes('Publicar esta portada'));assert.ok(panel.includes('Publicar únicamente la portada'));assert.ok(panel.includes('const covers={...latest.showcaseCovers}'));assert.ok(panel.includes('verifyPublishedShowcase(next.showcaseCovers,fetch,[slot])'));assert.ok(js.includes('if(!rendered){renderShowcase();return;}'));});


test('public settings are replayed after the gallery subscribes, with a retry after failed preload',()=>{
 const settings=readFileSync('creator/settings.js','utf8');
 assert.ok(js.indexOf("window.addEventListener('creator-media-settings'")<js.lastIndexOf('replayCreatorMediaSettings();'));
 assert.match(settings,/if\(!data\) data=await fetch\('\/v1\/public-portfolio\/settings'/);
 assert.match(js,/if\(Array\.isArray\(initial\?\.items\)\)return initial\.items;return read\('\/v1\/public-portfolio'/);
});
test('public cover verification checks actual delivery and rejects missing or mismatched covers',async()=>{
 const {verifyPublishedShowcase}=await import('../creator-cover-verification.js');
 const id='11111111-1111-4111-8111-111111111111',covers={beauty:{id,x:50,y:50},tech:{id,x:20,y:80},lifestyle:{id,x:90,y:10}};
 const calls=[];const mock=async(url,options)=>{calls.push(url);assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');return url.endsWith('/settings')?new Response(JSON.stringify({settings:{showcaseCovers:covers}})):new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'image/jpeg'}})};
 assert.equal(await verifyPublishedShowcase(covers,mock),true);assert.equal(calls.length,4);
 await assert.rejects(verifyPublishedShowcase({...covers,beauty:{id,x:0,y:0}},mock),/differs/);
 await assert.rejects(verifyPublishedShowcase(covers,async(url,options)=>url.includes('/showcase/')?new Response('missing',{status:404}):mock(url,options)),/unavailable/);
 const panel=readFileSync('creator-settings-panel.js','utf8');const submit=panel.slice(panel.indexOf('form.onsubmit='));
 assert.ok(submit.indexOf('await verifyPublishedShowcase')<submit.indexOf('populate(draft)'));assert.ok(submit.indexOf('await verifyPublishedShowcase')<submit.indexOf('onPublished()'));
});


test('selected campaign galleries show one cover and open the full campaign on demand',()=>{assert.ok(js.includes("groups.get(key).items.push(r)"));assert.ok(js.includes("campaignCard(name,items):individualCard(items[0])"));assert.ok(js.includes("entries.slice(0,!compact||expanded?entries.length:4)"));assert.ok(js.includes("if(compact&&entries.length>4)"));assert.ok(js.includes("compactGalleryViewport.addEventListener('change'"));assert.ok(js.includes("b.onclick=()=>openCampaign(name,items)"));assert.ok(js.includes("thumbnailWindow(items.length,selected,5)"));assert.ok(js.includes("const target=selected+delta;if(target>=0&&target<items.length)"));assert.ok(js.includes("counter.textContent=(selected+1)+' / '+items.length"));assert.ok(js.includes("if(host)host.hidden=true"));assert.ok(css.includes(".campaign-viewer-thumbs"));});


test('hero-adjacent cover images load eagerly and remain in layout while decoding',()=>{const section=html.slice(html.indexOf('id="creativeEditTitle"'),html.indexOf('id="films"'));assert.equal((section.match(/loading="eager"/g)||[]).length,3);assert.doesNotMatch(section,/<img hidden[^>]*loading="lazy"/);const render=js.slice(js.indexOf('function renderShowcase'),js.indexOf('const campaignName'));assert.ok(render.includes("img.loading='eager';img.hidden=false"));assert.ok(render.includes("art.classList.remove('has-art');img.hidden=false;img.src=absolute"));assert.match(css,/\.creative-edit-art img\{opacity:0\}\.creative-edit-art\.has-art img\{opacity:1\}/);});


test('mobile first load prioritizes hero and defers gallery assets before setting source',()=>{const boot=readFileSync('creator/hero-start.js','utf8'),portrait=readFileSync('creator/portraits.js','utf8');assert.ok(boot.includes('setTimeout(unmask,1600)'));assert.ok(boot.includes('clearTimeout(deadline)'));assert.ok(js.includes("media.loading=preview?'lazy':'eager'"));assert.ok(js.includes("media.decoding='async'}media.src=r.src"));assert.ok(js.includes("img.fetchPriority='low'"));assert.ok(portrait.includes("img.fetchPriority=slot==='hero'?'high':'low'"));});
test('future web uploads have a lower byte target without sacrificing alpha or original fallback',async()=>{const {portfolioPhotoTargetBytes,preparePortfolioPhoto}=await import('../drive-media-client.js');assert.equal(portfolioPhotoTargetBytes,768*1024);const source=readFileSync('drive-media-client.js','utf8');assert.ok(source.includes("if(transparent&&blob.type==='image/jpeg')continue"));assert.ok(source.includes('if(best)return best'));const bytes=new Uint8Array(1024*1024);bytes.set([137,80,78,71,13,10,26,10]);const original=new File([bytes],'a.png',{type:'image/png'});assert.equal(await preparePortfolioPhoto(original),original);});


test('custom Hero stickers use verified IDs, device transforms, and explicit visibility',async()=>{const {validateCreatorSettings,resolveHeroElement}=await import('../creator-settings-schema.js');const sticker={id:'12345678-1234-1234-1234-123456789abc',type:'sticker',mediaId:'abcdef12-1234-1234-1234-123456789abc',text:'',textEs:'',x:50,y:45,size:18,rotation:0,opacity:100,color:'#344531',layer:'front',visible:true,devices:['phone','tablet','desktop'],deviceLayout:{phone:{x:15,y:80,size:25}}};assert.deepEqual(validateCreatorSettings({heroElements:[sticker]}).heroElements,[sticker]);assert.equal(resolveHeroElement(sticker,'phone',false).x,15);assert.equal(resolveHeroElement(sticker,'tablet',false).x,50);assert.equal(resolveHeroElement(sticker,'phone',true).x,50);assert.throws(()=>validateCreatorSettings({heroElements:[{...sticker,mediaId:'https://example.com/a.png'}]}));assert.throws(()=>validateCreatorSettings({heroElements:[{...sticker,deviceLayout:{phone:{x:101}}}]}));assert.throws(()=>validateCreatorSettings({heroElements:[{...sticker,type:'star'}]}));const panel=readFileSync('creator-settings-panel.js','utf8'),settings=readFileSync('creator/settings.js','utf8'),worker=readFileSync('backend/worker/src/index.js','utf8'),sql=readFileSync('backend/hero-stickers.sql','utf8');assert.ok(panel.includes('Subir mi sticker'));assert.ok(panel.includes('creator-private-sticker-preview'));assert.ok(settings.includes('/v1/public-portfolio/sticker/'));assert.ok(worker.includes('ugc.check_hero_sticker'));assert.ok(worker.includes('ugc.read_hero_sticker'));assert.ok(sql.includes("e->'visible'='true'::jsonb"));assert.ok(sql.includes("m.state='verified'"));assert.ok(sql.includes('FROM PUBLIC'));assert.ok(css.includes('.hero-element[data-kind=sticker] img'));});


test('inquiry confirmation is single, server-accepted only, and expires after three seconds',async()=>{
 const {runInNewContext}=await import('node:vm');
 const source=js.slice(js.indexOf('let inquiryRequestId='),js.indexOf("document.addEventListener('play'"));
 const events={},button={disabled:false},form={elements:{brand:{},details:{}},querySelector:()=>button,addEventListener:(name,fn)=>events[name]=fn,setAttribute(){},removeAttribute(){},reset(){resets++}};
 const contact={open:true,addEventListener(){},close(){this.open=false}};
 const nodes={brief:form,briefStatus:{hidden:true,dataset:{}},inquiryToast:{hidden:true},inquiryToastTitle:{},inquiryToastText:{},contact};
 let resets=0,timer=null,delay=0,calls=[],response={status:500,data:{accepted:false}},lang='en';
 runInNewContext(source,{$:id=>nodes[id],document:{querySelectorAll:()=>[]},window:{addEventListener(){}},getLanguage:()=>lang,FormData:class{get(name){return ({brand:'Example',email:'test@example.invalid',details:'Mock inquiry only'})[name]}},crypto:{randomUUID:()=> 'mock-id'},AbortSignal:{timeout:()=>null},fetch:async(url,options)=>{calls.push(JSON.parse(options.body));return {status:response.status,json:async()=>response.data}},setTimeout:(fn,ms)=>{timer=fn;delay=ms;return 1},clearTimeout:()=>{timer=null}});
 const submit=()=>events.submit({preventDefault(){},currentTarget:form});
 await submit();assert.equal(resets,0);assert.equal(nodes.inquiryToast.hidden,true);assert.equal(nodes.briefStatus.dataset.state,'error');assert.equal(contact.open,true);
 response={status:202,data:{accepted:false}};await submit();assert.equal(resets,0);assert.equal(nodes.inquiryToast.hidden,true);
 response={status:202,data:{accepted:true}};await submit();assert.equal(resets,1);assert.equal(contact.open,false);assert.equal(nodes.briefStatus.hidden,true);assert.equal(nodes.inquiryToast.hidden,false);assert.equal(nodes.inquiryToastTitle.textContent,'Inquiry received!');assert.equal(delay,3000);assert.equal(calls[0].requestId,calls[2].requestId);timer();assert.equal(nodes.inquiryToast.hidden,true);
 lang='es';contact.open=true;await submit();assert.equal(nodes.inquiryToastTitle.textContent,'¡Solicitud recibida!');assert.equal(button.disabled,false);
 assert.match(html,/id="inquiryToast"[^>]*hidden/);assert.match(html,/autocomplete="organization"/);assert.match(html,/autocomplete="email"/);assert.match(css,/\.inquiry-toast\[hidden\]/);
});


test('editorial polish keeps campaign covers aligned, services compact, and motion optional',()=>{
 assert.match(css,/\.campaign-cover img\{width:100%;height:auto;aspect-ratio:4\/5;max-height:none;object-fit:cover/);
 assert.match(css,/#services \.service-grid article>\.eyebrow\{display:none\}/);
 assert.match(css,/#services \.service-grid article\{padding:15px 16px;gap:6px\}/);
 assert.match(css,/\.closing \.contact-actions button:nth-child\(2\)/);
 assert.match(css,/body:not\(\.paused\)[^\n]+:active\{transform:scale\(\.985\)\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/@media\(hover:hover\) and \(pointer:fine\)/);
 assert.match(readFileSync('creator/language.js','utf8'),/Toca una portada para explorar la colección/);
 assert.match(html,/style\.css\?v=editorial\d+["\']/);
});

test('Flow MP4 imported from Safari Files preserves bytes and confirms exact saved metadata',async()=>{
 const {portfolioVideoMime,preparePortfolioVideo,createDriveMediaClient}=await import('../drive-media-client.js');
 const bytes=new Uint8Array(5041619);bytes.set([0,0,0,28,102,116,121,112,109,112,52,50]);
 for(const type of ['', 'application/octet-stream','video/mp4']){
  const file=new File([bytes],'Woman_showcasing_skincare_serum (1).mp4',{type});
  assert.equal(portfolioVideoMime(file),'video/mp4');
  const prepared=await preparePortfolioVideo(file);assert.equal(prepared.type,'video/mp4');assert.equal(prepared.size,bytes.length);
  assert.deepEqual(new Uint8Array(await prepared.arrayBuffer()),bytes);
  let calls=0;
  const client=createDriveMediaClient({apiOrigin:'https://ugc.example/',sessionMode:true,request:async(url,options)=>{
   calls++;assert.equal(new URL(url).pathname,'/v1/media/native');assert.equal(options.headers['Content-Type'],'video/mp4');
   assert.equal(options.body.size,bytes.length);assert.deepEqual(new Uint8Array(await options.body.arrayBuffer()),bytes);
   return new Response(JSON.stringify({mediaId:'test-id',sizeBytes:bytes.length,mimeType:'video/mp4'}),{status:201});
  }});
  const receipt=await client.upload(file);assert.equal(receipt.sizeBytes,bytes.length);assert.equal(calls,1);
 }
 const fake=new File(['not a video'],'fake.mp4',{type:'application/octet-stream'});
 await assert.rejects(preparePortfolioVideo(fake),/contenido/);
 assert.equal(portfolioVideoMime(new File([bytes],'fake.mp4',{type:'image/jpeg'})),'');
 const wrong=createDriveMediaClient({apiOrigin:'https://ugc.example/',sessionMode:true,request:async()=>new Response(JSON.stringify({mediaId:'test-id',sizeBytes:1,mimeType:'video/mp4'}))});
 await assert.rejects(wrong.upload(new File([bytes],'clip.mp4',{type:'video/mp4'})),/no coinciden/);
});


test('mobile media viewer reserves space for controls and preserves full media',()=>{
 assert.match(html,/<dialog id="viewer" aria-labelledby="viewerTitle"><header class="viewer-header">/);
 assert.match(html,/id="viewerTitle" tabindex="-1" autofocus/);
 assert.match(css,/#viewer\[open\]\{[^}]*grid-template-rows:auto minmax\(0,1fr\)[^}]*100dvh[^}]*overflow:hidden/);
 assert.match(css,/#viewer \.campaign-viewer\{[^}]*grid-template-rows:minmax\(0,1fr\) 44px auto/);
 assert.match(css,/#viewerMedia>img,#viewerMedia>video,[^{]+\{[^}]*object-fit:contain/);
 assert.match(css,/#viewer \.close\{[^}]*border:0;[^}]*border-radius:50%/);
 assert.match(js,/viewerTitle'\)\.focus\(\{preventScroll:true\}\)/);
 assert.ok(js.includes("stage.addEventListener('touchend'"));
 assert.ok(js.includes("e.key==='ArrowLeft'||e.key==='ArrowRight'"));
 assert.ok(js.includes("viewerCampaignStep=null;$('viewerMedia').replaceChildren()"));
});

test('media experience preserves collection metadata, deduplicates exact URLs and clamps zoom',async()=>{
 const {collectionLabel,uniqueMedia,boundedZoom}=await import('../creator/media-experience.js');
 assert.equal(collectionLabel('  Holiday  '),'Holiday');assert.equal(collectionLabel(null),'');assert.equal(collectionLabel('x'.repeat(200)).length,100);
 const rows=uniqueMedia([{src:'https://example.com/a.jpg',collection:'Holiday',collectionEs:'Navidad',poster:'poster'},{src:'https://example.com/a.jpg',title:'New title',collection:''},{src:'https://example.com/b.jpg'}]);
 assert.equal(rows.length,2);assert.equal(rows[0].collection,'Holiday');assert.equal(rows[0].collectionEs,'Navidad');assert.equal(rows[0].title,'New title');assert.equal(rows[0].poster,'poster');
 assert.deepEqual(boundedZoom(10,1000,-1000,200,100),{scale:3,x:200,y:-100});assert.deepEqual(boundedZoom(0,50,50,200,100),{scale:1,x:0,y:0});
});
test('viewer adds loading and retry, bounded gestures and preserves public gallery on failed refresh',()=>{
 assert.ok(js.includes('attachPhotoZoom(media)'));assert.ok(js.includes('viewerTrigger.focus({preventScroll:true})'));assert.ok(js.includes('warmNext(items,selected)'));assert.ok(js.includes("media.addEventListener('waiting'"));assert.ok(js.includes('Promise.allSettled'));assert.ok(js.includes('publicRows=uniqueMedia([...retained,...rows])'));assert.ok(js.includes('collection:collectionLabel(r.collection)'));assert.ok(js.includes('galleryFailure'));assert.match(css,/\.viewer-media-status\[hidden\]/);assert.match(css,/\.viewer-zoomable\{touch-action:none/);
});

test('public settings readback checks all public fields but redacts hidden private kit rates',async()=>{
 const {verifyPublishedShowcase,settingsEqual,publicSettingsSnapshot}=await import('../creator-cover-verification.js');
 const expected={paper:'#FAF8F3',mediaPresentation:{id:{order:0,campaign:'Holiday'}},kitRates:'private',showRates:false};
 assert.ok(settingsEqual({b:1,a:{y:2,x:3}},{a:{x:3,y:2},b:1}));assert.equal(publicSettingsSnapshot(expected).kitRates,undefined);assert.equal(expected.kitRates,'private');
 const mock=actual=>async()=>new Response(JSON.stringify({settings:actual}));
 assert.equal(await verifyPublishedShowcase({},mock(publicSettingsSnapshot(expected)),undefined,expected),true);
 await assert.rejects(verifyPublishedShowcase({},mock({...publicSettingsSnapshot(expected),paper:'#000000'}),undefined,expected),/settings differ/);
 const panel=readFileSync('creator-settings-panel.js','utf8');assert.ok(panel.includes('settingsEqual(latest,published)'));assert.ok(panel.includes('Usar como portada de campaña'));assert.ok(panel.includes('La última lista disponible se conserva'));
});

 test('campaign thumbnail window stays bounded and includes the selected piece',async()=>{
 const {thumbnailWindow}=await import('../creator/media-experience.js');
 assert.deepEqual(thumbnailWindow(0,0),[]);assert.deepEqual(thumbnailWindow(3,2),[0,1,2]);assert.deepEqual(thumbnailWindow(100,0),[0,1,2,3,4]);assert.deepEqual(thumbnailWindow(100,50),[48,49,50,51,52]);assert.deepEqual(thumbnailWindow(100,99),[95,96,97,98,99]);assert.equal(thumbnailWindow(100,10,200).length,9);
 assert.ok(js.includes('thumbnailWindow(items.length,selected,5)'));assert.ok(js.includes('thumbNodes.delete(index)'));assert.ok(js.includes("img.fetchPriority='low'"));assert.ok(js.includes('navigator.connection?.saveData'));
 });

test('independent laptop hero settings preserve desktop and mobile profiles',async()=>{const {validateCreatorSettings,resolveHeroDesign}=await import('../creator-settings-schema.js');const s=validateCreatorSettings({heroSync:false,heroDesign:{phone:{photoScale:110},tablet:{photoScale:120},laptop:{photoScale:130},desktop:{photoScale:140}}});for(const [device,scale] of Object.entries({phone:110,tablet:120,laptop:130,desktop:140}))assert.equal(resolveHeroDesign(s,device).photoScale,scale);assert.equal(resolveHeroDesign({heroSync:false,heroDesign:{desktop:{photoScale:140}}},'laptop').photoScale,140);});

test('published portfolio revision detects code-only changes, uses cache bypass and falls back to content',async()=>{
 const {readPublishedRelease,PORTFOLIO_FILES,previewURL}=await import('../portfolio-preview-sync.js');
 const origin='https://example.com';let revision='old';let calls=[];
 const mock=async(url,opts)=>{calls.push({url,opts});const path=new URL(url).pathname;
  if(path.endsWith('style.css'))return new Response(opts.method==='HEAD'?null:revision,{status:200});
  return new Response(null,{headers:{etag:'"same"'}});
 };
 const first=await readPublishedRelease(mock,origin,undefined,1);
 assert.equal(first,await readPublishedRelease(mock,origin,undefined,2));
 revision='new CSS';assert.notEqual(first,await readPublishedRelease(mock,origin,undefined,3));
 assert.ok(calls.every(c=>c.opts.cache==='no-store'&&c.opts.credentials==='omit'));
 assert.equal(calls.filter(c=>c.opts.method==='HEAD').length,PORTFOLIO_FILES.length*3);
 assert.equal(new URL(previewURL('new-version',origin)).searchParams.get('previewRelease'),'new-version');
 await assert.rejects(readPublishedRelease(async()=>new Response(null,{status:503}),origin),/release unavailable/);
});
test('Studio preview refresh stays scoped and keeps existing draft replay on iframe load',()=>{
 const studio=readFileSync('index.html','utf8'),sync=readFileSync('portfolio-preview-sync.js','utf8'),sw=readFileSync('studio-sw.js','utf8'),panel=readFileSync('creator-settings-panel.js','utf8');
 assert.ok(studio.includes('mediaDisposers.add(()=>previewSync.dispose())'));
 assert.ok(studio.includes("frame.addEventListener('load',syncPortfolioDrafts)"));
 assert.ok(panel.includes("frame.addEventListener('load',()=>{if(loaded){preview()"));
 assert.ok(sync.includes("document.addEventListener('visibilitychange',onVisible)"));
 assert.ok(sync.includes('!interacting()&&!navigating'));
 assert.ok(sync.includes('w.scrollTo('));
 assert.ok(sync.includes('clearInterval(timer)'));
 assert.ok(sw.includes("request.method!=='GET'"));
 assert.ok(sw.includes("url.origin!==self.location.origin"));
 assert.ok(sw.includes("fetch(request,{cache:'no-store'})"));
});

test('media kit preserves bilingual service defaults when owner settings are blank',async()=>{
 const {textFields,spanishTextFields}=await import('../creator-settings-schema.js');
 const settings=readFileSync('creator/settings.js','utf8');
 const source=settings.match(/export function mediaKitFormats\(settings,language\)\{[^\n]+\}/)?.[0];
 assert.ok(source);
 const {mediaKitFormats}=await import('data:text/javascript,'+encodeURIComponent('const textFields='+JSON.stringify(textFields)+';const spanishTextFields='+JSON.stringify(spanishTextFields)+';'+source));
 assert.equal(mediaKitFormats({},'en'),textFields.kitFormats);
 assert.equal(mediaKitFormats({kitFormats:'  '},'en'),textFields.kitFormats);
 assert.equal(mediaKitFormats({kitFormatsEs:''},'es'),spanishTextFields.kitFormatsEs);
 assert.equal(mediaKitFormats({kitFormats:'Custom services'},'en'),'Custom services');
 assert.equal(mediaKitFormats({kitFormatsEs:'Servicios propios'},'es'),'Servicios propios');
 assert.ok(settings.includes("visible?(localized(s,key)||''):''"));
});
test('mobile media kit opens at top, keeps close accessible and excludes controls from print',()=>{
 assert.match(html,/class="kit-toolbar kit-control"/);
 assert.match(js,/if\(id==='kit'\).*?d\.scrollTop=0/);
 assert.match(css,/#kit \.kit-toolbar\{position:sticky;top:0/);
 assert.match(css,/body\.printing-kit #kit \.kit-control\{display:none!important\}/);
 assert.ok(html.includes('settings.js?v=32')&&js.includes('./settings.js?v=32'));
 assert.ok(html.includes('language.js?v=12')&&js.includes('./language.js?v=12'));
 assert.ok(readFileSync('portfolio-preview-sync.js','utf8').includes("'kit-print.js'"));
});

test('iOS generic MIME PNG preserves alpha-capable original bytes and wrong image types fail locally',async()=>{
 const {preparePortfolioPhoto}=await import('../drive-media-client.js');
 const bytes=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0]);
 const photo=new File([bytes],'sticker.png',{type:'application/octet-stream'});
 const prepared=await preparePortfolioPhoto(photo);
 assert.equal(prepared.type,'image/png');
 assert.deepEqual(new Uint8Array(await prepared.arrayBuffer()),bytes);
 await assert.rejects(preparePortfolioPhoto(new File(['not an image'],'bad.jpg',{type:'image/jpeg'})));
});


test('gallery limit is phone-only and adapts to viewport changes',()=>{const expr=js.match(/entries\.slice\(0,([^\n]+?)\)\)grid\.append/)[1];const count=new Function('compact','expanded','entries','return '+expr);for(const n of [0,4,6,12]){const entries=Array(n);assert.equal(count(false,false,entries),n);assert.equal(count(false,true,entries),n);assert.equal(count(true,false,entries),4);assert.equal(count(true,true,entries),n);}assert.ok(js.includes("(max-width: 650px)"));assert.ok(js.includes("(max-height: 500px) and (orientation: landscape) and (pointer: coarse)"));});


test('emergency public selection contains only thirteen approved campaign files and is used only on remote failure',()=>{
 const recovery=JSON.parse(readFileSync('creator/recovery.json','utf8'));
 assert.equal(recovery.items.length,13);
 assert.equal(new Set(recovery.items.map(r=>r.src)).size,13);
 assert.deepEqual([...new Set(recovery.items.map(r=>r.collection))],['Curology — Holiday Concept','The Creator Edit — Tech UGC']);
 for(const r of recovery.items){assert.equal(r.visible,true);assert.equal(r.kind,'ai');assert.match(r.src,/^media\/recovery\/(curology|creator-edit)\/[a-z0-9-]+\.(jpg|png)$/);const bytes=readFileSync('creator/'+r.src);assert.ok(bytes.length>1000);assert.ok(r.src.endsWith('.png')?bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')):bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex')))}
 assert.match(js,/recoveryRows=\[\];\s*if\(results\[1\]\.status==='rejected'&&window\.parent===window\)/);
 assert.match(js,/\.\.\.recoveryRows,\.\.\.draftRows/);
});
