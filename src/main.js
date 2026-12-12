import {paintStudioExplorer,paintPlanetExplorer} from './studio-explorer.js';
import {mountCollaborationDesk} from './collaboration-desk.js';
import {exhibitSpec,paintExhibit,landmarkCopy,ARTHERA_WEBSITE,FEATURED_EXHIBIT} from './exhibit.js';
import {BUILD_KITS,buildingBlueprint,parseBuildingBlueprint} from './building-blueprint.js';
import {crewAction,crewMember,crewTask,CREW_LIMIT} from './crew-action.js';
import {mountSurfaceCrew,CREW_STATIONS} from './surface-crew.js';
import {initWorkshopCrew} from './workshop-crew.js';
import {TASK_ROLES,TASK_TOOLS} from './workshop-delivery.js';
import {rememberSurface,returnToSurface,terrainFoundation,drawCampusOnTerrain,sphericalLandmarkGeometry,paintSphericalLandmark,landmarkGarden,paintLandmarkGarden,adjacentGardenTargets} from './landmark-state.js';
import {LANDMARKS,CHAPTER_LANDMARKS,publicLandmarkAt,publicLandmarkLink,workshopBrief} from './landmark-route.js';
import {bayesViewer} from './bayes-viewer.js';
import {ZONES,CAPACITY,surfaceItems,pageItems,appearance,publicCharacter} from './world-zones.js';
import {FIRST_WORLD,WORLD_FLOWS,directoryPage,findPublicWorlds,publicWorldAt,publicWorldLink,discoveryVisibility,directoryWorldId,readWorldFollowing} from './world-directory.js';
import {PROPOSAL_LIMIT,makeWorkspace,planMoves,undoMoves} from './creative-workspace.js';
import {routeSpec,routeLane,routeX,arrivalFrame} from './explorer-route.js';
import WorldData from './world-data.js';
import {BACKUP_LIMIT,localProfile,updateProfile,profileBackup,restoreProfileBackup,findPublicProfileDraft} from './profile-data.js';
import {STARTER_BUILDINGS,PLOTS,buildingSpec,occupant,customSite,worldPoint,projectedSite,PLOT_MAP_POINTS,snapPlot} from './planet-construction.js';
import community from './community.mjs';
import {parsePlanetPack,communityWorld,PLANET_PACK_MAX_BYTES,publishedPack,packSubmissionTarget} from './registry.mjs';
import {worldNameConflict,worldNameKey} from './world-names.js';
import {DEFAULT_EXPLORER_SCALE,explorerProfileEnabled,HOST_WALK,hostArmArt,hostHeading,hostLegArt,publicWalker,surfaceStride,welcomeRimPose} from './walker-motion.js';
import {createParticleAvatar} from './particle-avatar.js';
import {mountResidentNotes,publishedWork} from './resident-notes.js';
import {pickSurface,ridgeForward,distanceOnWalk,sampleSurfaceWalk,projectSurfacePose,surfaceAtDistance,residentPose} from './surface-walk.js';
import {buildingFootprints,founderFootprints,doorOnGround,idleJourney,insideFootprint,makeResidentJourney,residentLeg} from './surface-navigation.js';
import {makeSurface,planetFrame,surfaceDot,paintStyle,clampOrbitTilt,dragOrbit} from './particle-surface.js';
import {auroraStyle,planetPresets,legacyPlanetStyle,planetStyle,importPlanetStyle,sameStyle,styleBrief} from './planet-style.js';
(() => {
 const asset=path=>new URL(path,import.meta.url).href;
 const canvas=document.getElementById('sphere'), canvasCtx=canvas.getContext('2d');
 const viewport=canvas.closest('.planet'), exhibitPins=new Map();
 viewport.addEventListener('scroll',()=>{ if(viewport.scrollTop)viewport.scrollTop=0; });
 if(!canvasCtx)return;
 const by=id=>document.getElementById(id), ctx=canvasCtx;
 const flowerWork=publishedWork(FIRST_WORLD,'aria-code');
 const surfaceTeam=mountSurfaceCrew(viewport,selectSurfaceWorker);
 const residentArt=by('resident-walker');
 let selectedSurfaceWorker=null,crewDelivery=null,crewRunVersion=0,crewCardKey='';
 const faces=[
  {tag:'2022 · London',title:'Bayes Business School',copy:'I started studying Business with Finance.',rgb:[255,255,255]},
  {tag:'2024 · France',title:'ESSEC · Global BBA',copy:'I studied on the Global BBA programme during my exchange year.',rgb:[255,255,255]},
  {tag:'Orbfolk · Project journal',title:'A profile you can walk through',copy:'Orbfolk began with a white planet and a little walker.',rgb:[255,255,255]},
  {tag:'December 2025 · A new direction',title:'I named the project Arthera.',copy:'I left university to focus on building it.',rgb:[255,255,255]}
 ];
 const seedFaces=faces.slice();
 const TAU=2*Math.PI, unit=TAU/faces.length, norm=i=>(i%faces.length+faces.length)%faces.length;
 let welcomeTime=0;
 let turn=0, tilt=.376, phase=0, displayed=-1, size=0, last=0, grab=null, frame=0, resumeAt=0;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const canHover=matchMedia('(hover: hover)');
 let spinning=!motion.matches, walkSession=null, started=false;
 let particleAvatar=null, particleAvatarRequested=false;
 let founderWalk=null, founderGround=null, founderBackdrop=null, lastGroundTap=null;
 let ownWalk=null,ownGround=null,idleTimer=0,idleDepth='in';
 const walkingOwn=()=>Boolean(!walkSession&&ownWalk&&ownWalk.elapsed<ownWalk.journey.duration);
 const ownFootprints=()=>buildingFootprints(active?.marks);
 const walkingFounder=()=>Boolean(founderWalk&&founderWalk.elapsed<founderWalk.journey.duration);
 const founderLots=founderFootprints();
 let surfaceSamples=[], surfaceSeed=0;
 const particleBins=Array.from({length:36},()=>[]);
 function show(index,explicit=false){
   const f=faces[index];
   if(index!==displayed){
     displayed=index;
     if(active){ zonePage=0; drawDistrict(index); }
     by('tag').textContent=f.tag;by('headline').textContent=f.title;by('copy').textContent=f.copy;
     const id=mode==='seed'?CHAPTER_LANDMARKS[index]:null;
     by('journey-enter').hidden=!id;
     if(id){by('journey-enter').dataset.landmark=id;by('journey-enter').textContent='Enter '+LANDMARKS[id].label;}
     else delete by('journey-enter').dataset.landmark;
     by('face').classList.remove('change'); void by('face').offsetWidth;
     if(!motion.matches)by('face').classList.add('change');
   }
   if(explicit)by('spoken').textContent=f.tag+'. '+f.title;
 }
 function colorValue(){
   const f=turn/unit, n=Math.floor(f), t=f-n, a=faces[norm(n)].rgb,b=faces[norm(n+1)].rgb;
   return a.map((x,i)=>Math.round(x+(b[i]-x)*t));
 }
 function livePlanetFrame(){
   return planetFrame(size,turn,tilt,!started,started&&(mode==='seed'||mode==='own'));
 }
 function draw(){
   if(!size)return;
   const globe=livePlanetFrame();
   const {c,r,project:proj,ridgeY}=globe;
   surfaceTeam.draw(globe,size,w=>started&&visibleWorker(w),motion.matches);
   if(selectedSurfaceWorker)paintSurfaceWorker();
   const hostMode=publicWalker(started,mode)==='host';
   const walkingPace=hostMode?.31:.52;
   const angle=q=>.45*Math.sin(q*walkingPace-.46);
   const onRidge=q=>c+r*.94*Math.sin(angle(q));
   const hit=by('avatar-hit');
   const tint=colorValue().map(v=>Math.round(v+(255-v)*.25)).join(',');
   ctx.clearRect(0,0,size,size);
   const freezeBackdrop=hostMode&&founderWalk&&!active?.style&&!spinning&&!grab;
   const backdropReady=freezeBackdrop&&founderBackdrop?.turn===turn&&founderBackdrop?.tilt===tilt&&founderBackdrop.canvas.width===canvas.width;
   if(backdropReady){
     ctx.drawImage(founderBackdrop.canvas,0,0,size,size);
   }else if(active?.style){
     if(surfaceSeed!==active.style.seed){surfaceSeed=active.style.seed;surfaceSamples=makeSurface(surfaceSamples.length,surfaceSeed);}
     paintStyle(ctx,surfaceSamples,globe,active.style,{phase:turn,rule:active.rule,target:onRidge(phase),bins:particleBins});
   }else{
   if(surfaceSeed!==0){surfaceSeed=0;surfaceSamples=makeSurface(surfaceSamples.length);}
   const scale=Math.max(.78,Math.min(1.38,size/740));
   for(const bin of particleBins)bin.length=0;
   const rule=active?.rule, target=onRidge(phase);
   for(let i=0;i<surfaceSamples.length;i++){
     const dot=surfaceDot(surfaceSamples[i],globe,rule,target,i);
     if(dot&&dot.bucket>0)particleBins[dot.bucket].push(dot.x,dot.y,(.48+dot.weight*.93)*scale);
   }
   for(let shade=1;shade<particleBins.length;shade++){
     const bin=particleBins[shade];
     ctx.beginPath();
     for(let i=0;i<bin.length;i+=3){const d=bin[i+2];ctx.moveTo(bin[i]+d,bin[i+1]);ctx.arc(bin[i],bin[i+1],d,0,TAU);}
     ctx.fillStyle='rgba('+tint+','+(shade/11)+')';ctx.fill();
   }
   }
   if(freezeBackdrop&&!backdropReady){
     const backdrop=founderBackdrop?.canvas??document.createElement('canvas');
     backdrop.width=canvas.width;backdrop.height=canvas.height;
     backdrop.getContext('2d').drawImage(canvas,0,0);
     founderBackdrop={canvas:backdrop,turn,tilt};
   }
   const items = active ? surface : [];
   if(items.length){
     ctx.strokeStyle='#fff1ce';ctx.fillStyle='#fff1ce';ctx.lineWidth=Math.max(1,size*.0018);
     for(let i=0;i<items.length;i++){
       if(items[i].building)continue;
       const h=.64+i*.125,u=Math.PI/2-turn+(i-1)*.47,st=Math.sin(h);
       const [x,y,z]=proj(st*Math.cos(u),-Math.cos(h),st*Math.sin(u));if(z<-.05)continue;
       const q=Math.max(3,size*.009);
       ctx.beginPath();
       if(items[i].shape==='keepsake'){ctx.moveTo(x,y-q);ctx.lineTo(x+q,y);ctx.lineTo(x,y+q);ctx.lineTo(x-q,y);ctx.closePath();ctx.stroke();}
       else if(items[i].shape==='constellation'){for(const a of [-1,0,1]){ctx.moveTo(x+a*q+1.2,y-Math.abs(a)*q*.55);ctx.arc(x+a*q,y-Math.abs(a)*q*.55,1.2,0,TAU);}ctx.fill();}
       else{ctx.arc(x,y,q*.70,0,TAU);ctx.stroke();ctx.beginPath();ctx.arc(x,y,Math.max(1.3,q*.26),0,TAU);ctx.fill();}
     }
   }
   const candidates=mode==='seed'
     ?Object.entries(STARTER_BUILDINGS).map(([id,site])=>({id,site}))
     :(walkSession?.previewMarks??active?.marks)?.filter(m=>m.building&&!m.archived).map(m=>({id:m.id,site:customSite(m.building),building:m.building}))??[];
   const visible=candidates.map(c=>({...c,view:projectedSite(c.site,proj,size,turn)})).filter(c=>c.view);
   const painted=[];
   const privateLots=mode==='own'&&!walkSession;
   let lane=null,flower=null;
   for(const c of (started?visible:[]).sort((a,b)=>Number(b.id===walkSession?.target)-Number(a.id===walkSession?.target)||b.view.depth-a.view.depth)){
     const {x}=c.view;
     if(painted.some(p=>Math.abs(p.view.x-x)<size*.106)||painted.length>=(mode==='seed'?2:3))continue;
     const mesh=mode==='seed'?sphericalLandmarkGeometry(globe,c.site,c.id):null;
     if(mesh){
       if(mesh.bounds.top<0||mesh.bounds.bottom>size/2-2)continue;
       paintSphericalLandmark(ctx,mesh);painted.push(c);
       const work=c.id==='arthera'?flowerWork:null;
       const garden=landmarkGarden(globe,c.site,c.id,work);
       paintLandmarkGarden(ctx,{strokes:garden.strokes},r*.027);
       if(garden.flower)flower=garden.flower;
       c.pinPoint=mesh.hit;
       const pin=landmarkPins.get(c.id);
       if(pin){
         pin.style.left=(100*mesh.hit.left/size).toFixed(2)+'%';
         pin.style.top=(200*mesh.hit.top/size).toFixed(2)+'%';
       }
       continue;
     }
     // On an owned planet the deck follows the plotted surface instead of
     // sliding along the silhouette as the planet rotates.
     const floorAt=privateLots
       ?px=>c.view.y+ridgeY(px)-ridgeY(x)
       :ridgeY;
     const foundation=terrainFoundation({ground:{x}},size,floorAt,(c.building?.style==='tower'?.72:.86)*c.view.faceWidth);
     if(!foundation)continue;
     const hit=drawCampusOnTerrain(ctx,foundation,c.id,{...c.view,building:c.building,privateDoor:privateLots});
     if(c.id===walkSession?.target)lane=routeLane(x,size,foundation.width);
     painted.push(c);
     const pin=landmarkPins.get(c.id)??exhibitPins.get(c.id);
     if(!pin)continue;
     c.pin=pin;c.pinTop=hit.top;
     pin.style.left=(100*hit.left/size).toFixed(2)+'%';pin.style.top=(200*hit.top/size).toFixed(2)+'%';
   }
   for(const [id,pin] of landmarkPins)pin.hidden=!started||!painted.some(c=>c.id===id);
   for(const [id,pin] of exhibitPins)pin.hidden=!started||!painted.some(c=>c.id===id);
   if(mode==='seed'){
     const primary=painted.reduce((a,b)=>!a||Math.abs(b.view.x-size/2)<Math.abs(a.view.x-size/2)?b:a,null);
     show(primary?CHAPTER_LANDMARKS.indexOf(primary.id):norm(Math.floor(turn/unit)));
     for(const [id,pin] of landmarkPins)pin.dataset.current=String(primary?.id===id);
     if(!primary)by('journey-enter').hidden=true;
     else by('journey-enter').hidden=false;
   }
   const walking=lane&&walkSession?arrivalFrame(walkSession.elapsed,walkSession.speed,walkSession.arrival):null;
   const walkTime=walking?walking.seconds:phase, gait=1.72,hold=.63;
   const gaitSpeed=walking?({slow:1,steady:1.23,quick:1.48}[walkSession.speed]):1;
   const xAt=q=>walking?routeX(lane,q,walkSession.speed):onRidge(q);
   const walkerX=xAt(walkTime);
   const heading=hostMode?hostHeading(phase*walkingPace-.46):null;
   const facing=walking?lane.facing:(heading?.facing??(Math.cos(phase*walkingPace-.46)<0?-1:1));
   const arc=walking?0:angle(phase);
   const metric=500/size, bodyY=ridgeY(walkerX);
   hit.style.left=(100*walkerX/size).toFixed(2)+'%';
   function foot(offset){
     if(walking?.done)return {x:walkerX+(offset===0?2.5:-2.5)/metric,lift:0};
     const scale=gait*gaitSpeed,at=walkTime*scale+offset,base=Math.floor(at),part=at-base;
     const contact=(base-offset+hold*.48)/scale,free=Math.max(0,(part-hold)/(1-hold)),blend=free*free*(3-2*free);
     const a=xAt(contact),b=xAt(contact+1/scale);
     return {x:a+(b-a)*blend,lift:Math.sin(free*Math.PI)*size*.010};
   }
   const front=foot(0),back=foot(.5);
   const role=publicWalker(started,mode), art=by('trail-explorer'), host=by('host-explorer'), image=by('host-artwork');
   art.toggleAttribute('hidden',role!=='default');
   if(hostMode&&!particleAvatarRequested){
     particleAvatarRequested=true;
     createParticleAvatar(asset('./founder/particle-mesh.mjs'),()=>draw()).then(avatar=>{particleAvatar=avatar;draw();}).catch(error=>console.warn("Particle 3D unavailable; using the illustrated explorer.",error));
   }
   const freeResident=started&&mode==='own'&&!walking;
   by('walker-position').toggleAttribute('hidden',role!=='community'||freeResident);
   if(hostMode)host.dataset.pose=heading.view;
   const sprite=role==='host'?asset('./founder/xindi-'+(heading.view==='front'?'front':'three-quarter')+'.svg'):null;
   for(const layer of [image,by('host-torso')]){
     if(sprite&&layer.getAttribute('href')!==sprite)layer.setAttribute('href',sprite);
     if(!sprite&&layer.hasAttribute('href'))layer.removeAttribute('href');
   }
   const hostGait=hostMode?surfaceStride(walkTime,xAt,size,{...HOST_WALK,staticPose:motion.matches||Boolean(walking?.done)}):null;
   if(role==='default'){
     drawWelcomeWalker(art,globe);
   }else if(role==='host'){
     const gait=surfaceStride(walkTime,xAt,size,{...(hostMode?HOST_WALK:{}),staticPose:motion.matches||heading?.view==='front'});
     host.setAttribute('transform','translate('+(walkerX*metric).toFixed(2)+' '+(bodyY*metric).toFixed(2)+')');
     by('host-figure').setAttribute('transform','scale('+facing+' 1)');
       for(const [id,hip,step] of [['back',24,gait.back],['front',32,gait.front]]){
         const dx=28+(step.x-walkerX)*metric*facing/.6;
         const dy=78+(ridgeY(step.x)-bodyY-step.lift)*metric/.6-3;
         const pixels=hostLegArt({x:hip,y:55},{x:dx,y:dy},step.pitch);
         by('host-'+id).setAttribute('d',pixels.leg);
         by('host-'+id+'-shoe').setAttribute('d',pixels.foot);
         by('host-'+id+'-sole').setAttribute('d',pixels.sole);
       }
       const arm=hostArmArt({x:36,y:42},gait.arm*.45), rear=hostArmArt({x:19,y:43},gait.arm*.45,true);
       by('host-arm').setAttribute('d',arm.forearm);by('host-sleeve').setAttribute('d',arm.sleeve);
       by('host-rear-arm').setAttribute('d',rear.forearm);by('host-rear-sleeve').setAttribute('d',rear.sleeve);
   }
   if(walking){
     ctx.beginPath();for(let i=0;i<=25;i++){const x=lane.start+(lane.end-lane.start)*i/25,y=ridgeY(x);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
     ctx.setLineDash([3,5]);ctx.lineWidth=1.4;ctx.strokeStyle='#f0d5a6';ctx.stroke();ctx.setLineDash([]);
     ctx.beginPath();ctx.arc(lane.end,ridgeY(lane.end),Math.max(2,size*.005),0,TAU);ctx.fillStyle='#f0d5a6';ctx.fill();
   }

   let painted3D=false, tracked=null;
   const realPath=hostMode&&particleAvatar;
   if(realPath){
     if(!founderGround)founderGround=spawnGround(globe,founderLots);
     const leg=founderWalk&&residentLeg(founderWalk.journey,founderWalk.elapsed);
     const sample=leg?sampleSurfaceWalk(leg.plan,leg.elapsed):founderGround;
     const pose=projectSurfacePose(globe,sample);
     founderGround=sample;tracked=pose;
     if(walkingFounder()&&!founderWalk.idle){
       const goal=proj(...founderWalk.journey.goal);
       if(goal[2]>0){
         ctx.beginPath();ctx.arc(goal[0],goal[1],Math.max(3.5,size*.0062),0,TAU);
         ctx.strokeStyle='#f1dbad';ctx.lineWidth=1;ctx.stroke();
       }
     }
     if(pose.depth>=-.015){
       const stride=sample.moving&&leg?surfaceStride(leg.elapsed,q=>distanceOnWalk(leg.plan,q),size,
         {rate:1.92,hold:.64,lift:.0038}):null;
       const angularScale=r*metric/20.7;
       const gaitStep=step=>step?[(step.x-sample.distance)*angularScale,step.lift*metric/20.7]:[0,0];
       painted3D=particleAvatar.paint(ctx,{x:pose.x,y:pose.y,heading:0,basis:pose.basis,
        stepA:gaitStep(stride?.front),stepB:gaitStep(stride?.back),swing:(stride?.arm??0)*.013,staticPose:!sample.moving,metric});
     }
   }
   const ownPose=freeResident?drawOwnWalker(globe,ctx):null;
   residentArt.toggleAttribute('hidden',!ownPose?.visible);
   if(!ownPose)delete residentArt.dataset.renderer;
   const occluded=Boolean(tracked&&tracked.depth<-.015)||Boolean(ownPose&&!ownPose.visible);
   host.toggleAttribute('hidden',role!=='host'||painted3D||occluded);
   host.dataset.renderer=role==='host'?(occluded?'behind-surface':painted3D?'voxel-3d':'svg-fallback'):'inactive';
   host.dataset.walk=realPath?(walkingFounder()?'walking':'idle'):'ridge';
   host.dataset.intent=walkingFounder()?(founderWalk.idle?'wander':'chosen'):'rest';
   if(tracked)host.dataset.surfaceDepth=tracked.depth.toFixed(4);
   else delete host.dataset.surfaceDepth;
   hit.hidden=!explorerProfileEnabled(started,mode)||occluded;
   if(ownPose){
     hit.style.left=(ownPose.center[0]/5).toFixed(2)+'%';
     hit.style.top=(ownPose.center[1]*.4).toFixed(2)+'%';
     // When parked in front of an entrance, keep the building's center tap
     // outside the resident's 46px touch target without shrinking either.
     if(!occluded){
       const [x,y]=ownPose.center.map(v=>v*size/500);
       for(const {pin,pinTop,view} of painted){
         if(!pin||Math.abs(x-view.x)>=25||Math.abs(y-pinTop)>=25)continue;
         const above=y-26;
         if(above>=22)pin.style.top=(200*above/size).toFixed(2)+'%';
         else{
           const side=view.x<=x?-1:1;
           const left=Math.min(size-25,Math.max(25,x+side*26));
           pin.style.left=(100*left/size).toFixed(2)+'%';
         }
       }
     }
   }else if(tracked&&painted3D){
     const torso=size*.044;
     hit.style.left=(100*(tracked.x+tracked.up[0]*torso)/size).toFixed(2)+'%';
     hit.style.top=(200*(tracked.y-tracked.up[2]*torso)/size).toFixed(2)+'%';
   }else hit.style.top=(200*(bodyY-size*(role==='host'?.045:.040))/size).toFixed(2)+'%';
   hit.style.setProperty('--hit-height',role==='host'?(size*.102).toFixed(1)+'px':'46px');
   hit.style.setProperty('--hit-width',role==='host'?(size*.068).toFixed(1)+'px':'46px');
   const blossom=by('work-flower'), edge=22.5;
   const doorPoint=painted.find(({id})=>id==='arthera')?.pinPoint;
   const targets=adjacentGardenTargets(flower,doorPoint);
   const fits=p=>p.x>=edge&&p.x<=size-edge&&p.y>=edge&&p.y<=size/2-edge;
   const overlaps=(a,b,w,h)=>Math.abs(a.x-b.x)<w&&Math.abs(a.y-b.y)<h;
   const safeFlower=targets&&fits(targets.flower)&&fits(targets.door)&&
     !painted.some(({id,pinPoint:p})=>id!=='arthera'&&p&&overlaps(targets.flower,{x:p.left,y:p.top},69,44))&&
     !(tracked&&!occluded&&overlaps(targets.flower,{x:tracked.x,y:tracked.y},39,44))&&
     !surfaceTeam.workers.some(w=>visibleWorker(w)&&!w.el.hidden&&overlaps(targets.flower,{
       x:parseFloat(w.el.style.left)*size/100,y:parseFloat(w.el.style.top)*size/200-22
     },44,44));
   blossom.hidden=!safeFlower;
   if(safeFlower){
     paintLandmarkGarden(ctx,{strokes:[],flower},r*.027);
     const door=landmarkPins.get('arthera');
     door.style.left=(targets.door.x*100/size).toFixed(2)+'%';
     door.style.top=(targets.door.y*200/size).toFixed(2)+'%';
     blossom.style.left=(targets.flower.x*100/size).toFixed(2)+'%';
     blossom.style.top=(targets.flower.y*200/size).toFixed(2)+'%';
     blossom.style.setProperty('--bloom-x',(flower.x-targets.flower.x).toFixed(2)+'px');
     blossom.style.setProperty('--bloom-y',(flower.y-targets.flower.y).toFixed(2)+'px');
   }
   const stride=walking?.done?0:Math.sin(walkTime*gait*gaitSpeed*Math.PI*2);
   const bodyOffset=.75*Math.abs(stride);
   by("walker-position").setAttribute("transform",
     "translate("+(walkerX*metric).toFixed(2)+" "+(bodyY*metric-bodyOffset).toFixed(2)+") rotate("+(arc*180/Math.PI).toFixed(1)+")");
   by("walker-face").setAttribute("transform",facing<0?"scale(-1 1)":"scale(1 1)");
   for(const [id,hip,step] of [["stride-front",2,front],["stride-back",-2,back]]){
     const dx=(step.x-walkerX)*metric,dy=(ridgeY(step.x)-bodyY-step.lift)*metric+bodyOffset;
     const fx=(dx*Math.cos(arc)+dy*Math.sin(arc))*facing;
     const fy=-dx*Math.sin(arc)+dy*Math.cos(arc);
     const kx=(fx+hip)/2+2.1, ky=(fy-14)/2-.5;
     by(id).setAttribute("d",
       "M"+hip+" -14 Q"+(kx+2).toFixed(2)+" "+(ky-1.1).toFixed(2)+" "+kx.toFixed(2)+" "+ky.toFixed(2)+
       " L"+fx.toFixed(2)+" "+fy.toFixed(2)+" l2.6 -.3");
   }
   by("swing-arm").setAttribute("transform","rotate("+(-(walking?.arm??0)-stride*15).toFixed(1)+" 4 -23)");
 }
 function spawnGround(globe,obstacles){
   const starts=[[-.1,-.81],[.32,-.78],[-.40,-.66],[.36,-.58],[0,-.46],[0,-.3]];
   const spots=starts.map(([u,v])=>pickSurface(globe,globe.c+globe.r*u,globe.cy+globe.r*v,{guided:false}));
   const point=spots.find(p=>!insideFootprint(p,obstacles)&&!doorOnGround(p,obstacles))??spots[0];
   return {point,forward:ridgeForward(globe,point,.84)};
 }
 function drawOwnWalker(globe,ctx){
   if(!ownGround)ownGround=spawnGround(globe,ownFootprints());
   const {plan,elapsed}=(ownWalk&&residentLeg(ownWalk.journey,ownWalk.elapsed))??{};
   if(plan)ownGround=sampleSurfaceWalk(plan,elapsed);
   const visible=(()=>{const [x,y,z]=globe.project(...ownGround.point);return z>=0&&y>=0&&y<=viewport.clientHeight&&x>=0&&x<=size;})();
   let feet=[],arm=0,bob=0;
   if(plan&&ownGround.moving){
     const gait=surfaceStride(elapsed,q=>distanceOnWalk(plan,q),500,{rate:2.35,hold:.64,lift:.0048});
     const blend=Math.min(1,Math.max(0,(elapsed-plan.pivot)*5),Math.max(0,(plan.duration-elapsed)*5));
     feet=[gait.back,gait.front].map(foot=>({...surfaceAtDistance(plan,foot.x),lift:foot.lift*blend}));
     arm=gait.arm*.143*blend;
     bob=(1-Math.cos((elapsed-plan.pivot)*2.35*TAU*2))*.34*blend;
   }
   const pose=residentPose(globe,ownGround,{feet,arm,bob});
   const center=pose.shoulders[0].map((v,i)=>(v+pose.shoulders[1][i])/2*.65+pose.head[i]*.35);
   residentArt.dataset.walk=walkingOwn()?'walking':'idle';
   residentArt.dataset.renderer=visible?'voxel-3d':'behind-surface';
   residentArt.dataset.surfaceX=pose.ground[0].toFixed(3);
   residentArt.dataset.surfaceY=pose.ground[1].toFixed(3);
   residentArt.dataset.surfaceDepth=pose.ground[2].toFixed(4);
   residentArt.dataset.intent=walkingOwn()?(ownWalk.idle?'wander':'chosen'):'rest';
   if(walkingOwn()&&ownGround.moving)residentArt.dataset.direction=pose.forwardDepth>.20?'toward':pose.forwardDepth<-.20?'away':'across';
   else delete residentArt.dataset.direction;
   if(visible){
     const look=appearance(active.avatar.appearance);
     paintPlanetExplorer(ctx,globe,ownGround,{...look,outfit:active.avatar.outfit},{feet,arm,bob});
   }
   if(ownWalk&&!ownWalk.idle&&walkingOwn()){
     const [x,y,depth]=globe.project(...ownWalk.journey.goal);
     if(depth>=0&&y<=viewport.clientHeight){
       ctx.beginPath();ctx.arc(x,y,Math.max(2.8,size*.0046),0,TAU);
       ctx.lineWidth=1;ctx.strokeStyle=ownWalk.door?'#f1dbad':'#fff9';ctx.stroke();
     }
   }
   return {visible,center};
 }
 function drawWelcomeWalker(art,globe){
   const pose=welcomeRimPose(welcomeTime,globe,motion.matches);
   art.setAttribute('transform','translate('+pose.x.toFixed(2)+' '+pose.y.toFixed(2)+') rotate('+pose.rotation.toFixed(2)+') scale('+DEFAULT_EXPLORER_SCALE+')');
   art.setAttribute('opacity',pose.alpha.toFixed(3));
   const path=(id,points)=>by('trail-'+id).setAttribute('d',points.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' '));
   const head=by('trail-head');head.setAttribute('cx',pose.head.x.toFixed(2));head.setAttribute('cy',pose.head.y.toFixed(2));
   path('body',[pose.shoulder,pose.hip]);
   path('front',[pose.front.anchor,pose.front.knee,pose.front.ankle]);
   path('back',[pose.back.anchor,pose.back.knee,pose.back.ankle]);
   path('arm',pose.arm);path('rear-arm',pose.rearArm);
 }
 function resize(){
   size=canvas.clientWidth;
   if(!size)return;
   const count=size<470?5200:size<760?9600:13200;
   if(surfaceSamples.length!==count)surfaceSamples=makeSurface(count,surfaceSeed);
   const d=Math.min(devicePixelRatio||1,1.8);
   canvas.width=Math.round(size*d);canvas.height=Math.round(size*d);
   ctx.setTransform(d,0,0,d,0,0);draw();
 }
 function visibleWorker(w){return mode==='seed'?!w.worldId:mode==='own'&&Boolean(owned)&&w.worldId===owned.id;}
 function crewInMotion(){return started&&!document.hidden&&surfaceTeam.workers.some(w=>visibleWorker(w)&&(!motion.matches||w.state==='heading'));}
 function tick(){
   const now=performance.now();
   const elapsed=last?Math.max(0,(now-last)/1000):0, dt=Math.min(.1,elapsed);last=now;
   if(!started&&!motion.matches&&!document.hidden)welcomeTime+=Math.min(.15,elapsed);
   if(spinning&&!(walkingOwn()&&ownWalk.idle)&&!(walkingFounder()&&founderWalk.idle)&&!grab&&!document.hidden&&!document.querySelector('dialog[open]')&&!avatarHover&&!by('work-flower').matches(':hover')&&![...landmarkPins.values(),...exhibitPins.values()].some(pin=>!pin.hidden&&pin.matches(':hover'))&&![by('avatar-hit'),by('journey-enter'),by('work-flower'),...landmarkPins.values(),...exhibitPins.values()].includes(document.activeElement)&&now>=resumeAt){
     const ramp=resumeAt?Math.min(1,(now-resumeAt)/480):1;
     const eased=ramp*ramp*(3-2*ramp);
     turn+=dt*unit/7.5*eased*(active?.style?.speed??1);phase+=dt*.68*eased;
   }
   if(walkSession&&!walkSession.done&&!document.hidden&&!document.querySelector('dialog[open]')){
     walkSession.elapsed+=dt;
     if(arrivalFrame(walkSession.elapsed,walkSession.speed,walkSession.arrival).complete)finishWalk();
   }
   if(walkingFounder()&&!grab&&!document.hidden&&!document.querySelector('dialog[open]')){
     founderWalk.elapsed=Math.min(founderWalk.journey.duration,founderWalk.elapsed+Math.min(.12,elapsed));
     if(!walkingFounder()){
       if(!founderWalk.idle)by('spoken').textContent='Explorer has arrived.';
       if(founderWalk.idle&&spinning)resumeAt=now+450;
       scheduleIdle();
     }
   }
   if(walkingOwn()&&!grab&&!document.hidden&&!document.querySelector('dialog[open]')){
     ownWalk.elapsed=Math.min(ownWalk.journey.duration,ownWalk.elapsed+Math.min(.12,elapsed));
     if(!walkingOwn()){
       if(!ownWalk.idle)by('spoken').textContent=ownWalk.door?'Explorer reached the entrance of '+ownWalk.door+'.':'Explorer has arrived.';
       if(ownWalk.idle&&spinning)resumeAt=now+450;
       scheduleIdle();
     }
   }
   if(crewInMotion()&&!grab&&!document.querySelector('dialog[open]'))surfaceTeam.advance(dt,motion.matches,visibleWorker,Math.min(.85,elapsed));
   if(mode!=='seed'&&!walkSession)show(norm(Math.floor(turn/unit)));
   if(!document.hidden)draw();
   if(spinning||grab||walkingFounder()||walkingOwn()||(walkSession&&!walkSession.done)||(crewInMotion()&&!document.querySelector('dialog[open]')))frame=setTimeout(tick,33);else frame=0;
 }
 function restart(){if(!frame&&(spinning||grab||walkingFounder()||walkingOwn()||(walkSession&&!walkSession.done)||crewInMotion())){last=0;frame=setTimeout(tick,33);}}
 function pause(){spinning=false;}
 const gesture=by('gesture-line');
 let seen=false;
 try{
   seen=sessionStorage.getItem('planet-gesture-seen')==='1';
   if(!seen)sessionStorage.setItem('planet-gesture-seen','1');
 }catch{}
 function hideGesture(){
   gesture.classList.add('leaving');
   setTimeout(()=>{gesture.hidden=true;}, motion.matches?0:420);
 }

 function toggleMotion(){
   spinning=!spinning;
   resumeAt=0;
   by('spoken').textContent=spinning?'Planet spinning.':'Planet paused.';
   restart();
 }
 function step(direction){
   pause();
   turn=(Math.floor(turn/unit)+direction+.1)*unit;
   phase+=direction*.33;
   show(norm(Math.floor(turn/unit)),true);draw();
 }
 function selectSurface(x,y){
   if(!started||!size)return false;
   const own=mode==='own';
   const ground=own?ownGround:founderGround;
   if(!ground||(!own&&(mode!=='seed'||!particleAvatar)))return false;
   const target=pickSurface(livePlanetFrame(),x,y,{guided:false});
   if(!target)return false;
   if(own){startOwnJourney(target);return true;}
   const journey=makeResidentJourney(ground,target,founderLots);
   if(!journey?.duration){
     if(!journey)by('spoken').textContent='That spot is blocked. Choose open ground.';
     return true;
   }
   pause();
   founderWalk={journey,door:doorOnGround(target,founderLots)?.id??null,idle:false,elapsed:motion.matches?journey.duration:0};
   scheduleIdle();
   by('spoken').textContent=motion.matches?'Explorer has arrived.':'Explorer is walking to the selected spot.';
   draw();restart();return true;
 }
 function startOwnJourney(target){
   if(!ownGround)return false;
   const lots=ownFootprints(),door=doorOnGround(target,lots)?.label??null;
   const journey=makeResidentJourney(ownGround,target,lots);
   if(!journey){
     by('spoken').textContent='That spot is blocked. Choose open ground.';
     return false;
   }
   pause();
   ownWalk={journey,door,idle:false,elapsed:motion.matches?journey.duration:0};
   by('spoken').textContent=motion.matches||!journey.duration
     ?(door?'Explorer reached the entrance of '+door+'.':'Explorer has arrived.')
     :(door?'Walking to the entrance of '+door+'.':'Explorer is walking to the selected spot.');
   scheduleIdle();draw();restart();return true;
 }
 function canWander(){
   return started&&['own','seed'].includes(mode)&&!document.hidden&&!motion.matches&&
     !walkingOwn()&&!walkingFounder()&&!(mode==='own'?ownWalk:founderWalk)?.door;
 }
 function scheduleIdle(){
   clearTimeout(idleTimer);idleTimer=0;
   if(!canWander())return;
   idleTimer=setTimeout(tryIdle,8000+Math.random()*5000);
 }
 function tryIdle(){
   idleTimer=0;
   if(!canWander())return;
   const r=viewport.getBoundingClientRect(),own=mode==='own',ground=own?ownGround:founderGround;
   if(grab||walkSession||!ground||document.querySelector('dialog[open]')||r.bottom<=0||r.top>=innerHeight
      ||(canHover.matches&&(avatarHover||by('work-flower').matches(':hover')))||[by('avatar-hit'),by('work-flower')].includes(document.activeElement)
      ||[...exhibitPins.values(),...landmarkPins.values()].some(pin=>!pin.hidden&&((canHover.matches&&pin.matches(':hover'))||pin===document.activeElement))){
     scheduleIdle();return;
   }
   const journey=idleJourney(livePlanetFrame(),viewport.clientHeight,ground,own?ownFootprints():founderLots,Math.random,idleDepth);
   if(!journey){scheduleIdle();return;}
   idleDepth=journey.depthMove==='in'?'out':'in';
   const walk={journey,door:null,idle:true,elapsed:0};
   if(own)ownWalk=walk;else founderWalk=walk;
   draw();restart();
 }
 function interruptIdle(){
   if(ownWalk?.idle&&walkingOwn()){ownWalk=null;draw();}
   if(founderWalk?.idle&&walkingFounder()){founderWalk=null;draw();}
   scheduleIdle();
 }
 for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{if(mode==='own'||mode==='seed')interruptIdle();},true);
 document.addEventListener('close',()=>{if(mode==='own'||mode==='seed')scheduleIdle();},true);
 document.addEventListener('visibilitychange',()=>{
   last=0;
   if(mode==='own'||mode==='seed')interruptIdle();
   if(!document.hidden)restart();
 });
 motion.addEventListener('change',()=>{
   if(motion.matches){
     pause();
     if(walkSession){walkSession.elapsed=Infinity;finishWalk();}
     if(founderWalk?.idle)founderWalk=null;
     else if(founderWalk)founderWalk.elapsed=founderWalk.journey.duration;
     if(ownWalk?.idle)ownWalk=null;
     else if(ownWalk)ownWalk.elapsed=ownWalk.journey.duration;
     draw();
   }
   scheduleIdle();
 });
 canvas.addEventListener('keydown',e=>{
   if(!started)return;
   const moveKey={w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]}[e.key.toLowerCase()];
   const ground=mode==='own'&&!walkSession?ownGround:mode==='seed'&&particleAvatar?founderGround:null;
   if(moveKey&&ground&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
     const globe=livePlanetFrame(),spot=projectSurfacePose(globe,ground);
     const dx=moveKey[0]*size*.055,dy=moveKey[1]*size*.045;
     if(selectSurface(spot.x+dx,spot.y+dy))e.preventDefault();
     return;
   }
   if(walkSession&&(e.code==='Space'||['Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)))endWalk(false);
   if((e.code==='Space'||e.key==='Enter')&&!e.repeat){e.preventDefault();hideGesture();toggleMotion();return;}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();pause();tilt=clampOrbitTilt(tilt+(e.key==='ArrowUp'?-.13:.13));draw();}
 });
 canvas.addEventListener('pointerdown',e=>{
   if(!started||!e.isPrimary||e.button!==0)return;
   if(walkSession)endWalk(false);
   hideGesture();
   grab={x:e.clientX,y:e.clientY,turn,tilt,id:e.pointerId,moved:false};canvas.setPointerCapture(e.pointerId);restart();
 });
 canvas.addEventListener('pointermove',e=>{
   if(!grab||e.pointerId!==grab.id)return;
   const dx=e.clientX-grab.x,dy=e.clientY-grab.y;
   const camera=dragOrbit(grab,dx,dy);
   if(!camera)return;
   if(!grab.moved)pause();
   grab.moved=true;
   ({turn,tilt}=camera);
 });
 function release(e){
   if(!grab||e.pointerId!==grab.id)return;
   const moved=grab.moved;grab=null;
   if(moved){resumeAt=0;show(norm(Math.floor(turn/unit)),true);draw();}
   else if(e.type==="pointerup"){
     const rect=canvas.getBoundingClientRect();
     if(selectSurface(e.clientX-rect.left,e.clientY-rect.top)){
       lastGroundTap={x:e.clientX,y:e.clientY,time:performance.now()};
       e.preventDefault();
     }else if(mode!=='own')toggleMotion();
   }
   restart();
 }
 canvas.addEventListener('pointerup',release);
 canvas.addEventListener('pointercancel',release);
 canvas.addEventListener('lostpointercapture',release);
 const D=WorldData,key='particle-worlds-draft-v1';
 const ruleCopy={orbit:'Particles circle the world.',attract:'Particles gather near the explorer.',drift:'Particles scatter into a drifting halo.'},ruleLabel={orbit:'Orbit',attract:'Gather',drift:'Drift'};
 let owned=null,active=null,mode='seed',pending=null,disk=true,zonePage=0,surface=[],published=FIRST_WORLD;
 const socialAssets=Array.from(by('founder-social-assets').content.querySelectorAll('a'));
 const seedSocial=socialAssets.map(a=>({type:a.getAttribute('aria-label'),url:a.href}));
 const socialIcons=new Map(socialAssets.map(a=>[a.getAttribute('aria-label'),a.querySelector('img')]));
 try{const raw=localStorage.getItem(key);if(raw)owned=D.world(JSON.parse(raw));}catch{disk=false;}
 const profileDraftKey=key+':profile';
 let profileDraft=null,profileOnDisk=true;
 if(!owned)try{const draft=localStorage.getItem(profileDraftKey);if(draft)profileDraft=localProfile(JSON.parse(draft));}catch{profileOnDisk=false;}
 function saveProfileDraft(data){
   profileDraft=localProfile(data);
   try{localStorage.setItem(profileDraftKey,JSON.stringify(profileDraft));profileOnDisk=true;}catch{profileOnDisk=false;}
 }

 const studio=by('studio'),fileDialog=by('file-dialog'),profile=by('profile'),reviewDialog=by('review-dialog'),studioForm=by('studio-form');
 const notice=s=>by('world-status').textContent=s;
 function persist(w){owned=D.world(w);try{localStorage.setItem(key,JSON.stringify(owned));disk=true;}catch{disk=false;}}
 function optionsForWorld(w){
   const rgb=D.themes[w.theme];
   return ZONES.map((zone,i)=>{
     if(i===3)return {tag:mode==='own'?'Private archive':'Explorer',title:mode==='own'?'Keep the rest off the surface':w.avatar.name,copy:mode==='own'?'Archived objects are never drawn or shared.':w.avatar.bio||'Tap the explorer to see their profile.',rgb};
     const examples=surfaceItems(w.marks,i), titles=['A life in chapters','Things you made','What friends left here'];
     return {tag:zone,title:examples[0]?.text||titles[i],copy:examples[0]?.details||(!examples.length?ruleCopy[w.rule]:'Explore this district below.'),rgb};
   });
 }
 function drawDistrict(i){
   by('review-open').hidden=mode!=='own'||i!==2;
   surface=surfaceItems(active.marks,i);
   const page=pageItems(active.marks,i,zonePage);zonePage=page.page;
   for(const btn of by('district-nav').querySelectorAll('button')){
     btn.hidden=btn.dataset.zone==='3'&&mode!=='own';
     btn.setAttribute('aria-pressed',String(Number(btn.dataset.zone)===i));
   }
   by('district-summary').textContent=i===3&&mode!=='own'?'Private archive not shared.':page.count+' '+(page.count===1?'item':'items')+' · '+surface.length+' on the surface';
   by('object-page').textContent=(page.page+1)+' / '+page.pages;
   by('prev-objects').disabled=page.page===0;by('next-objects').disabled=page.page+1>=page.pages;
   by('prev-objects').parentElement.hidden=page.pages<=1;
   const list=by('landmark-list');list.replaceChildren();
   for(const part of page.items){
     const li=document.createElement('li'),body=document.createElement('div'),title=document.createElement('strong'), kind=document.createElement('span');
     title.textContent=part.text;kind.textContent=(part.building?'Building · plot '+(part.building.plot+1):part.shape)+(part.kind==='shared'?' · By '+part.author:'');body.append(title,kind);
     if(part.details){const d=document.createElement('p');d.textContent=part.details;body.append(d);}li.append(body);
     if(part.building&&!part.archived){
       const locate=document.createElement('button');locate.type='button';locate.className='text-action';locate.textContent='See on planet';
       locate.setAttribute('aria-label','See '+part.text+' on planet');locate.onclick=()=>focusBuilding(part.building);
       li.append(locate);
       const enter=document.createElement('button');enter.type='button';enter.className='text-action';
       enter.textContent=part.exhibit?'View featured work':'Open building';
       enter.setAttribute('aria-label','Open '+part.text);
       enter.onclick=()=>showExhibit(part);
       li.append(enter);
     }
     if(mode==='own'){
       if(part.building&&!part.archived){const edit=document.createElement('button');edit.type='button';edit.className='text-action';edit.textContent='Edit building';edit.onclick=()=>editBuilding(part);li.append(edit);}
       const button=document.createElement('button');button.type='button';button.className='text-action';button.textContent=part.archived?'Restore':'Archive';
       button.setAttribute('aria-label',button.textContent+' '+part.text);
       button.onclick=()=>{
         if(part.archived&&part.building&&occupant(owned.marks,part.building.plot,part.id)){notice('That plot already has a building. Move it before restoring this one.');return;}
         persist({...owned,marks:owned.marks.map(m=>m.id===part.id?{...m,archived:!m.archived}:m)});
         active=owned;syncExhibitPins();syncRouteStudio();faces.splice(0,faces.length,...optionsForWorld(active));displayed=-1;zonePage=0;show(i);draw();
         by('district-nav').querySelector('[data-zone="'+i+'"]').focus();
       };li.append(button);
       if(part.archived){
         const remove=document.createElement('button');remove.type='button';remove.className='text-action';remove.textContent='Remove';
         remove.setAttribute('aria-label','Remove '+part.text);
         remove.onclick=()=>{
           if(!confirm('Remove this archived object from this device? Previously downloaded copies are unaffected.'))return;
           persist({...owned,marks:owned.marks.filter(m=>m.id!==part.id)});active=owned;drawDistrict(i);draw();
           by('district-nav').querySelector('[data-zone="'+i+'"]').focus();
         };li.append(remove);
       }
     }list.append(li);
   }
   if(!page.count){const e=document.createElement('li');e.textContent='Nothing here yet.';list.append(e);}
 }
 function selectDistrict(i){
   pause();turn=(i+.1)*unit;show(i,true);draw();
 }
 function render(m,w=null,publicRecord=null){
  // Give a newly opened private world a stable camera for direct controls.
  if(m==='own'&&mode!=='own'||m==='seed')pause();
  walkSession=null;ownWalk=null;ownGround=null;founderWalk=null;founderGround=null;founderBackdrop=null;lastGroundTap=null;idleDepth='in';
  if(reviewOnPlanet&&m!=='own'){
    reviewOnPlanet=false;by('creative-walk-preview').hidden=true;clearCreative();
  }
  by('discovery-return').hidden=true;
  published=m==='seed'?FIRST_WORLD:m==='community'?publicRecord:null;
  by('received-note-open').hidden=!published;
  if(!published)setPublicAddress(null);
  if(mode==='seed'&&m!=='seed'){crewRunVersion++;surfaceTeam.clear(w=>!w.worldId);crew.reset();crewDelivery=null;}
  if(mode!==m)dismissCrewCard(false);
  by('world-workshop-tools').hidden=m!=='own';by('world-workshop-tools').open=false;
  mode=m;document.body.dataset.worldView=m;syncExplorerAccess();active=w;displayed=-1;turn=0;phase=0;tilt=.376;
  faces.splice(0,faces.length,...(active?optionsForWorld(active):seedFaces));
  by('world-name').textContent=active?active.name:FIRST_WORLD.world.name;
  by('first-building').hidden=m!=='own'||!active||active.marks.some(mark=>Boolean(mark.building));
  by('world-mode').textContent=m==='seed'?'PERSONAL WORLD':m==='community'?'COMMUNITY WORLD · REVIEWED PROFILE':(disk?'LOCAL STUDIO · SAVED ON THIS DEVICE':'LOCAL STUDIO · NOT SAVED');
  by('studio-open').textContent=mode==='own'?'Edit world':'My world';
  by('world-tools').hidden=!active;by('world-tools').open=mode==='own';
  by('world-tools-label').textContent=mode==='own'?'World studio':'What lives here';
  by('seed-return').hidden=m==='seed';by('review-open').hidden=true;by('local-obs').hidden=!active;
  surface=[];zonePage=0;by('add-object').hidden=m!=='own';by('build-open').hidden=m!=='own';
  const profileLabel='Open '+(active?.avatar.name??'Xindi Wang')+'’s profile';
  by('avatar-hit').setAttribute('aria-label',profileLabel);
  const c=walkerPalette[active?.avatar.outfit??'sand'],g=by('walker-face');
  g.querySelector('circle').setAttribute('fill',skinColours[appearance(active?.avatar.appearance).skin]);paintTraits(walkerTraits,active?.avatar.appearance);g.querySelector(':scope > path').setAttribute('fill',c[1]);g.querySelector('rect').setAttribute('fill',c[2]);g.querySelector('#stride-front').setAttribute('stroke',c[1]);
  syncExhibitPins();syncRouteStudio();show(0);draw();restart();scheduleIdle();
 }
 const walkerPalette={sand:['#fff0ca','#f1cf9d','#a780b9'],moss:['#efebd4','#9de1ac','#497c65'],lilac:['#fff0e8','#c9bdff','#7957ad']};
 const skinColours={porcelain:'#fff0ca',warm:'#dba174',brown:'#a26b4a',deep:'#69422e'};
 const walkerTraits=document.createElementNS('http://www.w3.org/2000/svg','g');
 walkerTraits.setAttribute('transform','translate(1.2 -31.8) scale(.49)');by('walker-face').append(walkerTraits);
 function paintTraits(target,raw){
   target.replaceChildren();const look=appearance(raw);
   function path(d,attrs){
     const n=document.createElementNS('http://www.w3.org/2000/svg','path');
     for(const [k,v] of Object.entries({d,...attrs}))n.setAttribute(k,v);
     target.append(n);
   }
   const hair={crop:'M-10-2 Q-11-13 0-12 Q10-13 11-2 Q4-7-2-6 L-8-2Z',wave:'M-11 3 Q-13-12 0-12 Q13-13 11-1 Q9 3 7-4 Q3-9-2-5 Q-6 1-11 3Z',bun:'M-10 1 Q-14-10-3-12 Q-6-20 2-20 Q11-19 7-11 Q13-8 10 1 Q1-9-10 1Z'};
   if(hair[look.hair])path(hair[look.hair],{fill:'#34241e',stroke:'#9d755a','stroke-width':'.65'});
   const glasses={round:'M-8 1a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 1a3 3 0 1 0 6 0a3 3 0 1 0-6 0M-2 1h4',square:'M-8-2h6v6h-6zM2-2h6v6h-6zM-2 1h4'};
   if(glasses[look.glasses])path(glasses[look.glasses],{fill:'none',stroke:'#252324','stroke-width':'1.1'});
 }
 function readLook(){return appearance({hair:by('hair-input').value,glasses:by('glasses-input').value,skin:by('skin-input').value});}
 const styleCards={quiet:['Quiet white','Fine, sharply lit grains'],tide:['Tide','Slow, blue particle bands'],ember:['Ember','Warm, coarse grains'],mist:['Stardust','Soft, drifting edges']};
 let draftStyle=null, initialStyle=null, previewPhase=0, previewHandle=0, previewPoints=[], previewSeed=-1;
 const styleCanvas=by('style-canvas');
 const styleCtx=styleCanvas.getContext('2d'), styleBins=Array.from({length:36},()=>[]);
 const resolvedStyle=()=>draftStyle??legacyPlanetStyle(D.themes[owned?.theme??'snow'],by('rule-input').value);
 for(const [id,[name,description]] of Object.entries(styleCards)){
   const button=document.createElement('button'),tile=document.createElement('canvas'),title=document.createElement('strong'),desc=document.createElement('span');
   button.type='button';button.className='planet-option';button.dataset.preset=id;button.setAttribute('aria-pressed','false');
   tile.width=176;tile.height=78;button.style.setProperty('--preset-tone',planetPresets[id].colors[0]);tile.setAttribute('aria-hidden','true');title.textContent=name;desc.textContent=description;
   button.append(tile,title,desc);by('planet-options').append(button);
   const g=planetFrame(tile.width,.3,.32,true),c=tile.getContext('2d');
   if(c){c.translate(0,-8);paintStyle(c,makeSurface(3200,planetPresets[id].seed),g,planetPresets[id]);}
   button.onclick=()=>setStudioStyle(planetStyle(planetPresets[id]),name+' previewed. Save to apply.');
 }
 function paintStudio(){
   if(!styleCtx)return;
   const spec=resolvedStyle();
   if(spec.seed!==previewSeed){previewSeed=spec.seed;previewPoints=makeSurface(3800,spec.seed);}
   const {width,height}=styleCanvas, offset=45;
   const f=planetFrame(width,previewPhase,.376,true);
   styleCtx.clearRect(0,0,width,height);
   styleCtx.save();styleCtx.translate(0,offset);
   paintStyle(styleCtx,previewPoints,f,spec,{phase:previewPhase,rule:by('rule-input').value,bins:styleBins});
   paintStudioExplorer(styleCtx,f.c,f.ridgeY(f.c)+2,{...readLook(),outfit:by('outfit-input').value},.48+Math.sin(previewPhase)*.25);
   styleCtx.restore();
 }
 function previewLoop(){
   previewHandle=0;
   if(!studio.open||motion.matches)return;
   if(!document.hidden){previewPhase=(previewPhase+.012*resolvedStyle().speed)%628.31853;paintStudio();}
   previewHandle=setTimeout(previewLoop,40);
 }
 function setStudioStyle(next,msg=''){
   draftStyle=next;const spec=resolvedStyle();
   let label=next?'Custom style':'Original surface';
   for(const button of by('planet-options').children){
     const id=button.dataset.preset;
     const chosen=sameStyle(draftStyle,planetPresets[id])||(!draftStyle&&!owned&&id==='quiet');
     button.setAttribute('aria-pressed',String(chosen));if(chosen)label=styleCards[id][0];
   }
   by('style-selection').textContent=label;
   by('style-undo').hidden=sameStyle(draftStyle,initialStyle);
   by('style-restore').hidden=!owned||!Object.hasOwn(owned,'previousStyle')||sameStyle(draftStyle,owned.previousStyle);
   for(const k of ['brightness','size','density','speed']){by('style-'+k).value=spec[k];by('style-'+k+'-read').textContent=Math.round(spec[k]*100)+'%';}
   by('style-color').value=spec.colors[0];
   by('style-feedback').textContent=msg;
   paintStudio();
 }
 function readStyleJSON(){
   try{setStudioStyle(importPlanetStyle(by('style-json').value),'Style previewed. Save to apply.');}
   catch(e){by('style-feedback').textContent=e.message;by('style-json').focus();}
 }
 by('style-brief').onclick=async()=>{
   const note=by('style-brief-value'),value=styleBrief(resolvedStyle());
   try{
    await navigator.clipboard.writeText(value);
    if(studio.open)by('style-feedback').textContent='Style brief copied. Paste it into your AI.';
   }catch{
    if(!studio.open)return;
    note.value=value;by('style-brief-label').hidden=false;note.focus();note.select();
    by('style-feedback').textContent='Copy the selected style brief manually.';
   }
 };
 by('style-import').onclick=readStyleJSON;
 by('style-example').onclick=()=>{by('style-json').value=JSON.stringify(auroraStyle,null,2);readStyleJSON();};
 by('style-undo').onclick=()=>setStudioStyle(initialStyle,'Restored the surface from when you opened the studio.');
 by('style-restore').onclick=()=>{
   if(owned&&Object.hasOwn(owned,'previousStyle'))setStudioStyle(owned.previousStyle,'Previous saved style previewed. Save to restore it.');
 };
 for(const k of ['brightness','size','density','speed']){
   by('style-'+k).addEventListener('input',e=>setStudioStyle(planetStyle({...resolvedStyle(),[k]:Number(e.target.value)})));
 }
 by('style-color').addEventListener('input',e=>setStudioStyle(planetStyle({...resolvedStyle(),colors:[e.target.value,...resolvedStyle().colors.slice(1)]})));
 motion.addEventListener('change',()=>{if(studio.open){paintStudio();if(!previewHandle)previewLoop();}});
 function checkedWorldName(name){return worldNameConflict(name,[FIRST_WORLD,...community]);}
 function updateWorldNameCheck(){
   const input=by('world-input'), note=by('world-name-check'), match=checkedWorldName(input.value);
   note.dataset.conflict=String(Boolean(match));
   const msg=match?'“'+match.world.name+'” is already in the public directory. You can save it locally, but choose another name before publishing.':worldNameKey(input.value)?'No match in the current public directory. This does not reserve the name.':'Checked against published worlds only.';
   if(note.textContent!==msg)note.textContent=msg;
   return match;
 }
 function previewLook(){
   const preview=by('studio-preview');
   preview.dataset.flow=by('rule-input').value;
   paintStudio();
   by('preview-world-name').textContent=by('world-input').value.trim()||'Unnamed world';
   updateWorldNameCheck();
   by('preview-explorer-name').textContent=by('avatar-name').value.trim()||'Explorer';
 }
 studioForm.addEventListener('input',previewLook);
 studioForm.addEventListener('change',previewLook);
 studioForm.addEventListener('invalid',e=>{
   const section=e.target.closest('.studio-options');if(section){by('studio-more').open=true;section.open=true;}
 },true);
 let reference=null;
 function clearReference(){
   const img=by('reference-preview');
   if(reference)URL.revokeObjectURL(reference);reference=null;
   img.removeAttribute('src');img.hidden=true;
 }
 by('avatar-reference').onchange=()=>{
   const file=by('avatar-reference').files[0];clearReference();
   if(!file)return;
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8_000_000){by('studio-error').textContent='Choose a JPEG, PNG or WebP under 8 MB.';return;}
   by('studio-error').textContent='';
   reference=URL.createObjectURL(file);
   const img=by('reference-preview');img.src=reference;img.hidden=false;
 };
 studio.addEventListener('close',()=>{clearTimeout(previewHandle);previewHandle=0;clearReference();by('avatar-reference').value='';});
 for(const btn of by('district-nav').querySelectorAll('button'))btn.onclick=()=>selectDistrict(Number(btn.dataset.zone));
 by('local-obs').addEventListener('focusin',pause);
 by('prev-objects').onclick=()=>{zonePage--;drawDistrict(displayed);if(by('prev-objects').disabled)by('next-objects').focus();};
 by('next-objects').onclick=()=>{zonePage++;drawDistrict(displayed);if(by('next-objects').disabled)by('prev-objects').focus();};
 by('add-object').onclick=()=>{
   if(!owned||mode!=='own')return;
   by('object-form').reset();by('object-kind').value=displayed===1?'creation':'milestone';
   by('object-error').textContent='';open(by('object-editor'));
 };
 by('object-form').onsubmit=e=>{
   e.preventDefault();if(mode!=='own'||!owned)return;
   try{
     if(owned.marks.length>=CAPACITY)throw Error('This draft can hold up to '+CAPACITY+' items, including the archive.');
     const kind=by('object-kind').value, text=D.str(by('object-name').value,96);if(!text)throw Error('Add a title.');
     persist({...owned,marks:[...owned.marks,{id:D.id(),worldId:owned.id,text,kind,details:by('object-details').value,shape:by('object-shape').value,author:owned.avatar.name}]});
     close(by('object-editor'));render('own',owned);selectDistrict(kind==='milestone'?0:1);notice(disk?'Object saved in your local draft.':'Object added for this session.');
   }catch(err){by('object-error').textContent=err.message;}
 };
 function syncRouteStudio(){
   const studio=by('route-studio'),select=by('route-target');
   studio.hidden=mode!=='own';
   if(studio.hidden){studio.open=false;return;}
   const marks=owned?.marks.filter(m=>m.building&&!m.archived)??[];
   const saved=routeSpec(owned?.route,marks);
   select.replaceChildren();
   for(const m of marks){const option=document.createElement('option');option.value=m.id;option.textContent=m.text;select.append(option);}
   if(saved){select.value=saved.target;by('route-speed').value=saved.speed;}
   else by('route-speed').value='steady';
   by('route-arrival').value=saved?.arrival??'stop';
   for(const id of ['route-target','route-speed','route-arrival','route-play','route-save'])by(id).disabled=!marks.length;
   by('route-cancel').hidden=!walkSession;
   by('route-status').textContent=!marks.length?'Place a building first.':saved?'Saved route: '+select.selectedOptions[0].textContent+'.':'Choose a building to preview your route.';
 }
 function routeInput(){return routeSpec({target:by('route-target').value,speed:by('route-speed').value,arrival:by('route-arrival').value},owned?.marks??[]);}
 function finishWalk(){
   if(!walkSession)return;
   walkSession.done=true;
   const arrived=(motion.matches?'Arrival shown without animation: ':walkSession.arrival==='wave'?'Explorer waved beside ':'Explorer stopped beside ')+walkSession.label+'.';
   if(walkSession.previewMarks)by('creative-walk-status').textContent=arrived+' Preview only; nothing has been saved.';
   else by('route-status').textContent=arrived;
 }
 function endWalk(drawReturn=true){
   if(!walkSession)return;
   const previous=walkSession.before;walkSession=null;
   by('route-cancel').hidden=true;
   by('route-status').textContent='Preview ended.';
   if(drawReturn){({turn,tilt,phase,spinning,resumeAt}=returnToSurface(previous,performance.now()));draw();restart();}
 }
 for(const id of ['route-target','route-speed','route-arrival'])by(id).onchange=()=>{endWalk();by('route-status').textContent='Changes are not saved yet.';};
 by('route-play').onclick=()=>{
   if(mode!=='own'||!owned)return;
   const spec=routeInput();
   if(!spec)return;
   const mark=owned.marks.find(m=>m.id===spec.target);
   beginWalk(spec,mark);
 };
 function beginWalk(spec,mark,previewMarks=null){
   const before=walkSession?.before??rememberSurface({turn,tilt,phase,spinning,resumeAt});
   pause();if(frame){clearTimeout(frame);frame=0;}
   tilt=.376;turn=customSite(mark.building).longitude-Math.PI/2;phase=0;
   walkSession={...spec,before,label:mark.text,done:false,elapsed:motion.matches?Infinity:0,previewMarks};
   by('route-cancel').hidden=Boolean(previewMarks);
   by(previewMarks?'creative-walk-status':'route-status').textContent='Walking towards '+mark.text+'…'+(previewMarks?' Preview only.':'');
   if(motion.matches)finishWalk();
   draw();restart();viewport.scrollIntoView({block:'center',behavior:'instant'});
 }
 by('route-cancel').onclick=()=>endWalk();
 by('route-studio').addEventListener('toggle',()=>{if(!by('route-studio').open&&!reviewOnPlanet)endWalk();});
 by('route-save').onclick=()=>{
   if(mode!=='own'||!owned)return;
   const spec=routeInput();if(!spec)return;
   persist({...owned,route:spec});active=owned;
   by('route-status').textContent=disk?'Route saved on this device.':'Route kept for this session. Storage is unavailable.';
 };
 const buildDialog=by('building-dialog'),buildingForm=by('building-form');
 let returnToLandmark=null;
 let editingBuilding=null;
 const plotMap=by('building-map');
 let plotGesture=null,plotHover=null;
 const selectedPlot=()=>buildingForm.querySelector('[name="plot"]:checked');
 const exampleNames={campus:'e.g. My exchange campus',studio:'e.g. Weekend Workshop',gallery:'e.g. My first launch',tower:'e.g. The team’s office'};
 const kitButtons=Object.entries(BUILD_KITS).map(([key,kit])=>{
   const b=document.createElement('button'),title=document.createElement('strong'),caption=document.createElement('span');
   b.type='button';b.dataset.kit=key;b.setAttribute('aria-pressed','false');
   title.textContent=kit.label;caption.textContent=kit.use;
   const thumb=document.createElement('canvas');thumb.width=240;thumb.height=140;thumb.setAttribute('aria-hidden','true');
   paintBuildingSample(thumb,{...kit,plot:0},1.95);b.append(thumb,title,caption);
   b.onclick=()=>applyBuildingDesign(kit);
   by('building-kit-options').append(b);return b;
 });
 function applyBuildingDesign(design){
   for(const key of ['style','colour','floors','heading'])by('building-'+key).value=String(design[key]);
   previewBuilding();drawPlotMap();announcePlot(null);
 }
 by('building-blueprint-apply').onclick=()=>{
   const result=by('building-blueprint-status');
   try{applyBuildingDesign(parseBuildingBlueprint(by('building-blueprint-data').value));
     result.textContent='Design previewed. Your name, story and plot did not change.';}
   catch(e){result.textContent=e.message;}
 };
 by('building-blueprint-download').onclick=()=>{
   try{
     const {style,colour,floors,heading}=buildingInput(0);
     writeFile(buildingBlueprint({version:1,kind:'orbfolk-building-blueprint',style,colour,floors,heading}),'orbfolk-building-blueprint.json');
     by('building-blueprint-status').textContent='Design downloaded without name, story or plot.';
   }catch(e){by('building-blueprint-status').textContent=e.message;}
 };
 function focusBuilding(spec){
   endWalk(false);pause();if(frame){clearTimeout(frame);frame=0;}
   turn=customSite(spec).longitude-Math.PI/2;tilt=.376;phase=0;
   show(1,true);draw();restart();by('world-name').focus();
 }
 function plotAt(e){
   const b=plotMap.getBoundingClientRect();
   return snapPlot((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height,owned?.marks??[],editingBuilding?.id);
 }
 function drawPlotMap(target=null){
   const c=plotMap.getContext('2d'),w=plotMap.width,mid=w/2;
   if(!c)return;
   const selected=selectedPlot(),fixed=selected?Number(selected.value):null;
   const active=target??{plot:fixed,occupied:false};
   c.clearRect(0,0,w,w);
   const orb=c.createRadialGradient(mid-32,mid-43,10,mid,mid,mid);
   orb.addColorStop(0,'#26282b');orb.addColorStop(1,'#0d0e11');
   c.beginPath();c.arc(mid,mid,mid-5,0,2*Math.PI);c.fillStyle=orb;c.fill();c.strokeStyle='#686052';c.lineWidth=1;c.stroke();
   c.strokeStyle='#aaa59840';
   for(const ring of [.16,.28,.4]){c.beginPath();c.arc(mid,mid,w*ring,0,2*Math.PI);c.stroke();}
   const studio=buildingInput();
   for(const [i,p] of PLOT_MAP_POINTS.entries()){
     const x=p.x*w,y=p.y*w,blocked=Boolean(occupant(owned?.marks??[],i,editingBuilding?.id));
     const hovered=active.plot===i;const radius=hovered?17:13;
     c.beginPath();c.arc(x,y,radius,0,2*Math.PI);c.fillStyle=blocked?'#563431':hovered?'#f0e4cf':fixed===i?'#7a6c56':'#2c2b2b';c.fill();
     c.strokeStyle=blocked?'#ffc2b3':hovered||fixed===i?'#f0e2c8':'#a79d8a';c.lineWidth=hovered?1.7:1;c.stroke();
     c.fillStyle=hovered&&!blocked?'#211b15':'#f7ede0';c.font='600 12px system-ui';c.textAlign='center';c.textBaseline='middle';
     c.fillText(blocked?'×':String(i+1),x,y+1);
     if(hovered&&!blocked&&studio){
       const h=5+4*studio.floors;
       c.globalAlpha=.8;c.fillStyle='#a88c67';c.fillRect(x-8,y-16-h,16,h);
       c.fillStyle='#f2e5ce';c.fillRect(x-9,y-18-h,18,2);c.globalAlpha=1;
     }
   }
 }
 function announcePlot(result){
   const selected=selectedPlot();
   const text=result?.occupied?'Plot '+(result.plot+1)+' is occupied. Your selection is unchanged.':
     result?.plot!=null?'Preview: plot '+(result.plot+1)+'. Release to select.':
     result?'Drag near a plot to preview it.':
     selected?'Plot '+(Number(selected.value)+1)+' selected. Save to place your building.':'No plot selected.';
   if(by('building-placement').textContent!==text)by('building-placement').textContent=text;
   by('building-first-location').textContent=selected?'Spot ready on your planet. You can change it below.':'No free spot is available.';
 }
 plotMap.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||plotGesture!==null)return;
   plotGesture=e.pointerId;plotMap.setPointerCapture(e.pointerId);plotHover=plotAt(e);
   drawPlotMap(plotHover);announcePlot(plotHover);
 });
 plotMap.addEventListener('pointermove',e=>{
   if(e.pointerId!==plotGesture)return;
   const target=plotAt(e);
   if(target.plot===plotHover?.plot&&target.occupied===plotHover?.occupied)return;
   plotHover=target;drawPlotMap(target);announcePlot(target);
 });
 plotMap.addEventListener('pointerup',e=>{
   if(e.pointerId!==plotGesture)return;
   const target=plotAt(e);plotGesture=null;plotHover=null;
   if(target.plot!==null&&!target.occupied){
     const radio=buildingForm.querySelector('[name="plot"][value="'+target.plot+'"]');
     if(radio&&!radio.disabled)radio.checked=true;
   }
   previewBuilding();drawPlotMap();announcePlot(target.occupied?target:null);
 });
 function cancelPlot(e){
   if(e.pointerId!==plotGesture)return;
   plotGesture=null;plotHover=null;drawPlotMap();announcePlot(null);
 }
 plotMap.addEventListener('pointercancel',cancelPlot);
 plotMap.addEventListener('lostpointercapture',cancelPlot);
 buildDialog.addEventListener('close',()=>{
   plotGesture=null;plotHover=null;
   const part=returnToLandmark;returnToLandmark=null;
   if(part&&mode==='own'){showExhibit(part);startExhibitEditor();}
 });

 function buildingInput(fallback=null){
   const selected=selectedPlot(),plot=selected?Number(selected.value):fallback;
   if(plot===null)return null;
   return buildingSpec({plot,style:by('building-style').value,colour:by('building-colour').value,floors:Number(by('building-floors').value),heading:Number(by('building-heading').value)});
 }
 function paintBuildingSample(cv,b,zoom=1.62){
   const c=cv.getContext('2d'),size=cv.width;
   if(!c)return;
   c.clearRect(0,0,cv.width,cv.height);
   if(!b)return;
   const ridge=x=>89+(x-size/2)**2*.0035;
   c.save();c.translate(size/2,89);c.scale(zoom,zoom);c.translate(-size/2,-89);
   c.beginPath();c.moveTo(16,cv.height);
   for(let i=16;i<=size-16;i+=2)c.lineTo(i,ridge(i));
   c.lineTo(size-16,cv.height);c.closePath();c.fillStyle='#29292b';c.fill();c.lineWidth=.85;c.strokeStyle='#827d74';c.stroke();
   const foundation=terrainFoundation({ground:{x:size/2}},size,ridge,1.5-Math.abs(b.heading)*.16);
   drawCampusOnTerrain(c,foundation,'custom',{building:b,mirror:b.heading<0});
   c.restore();
 }
 function previewBuilding(){
   const style=by('building-style').value;
   for(const b of kitButtons)b.setAttribute('aria-pressed',String(b.dataset.kit===style));
   by('building-name').placeholder=exampleNames[style]??'';
   paintBuildingSample(by('building-preview'),buildingInput(0));
 }
 function editBuilding(part=null,{first=false}={}){
   if(mode!=='own'||!owned)return;
   editingBuilding=part;buildingForm.reset();by('building-blueprint').open=false;
   by('building-blueprint-status').textContent='';
   buildDialog.classList.toggle('first-landmark',first);
   by('building-more').open=!first;
   by('building-first-location').hidden=!first;
   by('building-intro').textContent=first?'Pick a place and give it a name. An open spot is already selected.':'Start with a template, make it yours and choose where it sits.';
   by('building-title').textContent=part?'Edit your building':first?'Your first landmark':'Design a building';
   by('building-save').textContent=part?'Save changes':first?'Place landmark':'Place building';
   by('building-name').value=part?.text??'';by('building-gallery-note').value=part?.details??'';
   for(const key of ['title','description','url'])by('building-exhibit-'+key).value=part?.exhibit?.[key]??'';
   by('building-exhibit-image').value=part?.exhibit?.previewImage??'';
   by('building-exhibit-fields').open=Boolean(part?.exhibit);
   const b=part?.building??(first?BUILD_KITS.studio:null);
   for(const key of ['style','colour','floors','heading'])if(b)by('building-'+key).value=String(b[key]);
   const list=by('building-plots');list.replaceChildren();
   let chosen=false;
   for(const i of PLOTS.keys()){
     const label=document.createElement('label'),radio=document.createElement('input');
     const other=occupant(owned.marks,i,part?.id);radio.type='radio';radio.name='plot';radio.value=String(i);
     radio.disabled=Boolean(other);
     if(!other&&(Number.isInteger(b?.plot)?b.plot===i:!chosen)){radio.checked=true;chosen=true;}
     label.append(radio,document.createTextNode('Plot '+(i+1)+(other?' · Occupied':'')));list.append(label);
   }
   by('building-error').textContent=chosen?'':'All plots are occupied. Archive a building to free a plot.';
   buildingForm.querySelector('button[type="submit"]').disabled=!chosen;
   open(buildDialog);previewBuilding();drawPlotMap();announcePlot(null);
 }
 by('first-building-open').onclick=()=>editBuilding(null,{first:true});
 by('build-open').onclick=()=>editBuilding();
 buildingForm.onchange=()=>{previewBuilding();drawPlotMap();announcePlot(null);};
 buildingForm.onsubmit=e=>{
   e.preventDefault();if(mode!=='own'||!owned)return;
   try{
     const b=buildingInput(),text=D.str(by('building-name').value,64);
     if(!b||!text||occupant(owned.marks,b.plot,editingBuilding?.id))throw Error('Choose a name and an available plot.');
     if(!editingBuilding&&owned.marks.length>=CAPACITY)throw Error('Your world is full. Remove an archived object first.');
     const values=Object.fromEntries(['title','description','url'].map(key=>[key,by('building-exhibit-'+key).value.trim()]));
     const image=by('building-exhibit-image').value.trim();
     if(image)values.previewImage=image;
     const exhibit=Object.values(values).some(Boolean)?exhibitSpec(values):null;
     if(Object.values(values).some(Boolean)&&!exhibit){
       by('building-more').open=true;by('building-exhibit-fields').open=true;
       by('building-exhibit-title').focus();
       throw Error('Add a work title and HTTPS link. Screenshot links must point to a public PNG, JPEG or WebP file on GitHub.');
     }
     const mark={...(exhibit?{exhibit}:{}),id:editingBuilding?.id??D.id(),worldId:owned.id,text,author:owned.avatar.name,kind:'creation',shape:'beacon',archived:false,details:D.str(by('building-gallery-note').value,220),building:b};
     persist({...owned,marks:editingBuilding?owned.marks.map(m=>m.id===mark.id?mark:m):[...owned.marks,mark]});
     const fromLandmark=Boolean(returnToLandmark);returnToLandmark=null;
     close(buildDialog);render('own',owned);focusBuilding(b);
     if(exhibit||fromLandmark)showExhibit(mark);
     notice(disk?'“'+text+'” is on your planet. Select it to add a story or work.':'Building placed for this session. Storage is unavailable.');
   }catch(err){by('building-error').textContent=err.message;}
 };
 const open=d=>{if(!d.open){if(mode==='own'||mode==='seed')interruptIdle();d.showModal();}},close=d=>{if(d.open)d.close();};
 for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>close(by(b.dataset.close));
 const collaborationDesk=mountCollaborationDesk(by('collaboration-desk'),{open,close});
 by('collaboration-desk-open').onclick=()=>collaborationDesk.show();
 const exhibitDialog=by('exhibit-dialog'),exhibitForm=by('exhibit-content-form');
 const exhibitKeys=['title','url','description','previewImage'];
 const exhibitValues=()=>Object.fromEntries(exhibitKeys.map(key=>[key,by('exhibit-work-'+key).value]));
 let exhibitPart=null,exhibitOwner=false;
 function hideExhibitEditor(){
   exhibitForm.hidden=true;exhibitForm.reset();by('exhibit-edit').setAttribute('aria-expanded','false');
   for(const panel of exhibitForm.querySelectorAll('details'))panel.open=false;
   by('exhibit-edit-error').textContent='';
 }
 function showExhibit(part,visitor=false){
   const present=active?.marks?.find(m=>m.id===part.id&&!m.archived&&m.building);
   if(!present)return;
   exhibitPart=present;
   exhibitOwner=mode==='own'&&!visitor;
   hideExhibitEditor();by('exhibit-save-status').textContent='';
   by('exhibit-context').textContent=visitor?'VISITOR PREVIEW · NOT PUBLISHED':exhibitOwner?'YOUR LANDMARK · LOCAL DRAFT':'LANDMARK';
   by('exhibit-building-title').textContent=present.text;
   by('exhibit-display').hidden=false;
   by('exhibit-empty').textContent=exhibitOwner?'Add one work for visitors to explore.':'No work on display yet.';
   by('exhibit-empty').hidden=Boolean(present.exhibit);
   by('exhibit-content').hidden=!present.exhibit;
   paintExhibit(by('exhibit-content'),present.exhibit);
   by('exhibit-edit').hidden=!exhibitOwner;
   by('exhibit-return').hidden=!visitor;
   by('exhibit-propose').hidden=mode!=='community'||!published||!present.exhibit;
   open(exhibitDialog);
   exhibitDialog.scrollTop=0;
   by('exhibit-building-title').focus({preventScroll:true});
 }
 function startExhibitEditor(){
   const part=exhibitPart;
   if(mode!=='own'||!part||!exhibitOwner)return;
   by('exhibit-name').value=part.text;
   by('exhibit-story-input').value=part.details;
   for(const key of exhibitKeys)by('exhibit-work-'+key).value=part.exhibit?.[key]??'';
   by('exhibit-save-status').textContent='';
   by('exhibit-display').hidden=true;
   by('exhibit-edit').setAttribute('aria-expanded','true');by('exhibit-edit').hidden=true;
   exhibitForm.hidden=false;
   by('exhibit-name').focus({preventScroll:true});
 }
 function exhibitHasUnsavedChanges(){
   if(exhibitForm.hidden||!exhibitPart)return false;
   const values=exhibitValues();
   return by('exhibit-name').value!==exhibitPart.text||by('exhibit-story-input').value!==exhibitPart.details||
      exhibitKeys.some(key=>values[key]!== (exhibitPart.exhibit?.[key]??''));
 }
 function readyToLeaveExhibitEditor(){
   if(mode!=='own'||!exhibitPart||!exhibitOwner||exhibitForm.hidden)return false;
   if(!exhibitHasUnsavedChanges())return true;
   const error=by('exhibit-edit-error');
   error.textContent='Save your changes or cancel before leaving this editor.';
   error.scrollIntoView({block:'nearest'});
   return false;
 }
 by('exhibit-edit').onclick=startExhibitEditor;
 by('exhibit-edit-cancel').onclick=()=>{
   if(exhibitPart){showExhibit(exhibitPart);by('exhibit-edit').focus();}
 };
 by('exhibit-edit-building').onclick=()=>{
   if(!readyToLeaveExhibitEditor())return;
   const part=exhibitPart;returnToLandmark=part;close(exhibitDialog);editBuilding(part);
 };
 exhibitForm.onsubmit=e=>{
   e.preventDefault();
   const part=owned?.marks.find(m=>m.id===exhibitPart?.id&&m.building&&!m.archived);
   if(mode!=='own'||!part||exhibitForm.hidden||!exhibitOwner)return;
   try{
     const text=D.str(by('exhibit-name').value,64);
     if(!text)throw Error('Give your landmark a name.');
     const {details,exhibit}=landmarkCopy(by('exhibit-story-input').value,exhibitValues());
     const {exhibit:oldWork,...before}=part, changed={...before,text,details,...(exhibit?{exhibit}:{})};
     persist({...owned,marks:owned.marks.map(m=>m.id===part.id?changed:m)});
     active=owned;faces.splice(0,faces.length,...optionsForWorld(active));
     const pin=exhibitPins.get(part.id);
     if(pin){pin.setAttribute('aria-label','Enter '+text);pin.firstElementChild.textContent=text;}
     drawDistrict(1);draw();
     showExhibit(changed);
     by('exhibit-save-status').textContent=disk?'Saved on this device. Nothing was published.':'Kept for this session. Device storage is unavailable.';
     by('exhibit-edit').focus({preventScroll:true});
   }catch(err){by('exhibit-edit-error').textContent=err.message;}
 };
 exhibitDialog.querySelector('[data-close="exhibit-dialog"]').onclick=()=>{
   if(!exhibitHasUnsavedChanges()||readyToLeaveExhibitEditor())close(exhibitDialog);
 };
 exhibitDialog.addEventListener('cancel',e=>{
   if(exhibitHasUnsavedChanges()){e.preventDefault();readyToLeaveExhibitEditor();}
 });
 exhibitDialog.addEventListener('close',()=>{if(!exhibitDialog.open)hideExhibitEditor();});
 by('exhibit-visitor').onclick=()=>{if(readyToLeaveExhibitEditor())showExhibit(exhibitPart,true);};
 by('exhibit-return').onclick=()=>{if(exhibitPart){showExhibit(exhibitPart);startExhibitEditor();}};
 function syncExhibitPins(){
   for(const pin of exhibitPins.values())pin.remove();
   exhibitPins.clear();
   for(const part of active?.marks??[]){
     if(!part.building||part.archived)continue;
     const pin=document.createElement('button'),label=document.createElement('span');
     pin.type='button';pin.hidden=true;pin.className='campus-pin exhibit-pin';
     pin.setAttribute('aria-label','Enter '+part.text);
     pin.setAttribute('aria-haspopup','dialog');
     label.textContent=part.text;pin.append(label);viewport.append(pin);
     pin.onclick=()=>showExhibit(part);
     exhibitPins.set(part.id,pin);
   }
 }

 function openWorldStudio(){
  by('studio-title').textContent=owned?'Edit your world':'Create a world';
  by('studio-save').textContent=owned?'Save changes':'Create my world';
  for(const panel of studio.querySelectorAll('details'))panel.open=false;
  by('world-input').value=owned?.name??'';by('rule-input').value=owned?.rule??'orbit';
  by('studio-initial-name').hidden=Boolean(owned);
  by('avatar-name').value=owned?.avatar.name??profileDraft?.name??'';by('outfit-input').value=owned?.avatar.outfit??'sand';
  const look=appearance(owned?.avatar.appearance);for(const k of Object.keys(look))by(k+'-input').value=look[k];previewLook();
  initialStyle=owned?(owned.style??null):planetStyle(planetPresets.quiet);previewPhase=0;
  by('style-json').value='';by('style-brief-value').value='';by('style-brief-label').hidden=true;
  setStudioStyle(initialStyle);
  by('studio-error').textContent='';open(studio);studio.querySelector('.studio-fields').scrollTop=0;if(!previewHandle)previewLoop();
 }
 function openMine(){
   if(!owned){openWorldStudio();return;}
   startExperience();
   if(mode!=='own'){notice('');render('own',owned);}
   by('world-name').focus({preventScroll:true});
 }
 by('studio-open').onclick=()=>{if(owned&&mode!=='own')openMine();else openWorldStudio();};
 studioForm.onsubmit=e=>{e.preventDefault();try{
  if(!worldNameKey(by('world-input').value)){by('world-input').focus();throw Error('Enter a visible world name.');}
  const nameMatch=updateWorldNameCheck();
  const history=owned&&!sameStyle(draftStyle,initialStyle)?{previousStyle:initialStyle}:owned&&Object.hasOwn(owned,'previousStyle')?{previousStyle:owned.previousStyle}:{};
  persist({...history,style:draftStyle,id:owned?.id??D.id(),name:by('world-input').value,theme:owned?.theme??'snow',rule:by('rule-input').value,marks:owned?.marks??[],route:owned?.route,
    avatar:{...(owned?.avatar??profileDraft),name:owned?.avatar.name??by('avatar-name').value,outfit:by('outfit-input').value,appearance:readLook()}});
  if(profileDraft&&disk){profileDraft=null;try{localStorage.removeItem(profileDraftKey);}catch{}}
  const first=!started;
  close(studio);startExperience();render('own',owned);if(first)by('world-name').focus({preventScroll:true});notice(disk?(nameMatch?'Draft saved locally. Choose a different name before publishing.':'Draft saved on this device.'):'Storage unavailable here. Export a copy before closing.');
 }catch(err){by('studio-error').textContent=err.message;}};
 function syncExplorerAccess(){
   by('avatar-hit').hidden=!explorerProfileEnabled(started,mode);
   if(by('avatar-hit').hidden)avatarHover=false;
   by('hint').textContent=mode==='seed'||mode==='own'
     ?'Drag sideways to orbit or up and down to tilt. The view stays where you leave it. Tap the surface to walk, or use W, A, S, D. Press Space to toggle spinning.'
     :'Drag sideways to orbit or up and down to tilt. The view stays where you leave it. Tap the explorer to see their profile. Press Space to toggle spinning.';
 }
 const mine=by('my-profile'),editor=by('profile-editor'),editForm=by('profile-edit-form');
 const restore=by('profile-backup-dialog'),restoreForm=by('profile-backup-form');
 function paintIdentity(dialog,world,avatar,founder=false){
   const c=dialog.querySelector('canvas').getContext('2d');
   if(c){
    const palette=D.themes[world?.theme??'snow'],rule=world?.rule??'orbit';
    const spec=world?.style??legacyPlanetStyle(palette,rule),g=planetFrame(460,.35,.376,true);
    c.clearRect(0,0,640,288);c.save();c.translate(90,122);
    paintStyle(c,makeSurface(4300,spec.seed),g,spec,{rule});c.restore();
   }
   const slot=dialog.querySelector('.identity-avatar');slot.replaceChildren();
   if(founder){
    const img=document.createElement('img');img.className='particle-portrait';img.src=asset('./founder/particle-portrait.webp');
    img.alt='';img.decoding='async';slot.append(img);
   }else{
    const portrait=document.createElement('canvas'),look=appearance(avatar?.appearance);
    portrait.width=104;portrait.height=108;portrait.className='resident-portrait';portrait.setAttribute('aria-hidden','true');
    const drawPortrait=portrait.getContext('2d');
    if(drawPortrait)paintStudioExplorer(drawPortrait,52,94,{...look,outfit:avatar?.outfit},.32);
    slot.append(portrait);
   }
 }
 function paintSocial(list,links){
  list.replaceChildren();list.hidden=!links.length;
  for(const item of links){
   const link=document.createElement('a');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label',item.type);link.title=item.type;
   const icon=socialIcons.get(item.type);
   if(item.type==='GitHub'){
     const handle=/^https:\/\/github\.com\/([a-z0-9-]+)\/?$/i.exec(item.url)?.[1];
     if(handle)link.title='GitHub · @'+handle;
   }
   if(icon){const clone=icon.cloneNode();clone.width=20;clone.height=20;link.append(clone);}
   else link.textContent=item.type;
   list.append(link);
  }
 }
 const founderProfile={name:FIRST_WORLD.name,bio:'Founder of Arthera. I want to build a world out of particles.',links:seedSocial};
 let discoveryProfile=null;
 function showProfile(source=null){
  discoveryProfile=source;
  by('profile-scope').textContent=mode==='own'?'LOCAL PROFILE · THIS DEVICE':'PUBLIC PROFILE';
  const a=active?.avatar??founderProfile;
  paintIdentity(profile,active,a,mode==='seed');
  by('profile-name').textContent=a.name;by('profile-bio').textContent=a.bio;by('profile-bio').hidden=!a.bio;
  by('profile-handle').textContent=mode==='seed'?'@xindi · Particle':published?'@'+directoryWorldId(published)+' · '+published.world.name:active.name;
  paintSocial(by('profile-social'),a.links);by('profile-credit').hidden=mode!=='seed';
  const follow=by('profile-follow');follow.hidden=!published;
  const update=()=>{if(published){const saved=following.has(directoryWorldId(published));follow.textContent=saved?'Following':'Follow';follow.title='Saved on this device';follow.setAttribute('aria-pressed',String(saved));}};
  update();by('profile-visitor-status').textContent='';
  follow.onclick=()=>{if(published)by('profile-visitor-status').textContent=toggleFollowing(directoryWorldId(published));update();};
  by('world-note-open').hidden=!published;
  by('public-link-open').hidden=!published;
  by('own-avatar-library').hidden=mode!=='own';
  by('journey-places').hidden=mode!=='seed';
  by('journey-places').open=false;
  const plot=published?.world.pinnedPlot;
  const pinned=mode==='community'&&Number.isInteger(plot)?active?.marks.find(m=>m.building?.plot===plot):null;
  const feature=by('profile-landmark');
  feature.hidden=mode!=='seed'&&!pinned;
  by('profile-landmark-title').textContent=mode==='seed'?'Arthera Workshop':pinned?.text??'';
  by('profile-landmark-note').textContent=mode==='seed'?'See the featured work':pinned?.exhibit?.title??'Find it on the planet';
  feature.onclick=()=>{
    leaveProfile();
    if(mode==='seed'){showPublicLandmark('arthera',feature);return;}
    if(pinned){
      focusBuilding(pinned.building);
      if(pinned.exhibit)showExhibit(pinned);else exhibitPins.get(pinned.id)?.focus({preventScroll:true});
    }
  };
  by('profile-journey').hidden=mode!=='seed';by('profile-journey').open=false;
  by('profile-visit').hidden=!source;
  by('profile-visit').onclick=()=>{leaveProfile();by('world-name').focus({preventScroll:true});};
  open(profile);by('profile-name').focus({preventScroll:true});
 }
 function leaveProfile(){discoveryProfile=null;close(profile);}
 profile.addEventListener('close',()=>{
   if(profile.open||!discoveryProfile)return;
   const source=discoveryProfile;discoveryProfile=null;
   if(source==='search')openFinder(true);else openCommunity(true);
 });
 by('avatar-hit').onclick=e=>{
  // A reduced-motion walk can put the button under the finger before the
  // browser dispatches the tap's synthetic click. Never open the card for that tap.
  if(e.detail&&lastGroundTap&&performance.now()-lastGroundTap.time<380&&
     Math.hypot(e.clientX-lastGroundTap.x,e.clientY-lastGroundTap.y)<12)return;
  showProfile();
 };
 function drawMine(message=''){
   mine.querySelector('.identity-cover').hidden=!owned;
   if(owned)paintIdentity(mine,owned,owned.avatar);
   const identity=owned?.avatar??profileDraft;
   by('my-profile-title').textContent=identity?.name??'My profile';
   by('my-profile-summary').textContent=owned?.name??(identity?'Profile on this device · no planet yet':'Add your name, bio and links. A planet is optional.');
   by('my-profile-bio').textContent=identity?.bio??'';by('my-profile-bio').hidden=!identity?.bio;
   paintSocial(by('my-profile-social'),identity?.links??[]);
   by('profile-world').textContent=owned?'Enter my world':'Create my world';
   by('profile-edit').textContent=identity?'Edit profile':'Set up profile';
   by('profile-recovery').hidden=Boolean(identity);by('profile-sharing').hidden=!identity;
   by('profile-backup').hidden=!owned;
   const shareLabel=owned?'Share or publish my world':'Share my public profile';
   by('profile-share-open').setAttribute('aria-label',shareLabel);by('profile-share-open').title=shareLabel;

   by('my-profile-status').textContent=message||(!identity&&(!disk||!profileOnDisk)?'Saved data could not be read in this browser. If you opened Orbfolk inside another app, try the browser you originally used.':owned?(disk?'Saved on this device only.':'Changes are in this session only. Download a backup.'):(identity&&!profileOnDisk?'Profile available for this session only.':'Your changes stay on this device unless you choose to share.'));
 }
 function showMine(){
   drawMine();mine.querySelector('details').open=false;
   open(mine);by('my-profile-title').focus({preventScroll:true});
 }
 by('header-profile').onclick=showMine;
 by('profile-world').onclick=()=>{close(mine);openMine();};
 const importId=by('profile-import-id'),importStatus=by('profile-import-status'),importUse=by('profile-import-use');
 let candidate=null;
 function clearImport(){
   candidate=null;importStatus.textContent='';importUse.hidden=true;
 }
 function fillProfileFields(identity){
   by('profile-edit-name').value=identity?.name??'';by('profile-edit-bio').value=identity?.bio??'';
   for(const input of editForm.querySelectorAll('[data-social]'))input.value=identity?.links?.find(x=>x.type===input.dataset.social)?.url??'';
 }
 function openProfileEditor(importing=false){
   clearImport();importId.value='';by('profile-import-panel').hidden=!importing;
   fillProfileFields(owned?.avatar??profileDraft);
   by('profile-editor-title').textContent=owned||profileDraft?'Edit profile':'Set up profile';
   editForm.querySelector('details').open=false;by('profile-edit-error').textContent='';
   open(editor);(importing?importId:by('profile-edit-name')).focus();
 }
 function lookupPublicProfile(){
   clearImport();
   try{
     candidate=findPublicProfileDraft(importId.value,community,founderProfile);
     if(!candidate){importStatus.textContent='No published world matches that exact ID.';return;}
     const {worldName,id,profile:{name,bio,links}}=candidate;
     importStatus.textContent=name+' · '+worldName+' (@'+id+')'+(bio?' — '+bio:'')+(links.length?' · '+links.map(x=>x.type).join(', '):'');
     importUse.hidden=false;
   }catch{importStatus.textContent='This public profile cannot be imported. You can still enter your details manually.';}
 }
 by('profile-edit').onclick=()=>openProfileEditor();
 by('profile-import').onclick=()=>{if(!owned&&!profileDraft)openProfileEditor(true);};
 importId.addEventListener('input',clearImport);
 importId.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();lookupPublicProfile();}});
 by('profile-import-find').onclick=lookupPublicProfile;
 importUse.onclick=()=>{
   if(!candidate||owned||profileDraft)return;
   for(const input of editForm.querySelectorAll('[data-social]')){
     if(!input.value)input.value=candidate.profile.links.find(x=>x.type===input.dataset.social)?.url??'';
   }
   if(!by('profile-edit-name').value)by('profile-edit-name').value=candidate.profile.name;
   if(!by('profile-edit-bio').value)by('profile-edit-bio').value=candidate.profile.bio;
   clearImport();by('profile-import-panel').hidden=true;
   editForm.querySelector('details').open=true;
   by('profile-edit-name').focus();
 };
 editForm.addEventListener('invalid',e=>{if(e.target.matches('[data-social]'))editForm.querySelector('details').open=true;},true);
 editForm.onsubmit=e=>{
   e.preventDefault();
   if(!by('profile-import-panel').hidden){lookupPublicProfile();return;}
   try{
     const links=[];
     for(const input of editForm.querySelectorAll('[data-social]')){
       if(!input.value.trim())continue;
       const url=D.social(input.dataset.social,input.value.trim());
       if(!url){editForm.querySelector('details').open=true;input.focus();throw Error('Use an HTTPS profile address on '+input.dataset.social+'.');}
       links.push({type:input.dataset.social,url});
     }
     const data={name:by('profile-edit-name').value,bio:by('profile-edit-bio').value,links};
     if(owned)persist(updateProfile(owned,data));else saveProfileDraft(data);
     if(mode==='own'){
       active=owned;faces.splice(0,faces.length,...optionsForWorld(active));show(norm(Math.floor(turn/unit)),true);
       by('avatar-hit').setAttribute('aria-label','Open '+active.avatar.name+'’s profile');
     }
     close(editor);drawMine((owned?disk:profileOnDisk)?'Profile saved on this device. Nothing was published.':'Profile updated for this session only.');
   }catch(err){by('profile-edit-error').textContent=err.message;}
 };
 by('profile-backup').onclick=()=>{if(owned)writeFile(profileBackup(owned),'orbfolk-private-backup.json');};
 by('profile-restore-empty').onclick=by('profile-restore').onclick=()=>{
   restoreForm.reset();by('profile-backup-error').textContent='';
   by('profile-replace-label').hidden=!owned&&!profileDraft;by('profile-replace-confirm').required=Boolean(owned||profileDraft);
   open(restore);
 };
 restoreForm.onsubmit=async e=>{
   e.preventDefault();const input=by('profile-backup-file'),file=input.files[0],existing=owned,existingProfile=profileDraft,button=by('profile-restore-submit');
   if(!file||button.disabled)return;
   button.disabled=true;by('profile-backup-error').textContent='';
   try{
     if(file.size>BACKUP_LIMIT)throw Error('Choose a backup under 256 KiB.');
     const next=restoreProfileBackup(JSON.parse(await file.text()));
     if(!restore.open||input.files[0]!==file||owned!==existing||profileDraft!==existingProfile)return;
     if((owned||profileDraft)&&!by('profile-replace-confirm').checked)throw Error('Confirm that you want to replace your current draft.');
     localStorage.setItem(key,JSON.stringify(next));owned=next;disk=true;
     if(profileDraft){profileDraft=null;try{localStorage.removeItem(profileDraftKey);}catch{}}
     if(mode==='own')render('own',owned);
     close(restore);drawMine('Backup restored on this device. Nothing was published.');
   }catch(err){
     if(restore.open&&input.files[0]===file)by('profile-backup-error').textContent=err instanceof SyntaxError?'This is not a valid JSON file.':err.message;
   }finally{button.disabled=false;}
 };
 function setPublicAddress(item){
   const next=new URL(location.href);
   next.searchParams.delete('place');
   if(item)next.searchParams.set('world',item===FIRST_WORLD?'xindi':item.id);
   else next.searchParams.delete('world');
   if(next.href!==location.href)history.replaceState(history.state,'',next.href);
 }
 by('seed-return').onclick=()=>{
   close(by('community'));setPublicAddress(null);notice('');render('seed');by('world-name').focus({preventScroll:true});
 };
 const linkDialog=by('public-link-dialog'),linkLookup=by('public-link-lookup'),linkResult=by('public-link-result');
 const shareHandle=by('public-link-id'),linkStatus=by('public-link-status'),shareValue=by('public-link-value');
 function paintShareLink(url,context){
   shareValue.value=url??'';linkResult.hidden=!url;
   by('public-link-context').textContent=context??'';
   by('public-link-native').hidden=!url||typeof navigator.share!=='function';
 }
 function showShareLink({url,context,title='Share profile',lookup=false}={}){
   const prepare=lookup&&Boolean(owned);
   linkLookup.reset();linkStatus.textContent='';
   by('public-link-prepare').hidden=!prepare;
   by('public-link-existing').hidden=!lookup;by('public-link-existing').open=lookup&&!prepare;
   const heading=by('public-link-title');heading.textContent=title;
   paintShareLink(url,context);open(linkDialog);heading.focus({preventScroll:true});
 }
 by('profile-share-open').onclick=()=>showShareLink({lookup:true,title:owned?'Share your world':'Share my public profile'});
 by('profile-publish').onclick=()=>{if(owned){close(linkDialog);openPublicationPreview();}};
 by('public-link-open').onclick=()=>{
   const url=publicWorldLink(location.href,published,community);
   if(url)showShareLink({url,context:published.world.name+' · @'+directoryWorldId(published)});
 };
 shareHandle.oninput=()=>{paintShareLink();linkStatus.textContent='';};
 linkLookup.onsubmit=e=>{
   e.preventDefault();paintShareLink();
   const id=shareHandle.value.trim().toLowerCase().replace(/^@/,'');
   const entry=[FIRST_WORLD,...community].find(item=>directoryWorldId(item)===id);
   const url=entry&&publicWorldLink(location.href,entry,community);
   if(!url){linkStatus.textContent='No public profile found. Check the exact ID, or publish your world first.';return;}
   paintShareLink(url,entry.world.name+' · @'+id);linkStatus.textContent='';by('public-link-copy').focus({preventScroll:true});
 };
 by('public-link-copy').onclick=async()=>{
   const value=shareValue.value;if(!value)return;
   try{
    await navigator.clipboard.writeText(value);
    if(linkDialog.open&&shareValue.value===value)linkStatus.textContent='Public link copied.';
   }catch{
    if(linkDialog.open&&shareValue.value===value){shareValue.focus();shareValue.select();linkStatus.textContent='Copy the selected address to share it.';}
   }
 };
 by('public-link-native').onclick=async()=>{
   const url=shareValue.value;if(!url||typeof navigator.share!=='function')return;
   try{await navigator.share({url});}catch(error){
     if(error.name!=='AbortError'&&linkDialog.open&&shareValue.value===url)linkStatus.textContent='Sharing is unavailable here. Use Copy link instead.';
   }
 };
 linkDialog.addEventListener('close',()=>{paintShareLink();linkLookup.reset();linkStatus.textContent='';});

 function writeFile(body,name,compact=false){
  const u=URL.createObjectURL(new Blob([JSON.stringify({version:1,...body},null,compact?0:2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
 }
 const creativeDialog=by('creative-dialog');
 let receipt=null,creativeOutput=null,verified=null,lastUndo=null,creativeRead=0,reviewOnPlanet=false,keepVerifiedOnClose=false;
 const receiptSlot=w=>'particle-worlds-creative-'+w.id;
 function clearCreative(){
   verified=null;by('creative-review').hidden=true;by('creative-walk-play').hidden=true;by('creative-diff').replaceChildren();by('creative-error').textContent='';
 }
 function creativeError(err){by('creative-error').textContent=err instanceof SyntaxError?'Use a valid JSON proposal.':err.message;}
 function receiptFor(w){
   if(receipt?.worldId===w.id)return receipt;
   try{return JSON.parse(sessionStorage.getItem(receiptSlot(w)));}catch{return null;}
 }
 function refreshUndo(){
   by('creative-undo').hidden=!lastUndo;
 }
 by('creative-open').onclick=()=>{
   if(mode!=='own'||!owned)return;
   if(reviewOnPlanet){returnToProposal();return;}
   creativeRead++;clearCreative();creativeOutput=null;by('creative-output').hidden=true;
   by('creative-workspace').value='';by('creative-proposal').value='';by('creative-file').value='';
   by('creative-status').textContent='';refreshUndo();open(creativeDialog);
 };
 creativeDialog.addEventListener('close',()=>{
   creativeRead++;
   if(keepVerifiedOnClose){keepVerifiedOnClose=false;return;}
   if(!creativeDialog.open)clearCreative();
 });
 function returnToProposal(){
   if(!reviewOnPlanet)return;
   endWalk();reviewOnPlanet=false;by('creative-walk-preview').hidden=true;
   open(creativeDialog);by('creative-walk-play').focus();
 }
 by('creative-walk-back').onclick=returnToProposal;
 by('creative-walk-discard').onclick=()=>{
   endWalk();reviewOnPlanet=false;by('creative-walk-preview').hidden=true;clearCreative();
   notice('Proposal preview discarded. Nothing was saved.');by('creative-open').focus();
 };
 by('creative-walk-play').onclick=()=>{
   if(!verified||mode!=='own'||!owned)return;
   try{
     const p=planMoves(owned,verified.proof,verified.raw);
     if(!p.walk)return;
     const target=p.next.marks.find(m=>m.id===p.walk.spec.target);
     keepVerifiedOnClose=true;reviewOnPlanet=true;
     by('creative-walk-preview').hidden=false;close(creativeDialog);
     beginWalk(p.walk.spec,target,p.next.marks);
     by('creative-walk-back').focus({preventScroll:true});
   }catch(err){clearCreative();creativeError(err);}
 };
 by('creative-export').onclick=()=>{
   if(mode!=='own'||!owned)return;
   try{
     clearCreative();
     const prepared=makeWorkspace(owned,D.id());
     receipt=prepared.receipt;creativeOutput=prepared.data;
     try{sessionStorage.setItem(receiptSlot(owned),JSON.stringify(receipt));}catch{}
     by('creative-workspace').value=JSON.stringify(creativeOutput,null,2);
     by('creative-output').hidden=false;by('creative-status').textContent='Workspace ready. Ask your tool to return only the proposal object.';
   }catch(err){creativeError(err);}
 };
 by('creative-download').onclick=()=>{if(creativeOutput&&mode==='own')writeFile(creativeOutput,'particle-worlds-creative-workspace.json');};
 by('creative-proposal').oninput=()=>{creativeRead++;clearCreative();by('creative-file').value='';by('creative-status').textContent='';};
 by('creative-file').onchange=async()=>{
   const turn=++creativeRead,file=by('creative-file').files[0];
   clearCreative();by('creative-status').textContent='';by('creative-proposal').value='';
   if(!file)return;
   try{
     if(file.size>PROPOSAL_LIMIT)throw Error('The proposal is larger than 12 KB.');
     const contents=await file.text();
     if(turn!==creativeRead||!creativeDialog.open||by('creative-file').files[0]!==file)return;
     by('creative-proposal').value=contents;
   }catch(err){if(turn===creativeRead&&creativeDialog.open)creativeError(err);}
 };
 function readProposal(){
   const raw=by('creative-proposal').value;
   if(new TextEncoder().encode(raw).length>PROPOSAL_LIMIT)throw Error('The proposal is larger than 12 KB.');
   return JSON.parse(raw);
 }
 by('creative-check').onclick=()=>{
   if(mode!=='own'||!owned)return;
   clearCreative();by('creative-status').textContent='';
   try{
     const raw=readProposal(),proof=receiptFor(owned),plan=planMoves(owned,proof,raw);
     for(const d of plan.diff){
       const li=document.createElement('li');
       li.textContent=d.name+': Plot '+(d.from+1)+' → Plot '+(d.to+1);
       by('creative-diff').append(li);
     }
     if(plan.walk){
       const label=r=>r?r.name+' · Plot '+(r.plot+1)+' · '+r.speed+' · '+(r.arrival==='wave'?'wave':'stop'):'No saved route';
       const li=document.createElement('li');li.textContent='Walking route: '+label(plan.walk.from)+' → '+label(plan.walk.to);
       by('creative-diff').append(li);by('creative-walk-play').hidden=false;
     }
     verified={raw,proof,source:by('creative-proposal').value};
     by('creative-review').hidden=false;by('creative-status').textContent='Proposal checked. Your world has not changed.';
   }catch(err){creativeError(err);}
 };
 by('creative-apply').onclick=()=>{
   if(!verified||mode!=='own'||!owned||by('creative-proposal').value!==verified.source)return;
   try{
     const plan=planMoves(owned,verified.proof,verified.raw);
     persist(plan.next);lastUndo=plan.undo;
     receipt=null;try{sessionStorage.removeItem(receiptSlot(owned));}catch{}
     clearCreative();refreshUndo();close(creativeDialog);render('own',owned);
     const selected=plan.walk?.spec.target??plan.diff[0]?.id;
     if(selected)focusBuilding(owned.marks.find(m=>m.id===selected).building);
     notice(disk?'Proposal applied locally. You can undo it in Collaborate by file.':'Proposal applied for this session. Local storage is unavailable.');
   }catch(err){clearCreative();creativeError(err);}
 };
 by('creative-undo').onclick=()=>{
   if(!lastUndo||mode!=='own'||!owned)return;
   try{
     persist(undoMoves(owned,lastUndo));lastUndo=null;clearCreative();refreshUndo();
     render('own',owned);by('creative-status').textContent=disk?'Previous proposal changes restored.':'Previous changes restored for this session.';
   }catch(err){creativeError(err);}
 };
 by('review-open').onclick=()=>{
  by('file-input').value='';by('file-error').textContent='';open(fileDialog);
 };
 by('file-form').onsubmit=async e=>{
  e.preventDefault();const picked=by('file-input').files[0];if(!picked)return;
  try{
   if(picked.size>40000)throw Error('That file is too large for this prototype.');
   const data=D.file(JSON.parse(await picked.text()));if(!fileDialog.open||by('file-input').files[0]!==picked)return;
   if(!owned)throw Error('Create a world first.');D.accept(owned,data.piece);pending=data.piece;close(fileDialog);
   by('review-copy').textContent=pending.text;by('review-details').textContent=pending.shape+(pending.details?' · '+pending.details:'');by('review-author').textContent='From '+pending.author+' (name supplied by the visitor)';open(reviewDialog);
  }catch(err){if(fileDialog.open)by('file-error').textContent=err instanceof SyntaxError?'This file is not valid JSON.':err.message;}
 };
 by('accept-mark').onclick=()=>{
  if(!pending||!owned)return;
  try{persist(D.accept(owned,pending));pending=null;close(reviewDialog);render('own',owned);selectDistrict(2);notice(disk?'Landmark accepted and saved on this device.':'Landmark accepted. Export a copy to keep it.');}
  catch(err){by('review-author').textContent=err.message;}
 };
 reviewDialog.addEventListener('close',()=>{pending=null;});

 const submission=by('submission-dialog'),submissionForm=by('submission-form');
 const publicCanvas=by('public-world-canvas'),publicOrbit=by('public-orbit-controls'),publicPins=by('public-landmark-pins');
 let publicAngle=0,publicDrag=null,publicProjection=null;
 function paintPublicOrbit(candidate){
   const ctx=publicCanvas.getContext('2d');
   if(!ctx||!publicProjection)return;
   const {spec,points,marks}=publicProjection,shown=new Map((candidate.world.buildings??[]).map(b=>[b.plot,b]));
   const width=publicCanvas.width,height=publicCanvas.height,offset=22;
   const frame=planetFrame(width,publicAngle,.48,true);
   ctx.clearRect(0,0,width,height);
   ctx.save();ctx.translate(0,offset);
   paintStyle(ctx,points,frame,spec,{rule:candidate.world.rule});
   const positions=[];
   for(const {mark,pin} of marks){
     const view=projectedSite(customSite(mark.building),frame.project,width,publicAngle);
     pin.hidden=!view;
     if(!view)continue;
     const {x,y}=view, visible=shown.get(mark.building.plot);
     const radius=Math.hypot(x-frame.c,y-frame.cy);
     const ground=px=>y+(px-x)*(radius>frame.r*.8?(x-frame.c)/frame.r*.30:0);
     const f=terrainFoundation({ground:{x}},width,ground,.88*view.faceWidth);
     const pressed=String(Boolean(visible));
     pin.style.left=x/width*100+'%';
     pin.style.top=(y+offset-11)/height*100+'%';
     pin.setAttribute('aria-pressed',pressed);
     pin.dataset.onDisplay=pressed;
     positions.push({f,view,building:mark.building,visible});
   }
   positions.sort((a,b)=>a.view.depth-b.view.depth);
   for(const {f,view,building,visible} of positions){
     ctx.save();
     if(visible){
       const x=view.x,y=view.y-7;
       const glow=ctx.createRadialGradient(x,y,2,x,y,43);
       glow.addColorStop(0,'#fff1c2aa');glow.addColorStop(.52,'#fff7df35');glow.addColorStop(1,'#fff7df00');
       ctx.fillStyle=glow;ctx.fillRect(x-44,y-44,88,88);
     }else ctx.globalAlpha=.23;
     drawCampusOnTerrain(ctx,f,'custom',{...view,building,privateDoor:Boolean(visible)});
     ctx.restore();
   }
   ctx.restore();
   const buildings=shown.size,works=[...shown.values()].filter(b=>b.exhibit).length;
   const status=by('public-stage-status');
   const summary=buildings?buildings+' '+(buildings===1?'landmark':'landmarks')+' · '+works+' '+(works===1?'work':'works')+' on display':'Nothing on display yet. Faint markers are your local landmarks.';
   if(status.textContent!==summary)status.textContent=summary;
 }
 function rotatePublicOrbit(angle){
   if(!submission.open||!owned)return;
   publicAngle=angle%TAU;paintPublicOrbit(publicCandidate());
 }
 publicOrbit.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();rotatePublicOrbit(publicAngle+(e.key==='ArrowLeft'?-.6:.6));
 };
 publicOrbit.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
   publicDrag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:publicAngle,moved:false};
 };
 publicOrbit.onpointermove=e=>{
   if(e.pointerId!==publicDrag?.id)return;
   const x=e.clientX-publicDrag.x,y=e.clientY-publicDrag.y;
   if(!publicDrag.moved){
     if(Math.abs(x)<8||Math.abs(y)>Math.abs(x))return;
     publicDrag.moved=true;publicOrbit.setPointerCapture(e.pointerId);
   }
   rotatePublicOrbit(publicDrag.angle-x*.016);
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture','pointerleave'])publicOrbit.addEventListener(event,e=>{
   if(e.pointerId===publicDrag?.id&&(!publicDrag.moved||event!=='pointerleave'))publicDrag=null;
 });

 function publicCandidate(){
   const linkTypes=[...by('public-link-choices').querySelectorAll('input:checked')].map(input=>input.value);
   const id=by('submission-id').value.trim();
   const lists=by('public-building-choices');
   const buildingIds=[...lists.querySelectorAll('input[data-building]:checked')].map(input=>input.value);
   const exhibitIds=[...lists.querySelectorAll('input[data-exhibit]:checked')].map(input=>input.value);
   const pin=by('public-pin-building'),previous=pin.value;
   const candidates=owned.marks.filter(m=>buildingIds.includes(m.id)&&m.building&&!m.archived);
   by('public-pin-field').hidden=!candidates.length;
   if(pin.options.length!==candidates.length+1||candidates.some((m,i)=>pin.options[i+1]?.value!==m.id)){
     pin.replaceChildren(new Option('None',''),...candidates.map(m=>new Option(m.text,m.id)));
     if(candidates.some(m=>m.id===previous))pin.value=previous;
   }
   return publicCharacter(owned,id,{bio:by('public-bio').checked,linkTypes,buildingIds,exhibitIds,pinnedBuildingId:pin.value});
 }
 function validatedPublic(candidate){
   const c=parsePlanetPack(JSON.stringify(candidate));
   if(checkedWorldName(c.world.name))throw Error('This world name is already in the public directory. Rename your world before submitting.');
   if(community.some(x=>x.id===c.id))throw Error('That ID is already in the directory. Choose a different ID.');
   return c;
 }
 function previewPublic(){
   if(!owned)return;
   const candidate=publicCandidate(),problem=by('submission-error'),download=by('public-download');
   by('public-preview-name').textContent=candidate.name;
   by('public-preview-handle').textContent=candidate.world.name+(candidate.id?' · @'+candidate.id:'');
   const pinned=candidate.world.buildings?.find(item=>item.plot===candidate.world.pinnedPlot);
   const pinLabel=by('public-preview-pin');pinLabel.hidden=!pinned;pinLabel.textContent=pinned?'Pinned landmark: '+pinned.name:'';
   by('public-preview-bio').textContent=candidate.bio;by('public-preview-bio').hidden=!candidate.bio;
   const links=by('public-preview-links');links.replaceChildren();links.hidden=!candidate.links.length;
   for(const item of candidate.links){
     const row=document.createElement('li'),name=document.createElement('strong'),address=document.createElement('span');
     const icon=socialIcons.get(item.type);
     if(icon){const img=icon.cloneNode();img.width=18;img.height=18;name.append(img);}
     name.append(document.createTextNode(item.type));address.textContent=item.url;
     row.append(name,address);links.append(row);
   }
   paintPublicOrbit(candidate);
   const works=by('public-preview-exhibits');works.replaceChildren();
   for(const item of candidate.world.buildings??[]){
     if(!item.exhibit)continue;
     const li=document.createElement('li'),label=document.createElement('span'),card=document.createElement('div');
     label.className='folio';label.textContent=item.name;card.className='exhibit-card';
     paintExhibit(card,item.exhibit,{loadMetadata:false});
     li.append(label,card);works.append(li);
   }
   works.hidden=!works.children.length;
   problem.textContent='';download.disabled=true;
   if(!candidate.id)return;
   try{validatedPublic(candidate);download.disabled=false;}catch(err){problem.textContent=err.message;}
 }
 function clearPublicNext(){
   by('public-download-next').hidden=true;by('public-next-path').textContent='';
 }
 function openPublicationPreview(){
   if(!owned)return;
   clearPublicNext();
   submissionForm.reset();by('public-pin-building').replaceChildren(new Option('None',''));
   by('public-bio-choice').hidden=!owned.avatar.bio;
   const list=by('public-link-choices');list.replaceChildren();
   const buildings=by('public-building-choices');buildings.replaceChildren();
   publicPins.replaceChildren();publicDrag=null;by('public-identity-choices').open=false;
   const spec=owned.style??legacyPlanetStyle(D.themes[owned.theme],owned.rule);
   const marks=owned.marks.filter(m=>m.building&&!m.archived);
   publicProjection={spec,points:makeSurface(5000,spec.seed),marks:[]};
   publicAngle=marks.length?customSite(marks[0].building).longitude-Math.PI/2:0;
   by('public-landmark-empty').hidden=Boolean(marks.length);
   by('public-orbit-hint').textContent=marks.length?'Drag sideways or use arrow keys. Only lit landmarks are included.':'Drag sideways or use arrow keys to turn the planet.';
   for(const mark of marks){
     const label=document.createElement('label'),input=document.createElement('input');
     label.className='checkline';input.type='checkbox';input.value=mark.id;
     input.dataset.building='true';
     const row=document.createElement('div');row.className='public-landmark-option';
     label.append(input,document.createTextNode(mark.text));row.append(label);buildings.append(row);
     const pin=document.createElement('button');pin.type='button';pin.className='public-orbit-pin';
     pin.hidden=true;pin.setAttribute('aria-label','Show '+mark.text);pin.setAttribute('aria-pressed','false');
     pin.title=mark.text;publicPins.append(pin);publicProjection.marks.push({mark,pin});
     pin.onclick=()=>{input.checked=!input.checked;input.dispatchEvent(new Event('input',{bubbles:true}));};
     input.addEventListener('input',()=>{
       if(input.checked&&pin.hidden)publicAngle=customSite(mark.building).longitude-Math.PI/2;
     });
     if(mark.exhibit){
       const work=document.createElement('label'),choice=document.createElement('input');
       work.className='checkline exhibit-choice';choice.type='checkbox';choice.dataset.exhibit='true';
       choice.value=mark.id;choice.disabled=true;work.hidden=true;
       work.append(choice,document.createTextNode('Show work: '+mark.exhibit.title));row.append(work);
       input.addEventListener('input',()=>{choice.disabled=!input.checked;work.hidden=choice.disabled;if(choice.disabled)choice.checked=false;});
     }
   }
   for(const item of owned.avatar.links){
     const label=document.createElement('label'),input=document.createElement('input');
     label.className='checkline';input.type='checkbox';input.value=item.type;
     label.append(input,document.createTextNode(item.type));list.append(label);
   }
   by('public-choices-empty').hidden=Boolean(owned.avatar.bio||owned.avatar.links.length);
   paintIdentity(by('public-preview'),owned,owned.avatar);
   previewPublic();open(submission);
 }
 submissionForm.oninput=()=>{clearPublicNext();previewPublic();};
 submissionForm.onsubmit=e=>{
  e.preventDefault();
  if(!owned)return;
  try{
   const c=validatedPublic(publicCandidate());
   writeFile(c,c.id+'.json',true);
   by('public-next-path').textContent='community/characters/'+c.id+'.json';
   by('public-download-next').hidden=false;by('public-next-title').focus();
   drawMine('Public profile file prepared. Nothing was uploaded.');
  }catch(err){by('submission-error').textContent=err.message;}
 };
 submission.addEventListener('close',()=>{
   clearPublicNext();publicDrag=null;publicProjection=null;publicPins.replaceChildren();
   submissionForm.reset();by('public-link-choices').replaceChildren();by('public-building-choices').replaceChildren();by('public-preview-links').replaceChildren();by('public-preview-exhibits').replaceChildren();
   by('public-preview-bio').textContent='';by('public-download').disabled=true;
 });
 const pack=by('planet-pack-dialog'),packJSON=by('planet-pack-json'),packFile=by('planet-pack-file'),packStatus=by('planet-pack-status'),packPreview=by('planet-pack-preview');
 const packId=by('planet-pack-id'),packSourceLabel=by('planet-pack-source'),packClear=by('planet-pack-clear'),packGit=by('planet-pack-github');
 let checkedPack=null,packRead=0,packSource=null;
 function packEditorState(){
   packSourceLabel.hidden=!packSource;
   packSourceLabel.textContent=packSource?'Updating @'+packSource+' · keep this ID to preserve the link.':'';
   packClear.hidden=!packJSON.value;
   by('planet-pack-example').disabled=Boolean(packSource);
   packFile.disabled=Boolean(packSource);
 }
 function resetPack(){
   packRead++;checkedPack=null;packPreview.hidden=true;packStatus.textContent='';
   by('planet-pack-links').replaceChildren();by('planet-pack-plots').replaceChildren();
   packGit.hidden=true;packGit.removeAttribute('href');by('planet-pack-target').textContent='';
 }
 function clearPackEditor(){
   resetPack();packSource=null;packId.value='';packJSON.value='';packFile.value='';packEditorState();
 }
 by('planet-pack-open').onclick=()=>{clearPackEditor();by('planet-pack-published').open=false;open(pack);};
 pack.addEventListener('close',clearPackEditor);
 packJSON.addEventListener('input',()=>{resetPack();packEditorState();});
 packClear.onclick=()=>{clearPackEditor();packStatus.textContent='Editor cleared. No changes were published.';packJSON.focus();};
 function loadPublishedPack(){
   if(packJSON.value.trim()||packSource){
     packStatus.textContent='Copy or download any in-progress work, then clear the editor before loading another copy.';return;
   }
   const c=publishedPack(packId.value,community);
   if(!c){
     resetPack();packStatus.textContent=packId.value.trim().toLowerCase().replace(/^@/,'')==='xindi'?
       'Particle is the featured world and does not have a community pack.':
       'Enter the exact ID of a published community planet.';return;
   }
   packSource=c.id;const formatted=JSON.stringify(c,null,2);
   packJSON.value=new TextEncoder().encode(formatted).length<=PLANET_PACK_MAX_BYTES?formatted:JSON.stringify(c);
   packEditorState();validatePack();packJSON.focus();
 }
 by('planet-pack-load').onclick=loadPublishedPack;
 packId.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();loadPublishedPack();}});
 const samplePack={version:1,id:'quiet-harbor',name:'River',bio:'A quiet place for small projects.',outfit:'moss',
   appearance:{hair:'wave',glasses:'none',skin:'warm'},links:[],world:{name:'Quiet Harbor',palette:'tide',rule:'orbit',style:planetPresets.tide,buildings:[
     {name:'Harbor studio',style:'studio',colour:'sand',floors:2,plot:0,heading:0},
     {name:'Signal tower',style:'tower',colour:'ice',floors:3,plot:3,heading:1}
   ]}};
 function validatePack(){
   resetPack();
   try{
     const c=parsePlanetPack(packJSON.value);
     const target=packSubmissionTarget(c,packSource,community);
     if(worldNameConflict(c.world.name,[FIRST_WORLD,...community.filter(other=>other.id!==c.id)]))
       throw Error('Another published world already uses that name.');
     checkedPack=c;
     const w=communityWorld(c);
     paintIdentity(packPreview,w,w.avatar);
     by('planet-pack-name').textContent=w.name+' · @'+c.id+' · '+c.name;
     by('planet-pack-bio').textContent=c.bio;
     paintSocial(by('planet-pack-links'),c.links);
     const plots=by('planet-pack-plots');
     for(const mark of w.marks){
       const li=document.createElement('li'),b=mark.building;
       li.textContent='Plot '+(b.plot+1)+' · '+mark.text+' · '+b.style+', '+b.floors+' floor'+(b.floors===1?'':'s');
       if(mark.exhibit){const work=document.createElement('div');work.className='exhibit-card';paintExhibit(work,mark.exhibit);li.append(work);}
       plots.append(li);
     }
     const map=by('planet-pack-map');map.hidden=!w.marks.length;
     const ctx=map.getContext('2d');
     if(ctx){
       const size=map.width;ctx.clearRect(0,0,size,size);
       ctx.beginPath();ctx.arc(size/2,size/2,size*.46,0,TAU);ctx.strokeStyle='#62676d';ctx.stroke();
       ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='14px system-ui';
       for(const [i,p] of PLOT_MAP_POINTS.entries()){
         const occupied=w.marks.some(m=>m.building.plot===i);
         ctx.beginPath();ctx.arc(p.x*size,p.y*size,11,0,TAU);ctx.fillStyle=occupied?'#f3ede0':'#353940';ctx.fill();
         ctx.fillStyle=occupied?'#0d0e10':'#f3ede0';ctx.fillText(String(i+1),p.x*size,p.y*size);
       }
     }
     plots.hidden=!w.marks.length;by('planet-pack-empty').hidden=Boolean(w.marks.length);
     by('planet-pack-target').textContent=(target.existing?'Replace your existing file: ':'Add a new file: ')+target.path;
     if(target.existing){packGit.href='https://github.com/Cinsoul/Orbfolk/blob/main/'+target.path;packGit.hidden=false;}
     packStatus.textContent=target.existing?
       'Update preview. Only submit changes to your own existing file. Keep this ID to preserve the public link.':
       'New world preview. Nothing has been uploaded.';
     packPreview.hidden=false;
   }catch(e){packStatus.textContent=e.message;}
 }
 by('planet-pack-example').onclick=()=>{if(packSource)return;packJSON.value=JSON.stringify(samplePack,null,2);packEditorState();validatePack();};
 by('planet-pack-check').onclick=validatePack;
 packFile.addEventListener('change',async()=>{
   resetPack();const token=packRead,file=packFile.files[0];
   if(!file)return;
   if(file.size>PLANET_PACK_MAX_BYTES){packStatus.textContent='Keep the planet pack to 4 KiB or less.';return;}
   try{
     const value=await file.text();
     if(token===packRead&&pack.open){packJSON.value=value;packEditorState();validatePack();}
   }catch{if(token===packRead&&pack.open)packStatus.textContent='Could not open this file.';}
 });
 by('planet-pack-download').onclick=()=>{if(checkedPack)writeFile(checkedPack,checkedPack.id+'.json',true);};
 let directoryIndex=0,lastVisit=null,lastVisitSource=null,scope='following';
 const followingKey='orbfolk-following-v1';
 let following=new Set();try{following=readWorldFollowing(localStorage.getItem(followingKey),community);}catch{}
 function toggleFollowing(id){
   if(following.has(id))following.delete(id);
   else if(following.size<300)following.add(id);
   else return 'You can follow up to 300 worlds on this device.';
   try{localStorage.setItem(followingKey,JSON.stringify([...following]));return '';}
   catch{return 'Following updated for this visit only; browser storage is unavailable.';}
 }
 const communityDialog=by('community');
 function startExperience(withHint=false){
    if(started)return;
    started=true;if(mode==='seed')pause();document.body.dataset.entry='active';document.body.dataset.worldView=mode;
    by('start-explore').hidden=true;by('start-create').hidden=true;by('world-heading').hidden=false;by('header-actions').hidden=false;
    by('started-content').hidden=false;by('quiet-footer').hidden=false;by('orbit-banner').hidden=false;by('hint').hidden=false;syncExplorerAccess();canvas.tabIndex=0;
    if(withHint&&!seen&&!motion.matches){gesture.hidden=false;setTimeout(hideGesture,3500);}
    draw();scheduleIdle();
 }
 by('start-explore').onclick=()=>{startExperience(true);by('world-name').focus({preventScroll:true});};
 by('start-explore').disabled=false;
 by('start-create').textContent=owned?'Enter my world':'Create my world';
 by('start-create').onclick=openMine;
 by('start-create').disabled=false;
 function openCommunity(restoreVisit=false){
    startExperience();
    if(!restoreVisit){scope='following';directoryIndex=0;by('world-search').value='';by('world-flow').value='';}
    drawDirectory();open(communityDialog);
    const button=restoreVisit&&Array.from(by('community-list').querySelectorAll('button')).find(btn=>btn.dataset.world===lastVisit);
    (button||by('community-title')).focus({preventScroll:true});
 }
 by('community-open').onclick=()=>openCommunity();
 by('community-create').onclick=()=>{close(communityDialog);by('studio-open').click();};
 function visitPublished(c,source=null,{openProfileFirst=false}={}){
    startExperience();
    close(communityDialog);close(finder);
    lastVisit=source?directoryWorldId(c):null;lastVisitSource=source;
    if(c===FIRST_WORLD){render('seed');notice('Visiting '+FIRST_WORLD.world.name+'.');}
    else{
     render('community',communityWorld(c),c);
     notice('Visiting a reviewed community profile.');
    }
    setPublicAddress(c);by('discovery-return').hidden=!lastVisit;by('discovery-return').textContent=source==='search'?'Back to search':'Back to other worlds';
    if(openProfileFirst)showProfile(source);else by('world-name').focus();
 }
 function drawDirectory(){
  const query=by('world-search').value, visibility=discoveryVisibility(community.length+1);
  const followingView=scope==='following', emptyFollowing=followingView&&following.size===0&&!query.trim();
  by('community-following').setAttribute('aria-pressed',String(followingView));by('community-all').setAttribute('aria-pressed',String(!followingView));
  by('community-follow-empty').hidden=!emptyFollowing;
  by('community-first').hidden=followingView||community.length>0||Boolean(query.trim());
  by('discovery-controls').hidden=false;by('world-flow-label').hidden=!visibility.flow;
  const {items,current,pages,total}=directoryPage(community,{query,flow:visibility.flow?by('world-flow').value:'',page:directoryIndex,following:followingView?following:null});
  directoryIndex=current;
  by('discovery-status').hidden=emptyFollowing;
  by('discovery-status').textContent=total+' '+(total===1?'world':'worlds')+(pages>1?' · Page '+(current+1)+' of '+pages:'');
  by('discovery-pages').hidden=pages<=1;
  by('discovery-prev').disabled=current===0;by('discovery-next').disabled=current+1>=pages;
  by('community-empty').hidden=emptyFollowing||total!==0;
  const list=by('community-list');list.replaceChildren();
  for(const c of items){
   const entry=document.createElement('article'),name=document.createElement('h3'),note=document.createElement('p'),visit=document.createElement('button'),label=document.createElement('p'),follow=document.createElement('button');
   const id=directoryWorldId(c), saved=following.has(id);
   entry.className='community-card';label.className='folio';label.textContent=c.name+' · @'+id;
   name.textContent=c.world.name;note.className='soft';note.textContent=c.bio||'No bio shared.';
   visit.type='button';visit.className='secondary';visit.textContent='View profile';visit.setAttribute('aria-label','View '+c.name+'’s profile');visit.dataset.world=id;
   visit.onclick=()=>visitPublished(c,'community',{openProfileFirst:true});
   follow.type='button';follow.className='text-action';follow.textContent=saved?'Unfollow':'Follow';follow.dataset.follow=id;
   follow.setAttribute('aria-label',(saved?'Unfollow ':'Follow ')+c.world.name);
   follow.onclick=()=>{
     const note=toggleFollowing(id);drawDirectory();
     if(note){by('discovery-status').hidden=false;by('discovery-status').textContent=note;}
     const next=Array.from(by('community-list').querySelectorAll('[data-follow]')).find(btn=>btn.dataset.follow===id);
     (next||by('community-following')).focus({preventScroll:true});
   };
   const planet=document.createElement('span');planet.className='directory-orb';planet.setAttribute('aria-hidden','true');
   planet.dataset.flow=c.world.rule;planet.style.setProperty('--world-tone',c.world.style?.colors[0]??'rgb('+D.themes[c.world.palette].join(',')+')');
   const actions=document.createElement('div');actions.className='community-card-actions';actions.append(visit,follow);
   entry.append(planet,label,name,note,actions);list.append(entry);
  }
 }
 function switchScope(value){scope=value;directoryIndex=0;by('world-search').value='';by('world-flow').value='';drawDirectory();}
 by('community-following').onclick=()=>switchScope('following');
 by('community-all').onclick=()=>switchScope('all');
 by('community-browse').onclick=()=>{switchScope('all');by('world-search').focus();};
 function refilter(){directoryIndex=0;drawDirectory();}
 by('world-search').oninput=()=>{if(by('world-search').value.trim())scope='all';refilter();};by('world-flow').onchange=refilter;
 for(const [id,delta] of [['discovery-prev',-1],['discovery-next',1]])by(id).onclick=()=>{
   directoryIndex+=delta;drawDirectory();
   by('community-list').querySelector('button')?.focus();
 };
 const finder=by('world-finder'),finderQuery=by('finder-query'),finderList=by('finder-results');
 let finderPage=0;
 function drawFinder(){
   const query=finderQuery.value.trim(),status=by('finder-status');
   finderList.replaceChildren();by('finder-pages').hidden=true;
   if(!query){status.textContent='Search the public directory. Private drafts never appear here.';return;}
   const {items,current,pages,total}=findPublicWorlds(community,query,{page:finderPage});
   finderPage=current;
   status.textContent=total?total+(total===1?' world found':' worlds found')+(pages>1?' · Page '+(current+1)+' of '+pages:''):'No public worlds found. Try a different name or ID.';
   by('finder-pages').hidden=pages<=1;
   by('finder-prev').disabled=current===0;by('finder-next').disabled=current+1>=pages;
   for(const item of items){
     const row=document.createElement('li'),button=document.createElement('button'),title=document.createElement('strong'),id=document.createElement('span');
     title.textContent=item.world.name;id.textContent='@'+directoryWorldId(item);
     button.type='button';button.dataset.world=directoryWorldId(item);
     button.onclick=()=>visitPublished(item,'search',{openProfileFirst:true});
     button.append(title,id);row.append(button);finderList.append(row);
   }
 }
 function openFinder(restore=false){
   if(!restore){finderQuery.value='';finderPage=0;}
   drawFinder();open(finder);
   const result=restore&&[...finderList.querySelectorAll('button')].find(button=>button.dataset.world===lastVisit);
   (result||finderQuery).focus({preventScroll:true});
 }
 by('header-search').onclick=()=>openFinder();
 finderQuery.oninput=()=>{finderPage=0;drawFinder();};
 by('finder-form').onsubmit=e=>{e.preventDefault();if(finderList.children.length===1&&by('finder-pages').hidden)finderList.querySelector('button').click();else finderList.querySelector('button')?.focus();};
 for(const [id,delta] of [['finder-prev',-1],['finder-next',1]])by(id).onclick=()=>{
   finderPage+=delta;drawFinder();finderList.querySelector('button')?.focus();
 };
 by('discovery-return').onclick=()=>lastVisitSource==='search'?openFinder(true):openCommunity(true);
 drawDirectory();


 const campusRoom=by('landmark-room'),places=by('journey-places'),landmarkPins=new Map();
 for(const [id,place] of Object.entries(LANDMARKS)){
   const pin=document.createElement('button'),label=document.createElement('span');
   pin.type='button';pin.className='campus-pin';pin.hidden=true;pin.dataset.landmark=id;pin.setAttribute('aria-label','Enter '+place.title);label.textContent=place.label+({bayes:' · 2022',essec:' · 2024',arthera:' · 2025'}[id]??'');pin.append(label);viewport.append(pin);landmarkPins.set(id,pin);
 }
 let surfaceMemory=null,campusOpener=null,viewer=null,landmarkId=null;
 function setCampus(view){
   for(const b of campusRoom.querySelectorAll('[data-campus-view]'))b.setAttribute('aria-pressed',String(b.dataset.campusView===view));
   by('campus-canvas').setAttribute('aria-label',LANDMARKS[landmarkId].title+' · '+(view==='study'?LANDMARKS[landmarkId].inside:'Exterior')+' illustration');
   viewer.show(view,landmarkId);
 }
 for(const b of campusRoom.querySelectorAll('[data-campus-view]'))b.onclick=()=>setCampus(b.dataset.campusView);
 const workshopDialog=by('workshop-brief-dialog'),workshopForm=by('workshop-brief-form');
 const crew=initWorkshopCrew(by('workshop-crew'),{sendWorker,onChange:()=>{if(selectedSurfaceWorker)paintSurfaceWorker();}});
 const card=by('surface-crew-card'),cardContent=by('surface-crew-content'),roster=by('local-crew-dialog');
 function selectSurfaceWorker(id,focus=true){
   const worker=surfaceTeam.workers.find(w=>w.id===id&&visibleWorker(w));
   if(!worker)return;
   if(selectedSurfaceWorker!==id)crewCardKey='';
   selectedSurfaceWorker=id;card.hidden=false;paintSurfaceWorker();
   if(focus)by('surface-crew-name').focus({preventScroll:true});
 }
 function dismissCrewCard(focus=true){
   const worker=surfaceTeam.workers.find(w=>w.id===selectedSurfaceWorker);
   by('surface-crew-card').hidden=true;selectedSurfaceWorker=null;crewCardKey='';
   if(focus)(worker&&!worker.el.hidden?worker.el:canvas).focus({preventScroll:true});
 }
 by('surface-crew-close').onclick=()=>dismissCrewCard();
 for(const b of document.querySelectorAll('[data-find-worker]'))b.onclick=()=>{
   leaveProfile();selectSurfaceWorker(b.dataset.findWorker);
 };
 card.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dismissCrewCard();}});
 const stationName=w=>typeof w.job?.station==='object'?w.job.station.label:CREW_STATIONS[w.job?.station]?.label;
 const cardLine=(type,value)=>{
   const node=document.createElement(type);node.textContent=value;cardContent.append(node);return node;
 };
 function cardButton(text,action){
   const b=cardLine('button',text);b.className='primary';b.type='button';b.onclick=action;return b;
 }
 function cardForm(label,type,action){
   const form=document.createElement('form'),field=document.createElement('label');
   const input=document.createElement(type==='area'?'textarea':'input'),error=document.createElement('p'),button=document.createElement('button');
   field.textContent=label.name;input.required=true;
   if(type==='area'){input.rows=3;input.maxLength=8192;input.spellcheck=false;}
   else if(type==='number'){input.type='number';input.min='1';input.max='9999999';input.step='1';input.inputMode='numeric';input.placeholder='e.g. 25';}
   else input.maxLength=100;
   field.append(input);error.className='error';error.setAttribute('role','status');
   button.type='submit';button.className='primary';button.textContent=label.button;
   form.append(field,error,button);cardContent.append(form);
   form.onsubmit=e=>{
    e.preventDefault();error.textContent='';
    try{if(action(input.value)===false)throw Error('This action is not ready. Check the current work first.');}
    catch(e){error.textContent=e.message;}
   };
   return {form,button,input};
 }
 function showToolBrief(){
   const help=document.createElement('details'),summary=document.createElement('summary');
   summary.textContent='Use your own AI or editor';help.append(summary);
   const select=(title,values,initial)=>{
     const label=document.createElement('label'),field=document.createElement('select');label.textContent=title;
     for(const [id,name] of Object.entries(values)){const option=document.createElement('option');option.value=id;option.textContent=name;field.append(option);}
     field.value=initial;label.append(field);help.append(label);return field;
   };
   const role=select('Task',TASK_ROLES,'creative'),tool=select('Tool',TASK_TOOLS,'any');
   const tip=document.createElement('p');tip.className='soft';tip.textContent='Downloads one brief with public PR evidence. No account is connected.';
   const b=document.createElement('button');b.className='text-action';b.type='button';b.textContent='Download task brief';
   b.onclick=()=>crew.downloadBrief(role.value,tool.value);help.append(tip,b);cardContent.append(help);return help;
 }
 function showSource(entry){
   if(!entry)return;
   const a=cardLine('a','View GitHub evidence ↗');
   a.href=entry.url;a.target='_blank';a.rel='noopener noreferrer';a.className='text-action';
 }
 function showDelivery(delivery){
   if(!delivery)return;
   cardLine('strong',delivery.title);
   const d=cardLine('details',''),summary=document.createElement('summary'),shots=document.createElement('ol'),post=document.createElement('p');
   summary.textContent='Storyboard and draft';post.textContent=delivery.post;
   for(const shot of delivery.shots){const li=document.createElement('li');li.textContent=shot;shots.append(li);}
   d.append(summary,shots,post);
 }
 function paintSurfaceWorker(){
   const w=surfaceTeam.workers.find(w=>w.id===selectedSurfaceWorker&&visibleWorker(w));
   if(!w)return;
   const source=w.worldId?null:crew.snapshot();
   const kind=w.worldId?(w.state!=='roaming'?'progress':w.task?.done?'done':'local'):crewAction(w.id,source,w.state);
   const role=w.role??(w.id==='rivet'?'Engineering':'Showcase');
   const name=w.name??(w.id==='rivet'?'Rivet':'Frame');
   const fail=crewDelivery?.id===w.id&&crewDelivery.result?.startsWith('Work paused');
   const blocked=kind==='recheck'||(kind==='assign'&&fail);
   const status=w.state==='heading'?'Walking to '+stationName(w):w.state==='working'?
      (w.worldId?'At '+stationName(w)+' · waiting for you to mark it done':(crewDelivery?.label??'Working')+'…'):
      w.worldId?(w.task?.done?'Marked done by you':'Roaming · no active task'):
      blocked?(source.note||'The source needs a new check before work can continue'):
      kind==='source'?(source.item.count+' passing checks · '+source.item.revision):
      kind==='result'?'Ready in the showcase · private preview':
      kind==='approve'?(source.origin==='starter'?'Private demo outline ready for review':'Draft ready for your review'):
      kind==='showcase'?'Approved for private preview':
      kind==='import'?(source.phase==='returned'?'Returned for a showcase revision':'Engineering checked · waiting for the creative draft'):
      kind==='waiting'?'Waiting for Rivet to verify a PR':
      kind==='progress'?'Working on the current revision…':'Roaming · no active work order';
   const task=w.worldId?(w.task?.title??''):source.item?.title||
      (['heading','working'].includes(w.state)?crewDelivery?.label??'':'');
   const taskLine=by('surface-crew-task');taskLine.hidden=!task;
   for(const [id,value] of [['surface-crew-role',role],['surface-crew-name',name],['surface-crew-status',status],['surface-crew-task',task]]){
     const node=by(id);if(node.textContent!==value)node.textContent=value;
   }
   const key=JSON.stringify([w.id,kind,w.state,w.task?.done,source?.phase,source?.returnedTo,source?.item?.sha,source?.delivery?.title,source?.delivery?.post,source?.origin]);
   if(key===crewCardKey)return;
   const restoreFocus=cardContent.contains(document.activeElement);
   crewCardKey=key;cardContent.replaceChildren();
   if(restoreFocus)by('surface-crew-name').focus({preventScroll:true});
   if(w.worldId){
     if(w.state==='working'){cardButton('Mark complete',()=>{w.task.done=true;surfaceTeam.finish(w.id);paintSurfaceWorker();draw();restart();});return;}
     if(kind==='progress')return;
     const options=crewPlaces();
     let select;
     const {form,button}=cardForm({name:'Task',button:'Assign task'},'text',title=>{
       const task=crewTask(title,select.value,crewPlaces());if(!task)throw Error('Enter a task and choose an available place.');
       const destination=crewPlaces().find(p=>p.id===task.placeId);
       w.task={...task,done:false};
       const assigned=surfaceTeam.assign(w.id,destination,()=>{paintSurfaceWorker();},motion.matches);
       if(assigned){paintSurfaceWorker();draw();restart();}
       return assigned;
     });
     const label=document.createElement('label');label.textContent='Work site';select=document.createElement('select');
     for(const option of options){const opt=document.createElement('option');opt.value=option.id;opt.textContent=option.label;select.append(opt);}
     label.append(select);form.insertBefore(label,button);return;
   }
   if(kind==='assign')cardForm({name:'Orbfolk pull request',button:'Assign check'},'number',value=>crew.assign(Number(value)));
   if(kind==='recheck')cardButton('Check latest revision',()=>crew.assign());
   if(kind==='source'){
     showSource(source.item);
     if(source.item.sha&&surfaceTeam.workers.some(worker=>worker.id==='frame'&&visibleWorker(worker))){
       const next=cardButton('View Frame’s handoff',()=>selectSurfaceWorker('frame'));
       next.className='text-action';
     }
   }
   if(kind==='import'){
     if(source.phase==='review')cardButton('Prepare local demo outline',()=>crew.sendDraft());
     const help=showToolBrief();
     const {form}=cardForm({name:'Creative result JSON',button:'Review draft'},'area',value=>Boolean(crew.importDelivery(value)));
     help.append(form);
   }
   if(kind==='approve'||kind==='showcase'||kind==='result'){
     showSource(source.item);
     showDelivery(source.delivery);
     if(kind==='approve')cardButton('Approve private preview',()=>crew.approve());
     if(kind==='showcase')cardButton('Bring to showcase',()=>crew.showcase());
     if(kind==='approve')showToolBrief();
   }
 }
 function crewPlaces(){
   const ground={id:'surface',label:'On the planet',point:worldPoint({longitude:1.47,latitude:1.10})};
   return [ground,...(owned?.marks??[]).filter(m=>m.building&&!m.archived).map(m=>{
    const site=customSite(m.building);
    return {id:m.id,label:m.text,point:worldPoint({...site,longitude:site.longitude+.22,latitude:site.latitude+.21})};
   })];
 }
 function paintRoster(){
   const workers=surfaceTeam.workers.filter(w=>w.worldId===owned?.id&&w.worldId);
   const list=by('local-crew-list');list.replaceChildren();
   for(const w of workers){
     const row=document.createElement('li'),b=document.createElement('button');
     b.type='button';b.className='text-action';b.textContent=w.name+' · '+w.role;
     b.onclick=()=>{close(roster);selectSurfaceWorker(w.id);};row.append(b);list.append(row);
   }
   by('local-crew-fields').hidden=workers.length>=CREW_LIMIT;
   return workers;
 }
 by('local-crew-open').onclick=()=>{
   if(mode!=='own'||!owned)return;
   by('local-crew-form').reset();by('local-crew-error').textContent='';paintRoster();open(roster);
 };
 by('local-crew-form').onsubmit=e=>{
   e.preventDefault();if(mode!=='own'||!owned)return;
   const workers=paintRoster(),candidate=crewMember(Object.fromEntries(['name','role','uniform'].map(k=>[k,by('local-crew-'+k).value])));
   if(!candidate||workers.length>=CREW_LIMIT||workers.some(w=>w.name.toLowerCase()===candidate.name.toLowerCase())){
     by('local-crew-error').textContent='Use a unique worker name and a short responsibility.';return;
   }
   surfaceTeam.add(D.id(),{...candidate,worldId:owned.id},workers.length);
   e.target.reset();paintRoster();draw();restart();
 };
 function sendWorker(id,station,label,work,after=()=>{},{follow=true}={}){
   const version=++crewRunVersion;
   if(campusRoom.open)campusRoom.close();
   crewDelivery={id,label,result:''};
   if(follow)selectSurfaceWorker(id,false);
   const ok=surfaceTeam.assign(id,station,async()=>{
     let success=false;try{success=await work();}catch{}
     if(version!==crewRunVersion)return;
     surfaceTeam.finish(id);
     crewDelivery.result=success?(id==='rivet'?'Checks passed · ready for creative handoff':'Draft verified · ready in the work orders'):
       'Work paused · open the work order for details';
     paintSurfaceWorker();draw();restart();after(success);
   },motion.matches);
   if(!ok)return false;
   paintSurfaceWorker();draw();restart();
   return true;
 }

 function draftWorkshop(){
   const draft=workshopBrief(location.href,by('workshop-topic').value,by('workshop-proposal').value);
   by('workshop-draft').value=draft??'';
   by('workshop-copy').disabled=!draft;
   by('workshop-brief-status').textContent='';
 }
 by('workshop-collab').onclick=()=>{workshopForm.reset();draftWorkshop();open(workshopDialog);by('workshop-proposal').focus();};
 workshopForm.oninput=draftWorkshop;
 workshopForm.onsubmit=async e=>{
   e.preventDefault();
   const draft=workshopBrief(location.href,by('workshop-topic').value,by('workshop-proposal').value);
   if(!draft)return;
   try{await navigator.clipboard.writeText(draft);if(workshopDialog.open&&by('workshop-draft').value===draft)by('workshop-brief-status').textContent='Draft copied. Nothing was sent.';}
   catch{if(workshopDialog.open&&by('workshop-draft').value===draft){by('workshop-draft').focus();by('workshop-draft').select();by('workshop-brief-status').textContent='Copy the selected draft. Nothing was sent.';}}
 };
 workshopDialog.addEventListener('close',()=>{workshopForm.reset();draftWorkshop();});
 function shareLandmark(id){
   showShareLink({url:publicLandmarkLink(location.href,id),title:'Share landmark',context:LANDMARKS[id].title});
 }
 by('workshop-share').onclick=()=>shareLandmark('arthera');
 by('lab-share').onclick=()=>shareLandmark('particle-lab');
 const workshopTools=by('workshop-tools'),campusContent=by('campus-content'),roomToggle=by('workshop-room-open');
 const showCampusView=()=>{
   if(!viewer)viewer=bayesViewer(by('campus-canvas'));
   setCampus(LANDMARKS[landmarkId].inside?'study':'exterior');
 };
 function paintWorkshop(){
   paintExhibit(by('workshop-exhibit'),ARTHERA_WEBSITE,{
     image:asset('./workshop/arthera-website-preview.webp'),caption:'Arthera — Verifiable intelligence for real work',showAction:true
   });
   paintExhibit(by('workshop-repository'),FEATURED_EXHIBIT,{showAction:true});
 }
 roomToggle.onclick=()=>{
   if(landmarkId!=='arthera'||!campusRoom.open)return;
   campusContent.hidden=!campusContent.hidden;
   roomToggle.setAttribute('aria-expanded',String(!campusContent.hidden));
   roomToggle.textContent=campusContent.hidden?'Explore the building':'Hide building view';
   if(!campusContent.hidden){
     showCampusView();
     by('campus-canvas').focus({preventScroll:true});
     campusContent.scrollIntoView({block:'nearest'});
   }
 };
 function enterCampus(e){showPublicLandmark(e.currentTarget.dataset.landmark,e.currentTarget);}
 by('work-flower').onclick=()=>showPublicLandmark('arthera',by('work-flower'),{workKey:'aria-code'});
 function showPublicLandmark(id,opener,{workKey}={}){
   if(mode!=='seed'||campusRoom.open||!Object.hasOwn(LANDMARKS,id))return;
   landmarkId=id;
   const item=LANDMARKS[id];
   const isWorkshop=id==='arthera';
   by('workshop-visit').hidden=!isWorkshop;
   campusRoom.classList.toggle('is-workshop',isWorkshop);
   campusRoom.setAttribute('aria-labelledby',isWorkshop?'workshop-heading':'campus-title');
   campusContent.hidden=isWorkshop;workshopTools.open=false;by('workshop-site').open=false;
   roomToggle.setAttribute('aria-expanded','false');roomToggle.textContent='Explore the building';
   if(isWorkshop)paintWorkshop();
   by('particle-lab-journal').hidden=id!=='particle-lab';
   campusOpener=opener;surfaceMemory=rememberSurface({turn,tilt,phase,spinning,resumeAt});
   by('campus-meta').textContent=isWorkshop?'PARTICLE':item.meta;by('campus-title').textContent=item.title;
   by('campus-role').textContent=item.role;by('campus-description').textContent=item.description;
   by('campus-mark').src=asset('./'+item.mark);by('campus-mark').alt=item.markAlt;
   by('campus-canvas').setAttribute('aria-label',item.title+' · interactive model');
   by('campus-inside').hidden=!item.inside;
   by('campus-inside').textContent=item.inside||'Interior';
   const sources=by('campus-sources');sources.replaceChildren();
   for(const [label,url] of item.links){
     if(sources.childNodes.length)sources.append(' · ');
     const link=document.createElement('a');link.textContent=label;link.href=url;sources.append(link);
   }
   interruptIdle();campusRoom.showModal();
   campusRoom.scrollTop=0;
   if(isWorkshop){
     const featured=workKey&&flowerWork?.key===workKey
       ?by('workshop-repository').querySelector('a'):null;
     if(featured){featured.focus({preventScroll:true});featured.scrollIntoView({block:'nearest'});}
     else by('workshop-heading').focus({preventScroll:true});
   }else{showCampusView();by('campus-close').focus();}
 }
 for(const pin of landmarkPins.values())pin.onclick=enterCampus;
 by('journey-enter').onclick=enterCampus;
 for(const b of places.querySelectorAll('[data-landmark]'))b.onclick=e=>{
   leaveProfile();enterCampus(e);
 };
 by('campus-close').onclick=()=>campusRoom.close();
 let openCommunityFromPlaza=false;
 by('plaza-community').onclick=()=>{
   if(landmarkId!=='particle-lab'||!campusRoom.open)return;
   openCommunityFromPlaza=true;campusRoom.close();
 };
 campusRoom.addEventListener('close',()=>{
   crew.close();
   workshopTools.open=false;
   if(!surfaceMemory)return;
   ({turn,tilt,phase,spinning,resumeAt}=returnToSurface(surfaceMemory,performance.now()));
   grab=null;last=0;surfaceMemory=null;
   show(norm(Math.floor(turn/unit)));draw();restart();
   if(openCommunityFromPlaza){
     openCommunityFromPlaza=false;campusOpener=null;
     if(publicLandmarkAt(location.href))setPublicAddress(FIRST_WORLD);
     openCommunity();return;
   }
   if(campusOpener&&places.contains(campusOpener)&&mode==='seed'){
     // Return to the exact shortcut when the visit began in the guide.
     open(profile);places.open=true;campusOpener.focus({preventScroll:true});
   }else{
     const target=campusOpener===by('profile-landmark')?by('avatar-hit'):campusOpener?.hidden?canvas:campusOpener;
     target?.focus({preventScroll:true});
   }
   campusOpener=null;
   if(publicLandmarkAt(location.href))setPublicAddress(FIRST_WORLD);
 });
 let avatarHover=false;
 by('avatar-hit').addEventListener('pointerenter',()=>{avatarHover=true;});
 by('avatar-hit').addEventListener('pointerleave',()=>{avatarHover=false;});
 by('avatar-hit').hidden=true;
 canvas.hidden=false;by('planet').classList.add('ready');
 show(0);resize();new ResizeObserver(resize).observe(canvas);restart();
 mountResidentNotes({reviewed:community,getWorld:()=>published,getPlace:()=>landmarkId,
   getWork:b=>b.dataset.workKey??(mode==='community'&&exhibitPart?.exhibit?'plot-'+exhibitPart.building.plot:null),href:()=>location.href});
 const fromLink=publicWorldAt(location.href,community),fromPlace=publicLandmarkAt(location.href);
 if(fromLink){
   visitPublished(fromLink);
   if(fromLink===FIRST_WORLD&&fromPlace){
     history.replaceState(history.state,'',publicLandmarkLink(location.href,fromPlace));
     showPublicLandmark(fromPlace,by('world-name'));
   }
 }
 else if(fromLink===null){
   setPublicAddress(null);
   by('discovery-notice').hidden=false;openCommunity();
 }else if(location.hash==='#community')openCommunity();
})();
