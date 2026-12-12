import test from 'node:test';
import assert from 'node:assert/strict';
import {explorerParts,explorerFaces} from '../src/studio-explorer.js';

test('the world-studio explorer has two anchored boots and real depth',()=>{
 const model=explorerParts();
 const boots=model.filter(part=>part.y===0);
 assert.equal(boots.length,2);
 assert(boots.every(p=>p.d>p.w));
 assert(boots[0].x<0&&boots[1].x>0);
 assert.deepEqual(model,explorerParts({outfit:'not-an-outfit',skin:'not-a-skin'}));
});
test('quarter angle exposes a shaded side and editing traits changes actual geometry',()=>{
 const front=explorerFaces({},0),threeQuarter=explorerFaces({},.48);
 assert.equal(threeQuarter.length,front.length+explorerParts().length);
 assert(threeQuarter.every((f,i)=>!i||f.depth>=threeQuarter[i-1].depth));
 assert(explorerParts({hair:'bun',glasses:'round'}).length>explorerParts().length);
 assert.notDeepEqual(explorerFaces({outfit:'moss',skin:'deep'}),threeQuarter);
});

test('the planet renderer uses two independent contacts and honors a lifted foot',async()=>{
 const {planetExplorerGeometry}=await import('../src/studio-explorer.js');
 const {planetFrame}=await import('../src/particle-surface.js');
 const {pickSurface,ridgeForward}=await import('../src/surface-walk.js');
 const frame=planetFrame(500,0,.38,false,true);
 const point=pickSurface(frame,frame.c,frame.cy-frame.r*.76,{guided:false});
 const sample={point,forward:ridgeForward(frame,point,.40)};
 const a=planetExplorerGeometry(frame,sample,{hair:'crop'});
 assert.equal(a.support.length,2);
 assert.notDeepEqual(a.support[0],a.support[1]);
 assert(a.support.every(p=>Math.abs(Math.hypot(...p)-1)<1e-10));
 assert(a.faces.length>30&&a.faces.every(f=>Number.isFinite(f.depth)));
 const b=planetExplorerGeometry(frame,sample,{hair:'crop'},{feet:[{...sample,lift:2},sample],arm:.30,bob:.25});
 assert(Math.hypot(...b.support[0])>1);
 assert.deepEqual(a.support[1],b.support[1]);
 assert.notDeepEqual(a.faces,b.faces);
 const back=planetExplorerGeometry(frame,{point,forward:sample.forward.map(x=>-x)},{hair:'crop'});
 assert.notDeepEqual(a.faces,back.faces);
});
