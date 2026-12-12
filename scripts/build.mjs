import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {publishAssetRevision} from './site-assets.mjs';
import {fileURLToPath} from 'node:url';
import {join, resolve} from 'node:path';
import {parsePlanetPack,PLANET_PACK_MAX_BYTES} from '../src/registry.mjs';
import {FIRST_WORLD} from '../src/world-directory.js';
import {worldNameConflict,worldNameKey} from '../src/world-names.js';
import {makeSurface,planetFrame,surfaceDot} from '../src/particle-surface.js';
const founderName=FIRST_WORLD.world.name;
if(typeof founderName!=='string'||!worldNameKey(founderName)||founderName.length>46||founderName!==founderName.trim()||/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(founderName)){
 throw new Error('Founder world name must be plain text (up to 46 characters).');
}
const root = fileURLToPath(new URL('..', import.meta.url));
const input = join(root,'community/characters');
const files = (await readdir(input,{withFileTypes:true})).filter(f=>!f.name.startsWith('.'));
const seen = new Set(), characters = [];
for (const entry of files.sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
  if (!entry.isFile() || !entry.name.endsWith('.json')) throw new Error(entry.name+': only regular JSON files are accepted.');
  try {
    const raw = await readFile(join(input,entry.name));
    if(raw.length>PLANET_PACK_MAX_BYTES)throw new Error('Limit character files to 4 KiB.');
    const c=parsePlanetPack(raw.toString('utf8'),entry.name);
    if(seen.has(c.id))throw new Error('Duplicate character ID.');
    const duplicate=worldNameConflict(c.world.name,[FIRST_WORLD,...characters]);
    if(duplicate)throw new Error('World name already in the public directory: '+duplicate.world.name);
    seen.add(c.id);characters.push(c);
  } catch (e) { throw new Error(entry.name+': '+e.message); }
}
console.log('Validated '+characters.length+' community characters.');
if(!process.argv.includes('--check')){
  const dist=resolve(root,'dist');
  await rm(dist,{recursive:true,force:true});
  await mkdir(join(dist,'assets'),{recursive:true});
  const html=await readFile(join(root,'index.html'),'utf8');
  for(const file of ['world.css','world-data.js','profile-data.js','main.js','registry.mjs','world-zones.js','world-directory.js','landmark-state.js','landmark-route.js','planet-construction.js','building-blueprint.js','explorer-route.js','creative-workspace.js','bayes-viewer.js','particle-surface.js','planet-style.js','founder-world.js','world-names.js','walker-motion.js','particle-avatar.js','studio-explorer.js','avatar-library.js','resident-notes.js','surface-walk.js','surface-navigation.js','resident-walker.js','surface-crew.js','worker-gait.js','crew-action.js','workshop-handoff.js','workshop-source.js','workshop-crew.js','workshop-delivery.js','workshop-visual.js','workshop-validation.js','worker-stage.js','exhibit.js','collaboration-order.js','collaboration-desk.js','collaboration-release.js']) await cp(join(root,'src',file),join(dist,'assets',file));
  for(const file of ['bayes-2021.svg','essec.svg','arthera.svg','o-worlds.svg','github-mark.svg']) await cp(join(root,'src','assets',file),join(dist,'assets',file));
  const founderDir=join(root,'src','assets','founder'), builtFounder=join(dist,'assets','founder');
  await cp(founderDir,builtFounder,{recursive:true,filter:path=>!path.endsWith('.pvox')});
  const model=await readFile(join(founderDir,'particle.pvox'));
  await writeFile(join(builtFounder,'particle-mesh.mjs'),'export default '+JSON.stringify(model.toString('base64'))+';\n');
  await cp(join(root,'src','assets','avatar-library'),join(dist,'assets','avatar-library'),{recursive:true});
  const workshop=join(root,'src','assets','workshop'), builtWorkshop=join(dist,'assets','workshop');
  await cp(workshop,builtWorkshop,{recursive:true,filter:path=>!path.endsWith('.glb')});
  const crew=await readFile(join(workshop,'crew.glb'));
  await writeFile(join(builtWorkshop,'crew-model.mjs'),'export default '+JSON.stringify(crew.toString('base64'))+';\n');
  const globe=planetFrame(500,0,.376,true);
  const dots=makeSurface(6200).map((point,i)=>surfaceDot(point,globe,'orbit',globe.c,i)).filter(dot=>dot?.bucket>0);
  await writeFile(join(dist,'assets','particle-surface.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" fill="#fff">'+dots.map(dot=>'<circle cx="'+dot.x.toFixed(2)+'" cy="'+dot.y.toFixed(2)+'" r="'+(.36+.72*dot.weight).toFixed(2)+'" opacity="'+(dot.bucket/11).toFixed(2)+'"/>').join('')+'</svg>');
  await writeFile(join(dist,'assets','community.mjs'),'export default '+JSON.stringify(characters,null,2)+';\n');
  const revision=await publishAssetRevision(dist,html);
  console.log('Built dist/index.html with asset revision '+revision);
}
