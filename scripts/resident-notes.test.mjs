import test from 'node:test';
import assert from 'node:assert/strict';
import {FIRST_WORLD} from '../src/world-directory.js';
import {makeVisitorNote,readVisitorNote,visitorStops} from '../src/resident-notes.js';

const peer={id:'mina-studio',name:'Mina',world:{name:'Mina Studio'}};
const peers=[peer];
const url='https://demo.invalid/Orbfolk/?world=xindi&place=arthera#private';
const sample={from:'mina-studio',to:'xindi',place:'arthera',note:'  Thanks for sharing your story!  '};
const read=(packet,target=FIRST_WORLD)=>readVisitorNote(JSON.stringify(packet),target,peers,url);
test('an explicit visitor note carries only a landmark, public IDs and the written text',()=>{
 const packet=makeVisitorNote({...sample,profile:{bio:'private'}},peers);
 assert.deepEqual(Object.keys(packet),['kind','version','from','to','place','note']);
 const screen=read(packet);
 assert.equal(screen.sender,'Mina');
 assert.equal(screen.place,'Arthera Workshop');
 assert.equal(screen.note,'Thanks for sharing your story!');
 assert.equal(screen.returnUrl,'https://demo.invalid/Orbfolk/?world=mina-studio');
});
test('unpublished visitors can leave a guest note without a fabricated world or return link',()=>{
 const packet=makeVisitorNote({to:'xindi',place:'doorstep',note:'Hello!'},peers);
 const screen=read(packet);
 assert.equal(screen.sender,'Guest');assert.equal(screen.returnUrl,null);
 assert.deepEqual(visitorStops(peer),[{id:'doorstep',title:'World entrance'}]);
});
test('recipient and landmark must match the public directory',()=>{
 const packet=makeVisitorNote(sample,peers);
 assert.throws(()=>read(packet,peer),/different world/);
 assert.throws(()=>makeVisitorNote({...sample,to:'mina-studio',from:'xindi'},peers),/landmark/);
 assert.throws(()=>makeVisitorNote({...sample,from:'xindi'},peers),/different published/);
 assert.throws(()=>makeVisitorNote({...sample,from:'unknown-person'},peers),/published/);
});
test('only bounded plain text and the declared schema are accepted',()=>{
 const packet=makeVisitorNote(sample,peers);
 assert.throws(()=>read({...packet,returnUrl:'https://demo.invalid/'}),/not an Orbfolk/);
 assert.throws(()=>readVisitorNote('{',FIRST_WORLD,peers,url),/complete/);
 assert.throws(()=>readVisitorNote('x'.repeat(4097),FIRST_WORLD,peers,url),/valid note/);
 assert.throws(()=>makeVisitorNote({...sample,note:'x'.repeat(281)},peers),/280/);
 assert.throws(()=>makeVisitorNote({...sample,note:'a\u202Eb'},peers),/plain-text/);
 assert.equal(read(makeVisitorNote({...sample,note:'<b>text only</b>'},peers)).note,'<b>text only</b>');
});

test('planet actions place shortcuts in the relevant panel instead of More',async()=>{
 const {readFile}=await import('node:fs/promises');
 const site=await readFile(new URL('../index.html',import.meta.url),'utf8');
 const panel=id=>site.match(new RegExp('<dialog id="'+id+'"[\\s\\S]*?</dialog>'))?.[0]??'';
 assert.match(panel('profile'),/id="public-link-open"[\s\S]*id="world-note-open"[\s\S]*id="own-avatar-library"/);
 assert.match(panel('profile-editor'),/data-open-avatar-library/);
 assert.match(panel('community'),/id="received-note-open"/);
 assert.match(panel('landmark-room'),/id="workshop-repository"[\s\S]*id="workshop-exhibit"[\s\S]*id="workshop-tools"[\s\S]*id="collaboration-desk-open"[\s\S]*data-open-visitor-notes="landmark"/);
 assert.doesNotMatch(site,/id="(?:visit-open|export-visit|visit-share|leave-mark)"/);
 assert.match(panel('my-profile'),/id="profile-share-open"/);
 assert.match(panel('profile'),/<details id="journey-places"[^>]*hidden>\s*<summary>World guide/);
 assert.doesNotMatch(site.slice(site.indexOf('<div class="world-actions"'),site.indexOf('<p class="world-status"')),/journey-places|data-find-worker/);
 assert.match(panel('community'),/id="seed-return"/);
 assert.doesNotMatch(site,/id="world-more"|id="share-character"/);
 assert.match(site,/<details id="world-workshop-tools"[\s\S]*id="local-crew-open"[\s\S]*id="creative-open"/);
});

test('work proposals preserve the exact published item, not just its workshop',()=>{
 const arthera=makeVisitorNote({...sample,work:{key:'arthera-site',url:'https://arthera.xyz/'}},peers);
 const aria=makeVisitorNote({...sample,work:{key:'aria-code',url:'https://github.com/artheras/aria-code'}},peers);
 assert.equal(arthera.version,2);
 assert.equal(read(arthera).work.exhibit.title,'Arthera');
 assert.equal(read(aria).work.exhibit.title,'Aria Code');
 assert.throws(()=>read({...aria,place:'doorstep'}),/published exhibit/);
 assert.throws(()=>read({...aria,work:{key:'aria-code',url:'https://example.org/'}}),/published exhibit/);
 assert.throws(()=>read({...aria,work:null}),/published exhibit/);
 assert.throws(()=>read({...aria,version:1}),/not an Orbfolk/);
 assert.throws(()=>read({...aria,to:peer.id,from:'',place:'doorstep'},peer),/published exhibit/);
});
test('community proposals resolve real selected works, including a building on plot zero',()=>{
 const link='https://www.youtube.com/watch?v=2cb5bYqj744';
 const world={...peer,world:{...peer.world,buildings:[{name:'Studio',plot:0,exhibit:{title:'Demo',description:'',url:link}},{name:'Empty',plot:1}]}};
 const work={key:'plot-0',url:link};
 const proposal=makeVisitorNote({to:world.id,place:'doorstep',note:'I can help edit the demo.',work},[world]);
 const got=readVisitorNote(JSON.stringify(proposal),world,[world],url);
 assert.equal(got.work.landmark,'Studio');
 assert.equal(got.work.exhibit.url,link);
 assert.throws(()=>makeVisitorNote({...proposal,work:{key:'plot-1',url:link}},[world]),/published exhibit/);
});
