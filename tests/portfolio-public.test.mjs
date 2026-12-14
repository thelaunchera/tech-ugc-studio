import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPortfolioPage} from '../portfolio-public.js';

const base={name:'Creative Studio',headline:'Making tech feel human.',about:'Narrative video demos.',showContact:true,showInquiry:true,showWork:true,showServices:true,showSocial:true,items:[]};
test('responsive semantic editorial portfolio with an empty project gallery',()=>{
 const html=renderPortfolioPage(base,{preview:true});
 assert.match(html,/viewport/);
 assert.match(html,/INDEPENDENT CREATOR/);
 assert.match(html,/work-empty/);
 assert.match(html,/a little about the creator/i);
 assert.match(html,/@media\(max-width:640px\)/);
 assert.doesNotMatch(html,/fieldset disabled|Send inquiry<\/button>|Online submissions are not available yet/);
});
test('public portfolio hides empty selected work rather than a blank section',()=>{
 const html=renderPortfolioPage(base,{preview:false});
 assert.doesNotMatch(html,/id="work"/);
 assert.doesNotMatch(html,/<a href="#work">Work<\/a>/);
 assert.doesNotMatch(html,/<div class="work-empty"/);
});
test('approved projects appear publicly and video has playback controls',()=>{
 const draft={...base,items:[{title:'Live demo',approved:true,video:'https://example.com/demo.mp4',photo:'https://example.com/poster.png'},{title:'Private draft',approved:false,photo:'https://example.com/draft.png'}]};
 const html=renderPortfolioPage(draft);
 assert.match(html,/Live demo/);
 assert.match(html,/controls playsinline/);
 assert.match(html,/poster="https:\/\/example.com\/poster.png"/);
 assert.doesNotMatch(html,/Private draft/);
 const privateView=renderPortfolioPage(draft,{preview:true});
 assert.match(privateView,/Private draft/);
});
test('fully configured contact form prepares email only, without fake delivery',()=>{
 const html=renderPortfolioPage({...base,email:'inbox@example.com'}, {interactive:true});
 assert.match(html,/data-contact-form/);
 assert.match(html,/required/);
 assert.match(html,/data-recipient="inbox@example.com"/);
 assert.match(html,/mailto:/);
 assert.match(html,/Your message is not sent until you press Send there/);
 assert.doesNotMatch(html,/fieldset disabled/);
});
test('missing email is explained in editor preview and hidden publicly',()=>{
 assert.match(renderPortfolioPage(base,{preview:true}),/Add your business email/);
 assert.match(renderPortfolioPage(base,{preview:true}),/data-contact-form/);
 assert.match(renderPortfolioPage(base,{preview:true}),/Contact form preview/);
 assert.doesNotMatch(renderPortfolioPage(base,{preview:false}),/id="contact"/);
});
test('section titles and contact wording stay owner-editable',()=>{
 const html=renderPortfolioPage({...base,email:'hello@example.com',servicesHeading:'My creative tools',workHeading:'Featured launches',contactFormTitle:'Share your brief',items:[{title:'Sample campaign',approved:true,photo:'https://example.com/photo.png'}]});
 assert.match(html,/My creative tools/);
 assert.match(html,/Featured launches/);
 assert.match(html,/Share your brief/);
});
test('user supplied HTML is escaped and unsafe media schemes are ignored',()=>{
 const html=renderPortfolioPage({...base,headline:'<img src=x onerror=alert(1)>',items:[{title:'<script>alert(1)</script>',approved:true,photo:'javascript:alert(1)'}]});
 assert.match(html,/&lt;img/);
 assert.doesNotMatch(html,/&lt;script&gt;/); // Public work without valid media is excluded.
 const ownerPreview=renderPortfolioPage({...base,items:[{title:'<script>alert(1)</script>',approved:true,photo:'javascript:alert(1)'}]},{preview:true});
 assert.match(ownerPreview,/&lt;script&gt;/);
 assert.doesNotMatch(ownerPreview,/src="javascript:/);
 assert.doesNotMatch(html,/src="javascript:/);
 assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
});
test('local media is included in owner preview and exported HTML with controlled sources',()=>{
 const draft={...base,items:[{title:'App demo',photoFile:'local-1',videoFile:'local-2',approved:true}]};
 const html=renderPortfolioPage(draft,{preview:true,local:{'local-1':'blob:https://thelaunchera.github.io/abc','local-2':'blob:https://thelaunchera.github.io/def'}});
 assert.match(html,/blob:https:\/\/thelaunchera.github.io\/abc/);
 assert.match(html,/blob:https:\/\/thelaunchera.github.io\/def/);
});

test('WebM exports use explicit playback without autoplay',()=>{
 const draft={...base,items:[{title:'Approved WebM',collection:'videos',approved:true,videoFile:'webm-id',videoAutoplay:true}]};
 const html=renderPortfolioPage(draft,{local:{'webm-id':'data:video/webm;base64,AAAA'}});
 assert.match(html,/src="data:video\/webm;base64,AAAA"/);
 assert.match(html,/<video controls playsinline preload="none"/);
 assert.doesNotMatch(html,/<video[^>]*\sautoplay(?:\s|>)/);
});
test('private work and hidden media kit metrics are not exported',()=>{
 const draft={...base,showMediaKit:true,showStats:false,showRates:false,stats:'PRIVATE-METRIC-123',statsPeriod:'2026-12-01',rates:'PRIVATE-RATE-123',formats:'UGC video',items:[{title:'Private sample 123',collection:'videos',approved:false,video:'https://example.com/private.mp4'},{title:'Approved sample 123',collection:'videos',approved:true,video:'https://example.com/approved.mp4'}]};
 const html=renderPortfolioPage(draft,{interactive:true});
 assert.match(html,/Approved sample 123/);
 assert.doesNotMatch(html,/Private sample 123|private\.mp4|PRIVATE-METRIC-123|PRIVATE-RATE-123/);
 const visible=renderPortfolioPage({...draft,showStats:true,showRates:true});
 assert.match(visible,/PRIVATE-METRIC-123/);
 assert.match(visible,/PRIVATE-RATE-123/);
 const noPeriod=renderPortfolioPage({...draft,showStats:true,statsPeriod:''});
 assert.doesNotMatch(noPeriod,/PRIVATE-METRIC-123/);
});

test('approved but media-free projects are never shown publicly',()=>{
 const draft={...base,items:[{title:'Pending recording',approved:true},{title:'Real sample',approved:true,video:'https://example.com/video.mp4'}]};
 assert.doesNotMatch(renderPortfolioPage(draft),/Pending recording/);
 assert.match(renderPortfolioPage(draft),/Real sample/);
 assert.match(renderPortfolioPage(draft,{preview:true}),/Pending recording/);
});

test('personal editorial layout groups approved real projects and collapses contact',()=>{
 const draft={...base,layoutStyle:'personal-editorial',name:'Dailin',email:'inbox@example.com',items:[{title:'Actual tech demo',category:'Tech',approved:true,video:'https://example.com/tech.mp4'},{title:'Actual beauty demo',category:'Beauty',approved:true,video:'https://example.com/beauty.mp4'},{title:'Private idea',category:'Lifestyle',approved:false,video:'https://example.com/private.mp4'},{title:'Unrecorded sample',approved:true}]};
 const html=renderPortfolioPage(draft,{interactive:true});
 assert.match(html,/class="portfolio-view personal-editorial"/);
 assert.match(html,/<h3 class="category-title">Tech<\/h3>/);
 assert.match(html,/<h3 class="category-title">Beauty<\/h3>/);
 assert.match(html,/<details class="contact-card">/);
 assert.match(html,/data-recipient="inbox@example.com"/);
 assert.doesNotMatch(html,/Private idea|Unrecorded sample/);
});
