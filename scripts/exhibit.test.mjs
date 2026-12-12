import test from 'node:test';
import assert from 'node:assert/strict';
import {exhibitSpec,exhibitSource,FEATURED_EXHIBIT,landmarkCopy} from '../src/exhibit.js';
import WorldData from '../src/world-data.js';
import {publicCharacter} from '../src/world-zones.js';
import {checkCharacter,communityWorld,parsePlanetPack} from '../src/registry.mjs';

test('featured works distinguish source and validate plain-text, bounded HTTPS links',()=>{
 assert.deepEqual(exhibitSpec(FEATURED_EXHIBIT),FEATURED_EXHIBIT);
 assert.equal(exhibitSource(FEATURED_EXHIBIT.url).kind,'GitHub project');
 assert.equal(exhibitSource('https://youtu.be/example').kind,'YouTube demo');
 assert.equal(exhibitSource('https://youtube.com.example.org/').kind,'Website');
 for(const url of ['','http://example.org','javascript:void(0)','//example.org','https://user:pw@example.org/','https://example.org:8000/','https://localhost','https://example.org/a b']){
   assert.equal(exhibitSpec({...FEATURED_EXHIBIT,url}),null);
 }
 assert.equal(exhibitSpec({...FEATURED_EXHIBIT,title:'<h1>'}),null);
 assert.equal(exhibitSpec({...FEATURED_EXHIBIT,description:'a'.repeat(141)}),null);
 assert.equal(exhibitSpec({...FEATURED_EXHIBIT,privateNotes:'remove'}),null);
});
const wid='abcdefghijkl', mid='mnopqrstuvwx', building={style:'gallery',colour:'sand',plot:0,floors:2,heading:0};
const w=WorldData.world({id:wid,name:'Example World',avatar:{name:'Builder'},marks:[{
 id:mid,worldId:wid,text:'Gallery',details:'Private building story',kind:'creation',building,exhibit:FEATURED_EXHIBIT
}]});
test('only work explicitly attached to a selected public building is exported',()=>{
 assert.deepEqual(w.marks[0].exhibit,FEATURED_EXHIBIT);
 assert.equal(publicCharacter(w,'example',{exhibitIds:[mid]}).world.buildings,undefined);
 assert.equal(publicCharacter(w,'example',{buildingIds:[mid]}).world.buildings[0].exhibit,undefined);
 const pack=publicCharacter(w,'example',{buildingIds:[mid],exhibitIds:[mid]});
 assert.doesNotMatch(JSON.stringify(pack),/Private building story/);
 const checked=parsePlanetPack(JSON.stringify(pack),'example.json');
 assert.deepEqual(communityWorld(checked).marks[0].exhibit,FEATURED_EXHIBIT);
 pack.world.buildings[0].exhibit.url='javascript:void(0)';
 assert.throws(()=>checkCharacter(pack),/valid HTTPS/);
});

test('image and YouTube previews normalize supported URLs without embedding websites',async()=>{
 const {screenshotUrl,youtubeVideoId,githubRepository}=await import('../src/exhibit.js');
 const gh='https://github.com/example/project/blob/main/docs/screen.png';
 const raw='https://raw.githubusercontent.com/example/project/main/docs/screen.png';
 assert.equal(screenshotUrl(gh),raw);
 assert.equal(screenshotUrl(raw),raw);
 assert.equal(exhibitSpec({...FEATURED_EXHIBIT,previewImage:gh}).previewImage,raw);
 for(const u of ['https://example.com/screen.png',raw+'?token=1','https://raw.githubusercontent.com/example/project/main/ui.svg'])
   assert.equal(screenshotUrl(u),'');
 assert.equal(youtubeVideoId('https://youtu.be/2cb5bYqj744?t=12'),'2cb5bYqj744');
 assert.equal(youtubeVideoId('https://www.youtube.com/watch?v=2cb5bYqj744'),'2cb5bYqj744');
 assert.equal(youtubeVideoId('https://www.youtube.com/shorts/2cb5bYqj744'),'2cb5bYqj744');
 assert.equal(youtubeVideoId('https://www.youtube.com/@arthera'),null);
 assert.equal(youtubeVideoId('https://youtube.com.example.org/watch?v=2cb5bYqj744'),null);
 assert.equal(githubRepository('https://github.com/Artheras/Aria-Code/'),'artheras/aria-code');
 assert.equal(githubRepository('https://github.com/artheras/aria-code/pull/1'),null);
});

test('loads only public repository stars; shares requests and never turns errors into zero',async()=>{
 const {createStarLookup}=await import('../src/exhibit.js');
 const used=[]; let time=0, response={ok:true,json:async()=>({private:false,full_name:'Artheras/Aria-Code',stargazers_count:0})};
 const stars=createStarLookup(async (url,options)=>{used.push({url,options});return response;},()=>time);
 assert.deepEqual(await Promise.all([stars(FEATURED_EXHIBIT.url),stars(FEATURED_EXHIBIT.url)]),[0,0]);
 assert.equal(used.length,1);
 assert.equal(used[0].url,'https://api.github.com/repos/artheras/aria-code');
 assert.equal(used[0].options.credentials,'omit');
 assert.equal(await stars('https://example.org/'),null);
 assert.equal(used.length,1);
 time=301000;response={ok:false,status:403};
 assert.equal(await stars(FEATURED_EXHIBIT.url),null);
 assert.equal(await stars(FEATURED_EXHIBIT.url),null);
 assert.equal(used.length,2);
 time+=46000;response={ok:true,json:async()=>({private:false,full_name:'different/repo',stargazers_count:500})};
 assert.equal(await stars(FEATURED_EXHIBIT.url),null);
 assert.equal(used.length,3);
});

test('an authored screenshot persists but travels only with the expressly selected work',()=>{
 const previewImage='https://raw.githubusercontent.com/example/project/main/screenshot.webp';
 const draft=WorldData.world({...w,marks:[{...w.marks[0],exhibit:{...FEATURED_EXHIBIT,previewImage}}]});
 assert.equal(draft.marks[0].exhibit.previewImage,previewImage);
 assert.doesNotMatch(JSON.stringify(publicCharacter(draft,'example',{buildingIds:[mid]})),/screenshot/);
 const exported=publicCharacter(draft,'example',{buildingIds:[mid],exhibitIds:[mid]});
 assert.equal(communityWorld(checkCharacter(exported)).marks[0].exhibit.previewImage,previewImage);
});

test('labels public X posts without treating other profiles or domains as posts',()=>{
 assert.equal(exhibitSource('https://x.com/Orbfolk/status/1234').action,'View post on X');
 assert.equal(exhibitSource('https://x.com/Orbfolk').kind,'Website');
 assert.equal(exhibitSource('https://x.com.example.org/Orbfolk/status/1234').kind,'Website');
});

test('landmark card edits can keep a private story separately from a verified public work link',()=>{
 const note='Met my cofounder in this room.';
 assert.deepEqual(landmarkCopy(' '+note+' ',{}),{details:note,exhibit:null});
 assert.equal(landmarkCopy(note,{title:'Demo',url:'https://example.org/demo'}).exhibit.url,'https://example.org/demo');
 assert.throws(()=>landmarkCopy(note,{url:'javascript:void(0)',title:'Demo'}),/HTTPS/);
 assert.throws(()=>landmarkCopy(note,{url:'https://example.org/'}),/work title/);
});
