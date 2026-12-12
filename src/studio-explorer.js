// One lightweight voxel explorer for the studio and the owner’s world.
// The founder model and the welcome walker use separate renderers.
const coats={
 sand:{coat:'#f1eadc',shadow:'#a99cb0',trim:'#504b5c'},
 moss:{coat:'#b5dfbd',shadow:'#5f8871',trim:'#344c45'},
 lilac:{coat:'#d4cbf8',shadow:'#8d7caf',trim:'#51476c'},
};
const shades={porcelain:'#fff0ca',warm:'#dba174',brown:'#a26b4a',deep:'#69422e'};
const HAIR='#382c2a',BOOT='#eae7df';
// Each row is a real box: center X, minimum Y, center Z, width, height, depth.
const box=(x,y,z,w,h,d,paint)=>({x,y,z,w,h,d,paint});
export function explorerParts({outfit='sand',skin='porcelain',hair='none',glasses='none'}={}){
 const m=Object.hasOwn(coats,outfit)?coats[outfit]:coats.sand,face=Object.hasOwn(shades,skin)?shades[skin]:shades.porcelain;
 const parts=[];
 for(const side of [-1,1]){
  const x=side*.37,z=side*.075;
  parts.push({...box(x,0,z+.105,.48,.23,.76,BOOT),limb:'boot',side},
   {...box(x,.23,z,.39,.87,.47,m.trim),limb:'leg',side},
   {...box(side*.78,1.05,-.01,.25,.30,.34,face),limb:'arm',side},
   {...box(side*.76,1.35,-.02,.32,.69,.46,m.coat),limb:'arm',side});
 }
 parts.push(
  box(0,1.02,0,1.22,1.12,.71,m.coat),
  box(.04,1.12,.371,.075,.77,.038,m.shadow),
  box(-.18,1.31,.373,.30,.16,.037,m.shadow),
  box(0,1.27,-.42,.79,.83,.34,m.shadow),
  box(0,2.04,-.04,1.30,1.14,1.02,m.shadow),
  box(0,2.18,.18,1.06,.86,.75,face),
  box(0,3.06,-.04,1.08,.15,.85,m.coat),
  box(0,2.04,-.02,.98,.18,.83,m.coat)
 );
 for(const x of [-.267,.267]){
  parts.push(box(x,2.59,.567,.105,.137,.03,'#322c2b'));
  if(glasses!=='none'){
    const width=glasses==='square'?.355:.315;
    for(const [dx,y,w,h] of [[0,2.8,width,.044],[0,2.53,width,.044],[-width/2,2.57,.04,.23],[width/2,2.57,.04,.23]])
     parts.push(box(x+dx,y,.586,w,h,.027,m.trim));
  }
 }
 if(glasses!=='none')parts.push(box(0,2.655,.591,.19,.044,.026,m.trim));
 if(hair!=='none'){
  parts.push(box(0,2.93,.25,1.02,.17,.64,HAIR),box(-.27,2.84,.52,.43,.11,.11,HAIR));
  if(hair==='wave'||hair==='bun')parts.push(box(.14,3.04,.18,.51,.15,.48,HAIR));
  if(hair==='bun')parts.push(box(.24,3.23,-.10,.36,.27,.35,HAIR));
 }
 return parts;
}

// Directional values are deliberately matte; keep the boots and dark trim
// legible even at phone preview scale. Edges are not screen-space stickers.
const tint=(value,t)=>{
 const n=parseInt(value.slice(1),16);
 return 'rgb('+[16,8,0].map(x=>Math.min(255,Math.round(((n>>x)&255)*t))).join(',')+')';
};
export function explorerFaces(look,yaw=.48){
 const sin=Math.sin(yaw),cos=Math.cos(yaw),tilt=.12;
 const view=(x,y,z)=>{
  const dx=x*cos-z*sin, dz=z*cos+x*sin;
  return [dx,-y-dz*tilt,dz+y*tilt];
 };
 const faces=[];
 const emit=(points,color,value)=>{
  const p=points.map(v=>view(...v));faces.push({points:p,depth:p.reduce((sum,v)=>sum+v[2],0)/p.length,fill:tint(color,value)});
 };
 for(const {x,y,z,w,h,d,paint} of explorerParts(look)){
  const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
  emit([[l,t,b],[l,t,f],[r,t,f],[r,t,b]],paint,1.11);
  const zSide=cos>=0?f:b;
  emit([[l,y,zSide],[r,y,zSide],[r,t,zSide],[l,t,zSide]],paint,.94);
  if(Math.abs(sin)>.001){
   const side=sin>0?r:l;
   emit([[side,y,b],[side,y,f],[side,t,f],[side,t,b]],paint,.66);
  }
 }
 return faces.sort((a,b)=>a.depth-b.depth);
}
function paintFaces(ctx,faces){
 for(const face of faces){
  ctx.beginPath();
  face.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.fillStyle=face.fill;ctx.fill();
 }
}
export function paintStudioExplorer(ctx,x,y,look,yaw=.48){
 ctx.save();
 ctx.translate(x,y);
 ctx.scale(23,23);
 ctx.fillStyle='rgba(0,0,0,.31)';
 ctx.beginPath();ctx.ellipse(0,.06,.88,.17,0,0,Math.PI*2);ctx.fill();
 paintFaces(ctx,explorerFaces(look,yaw));
 ctx.restore();
}

const normal=p=>{const l=Math.hypot(...p)||1;return p.map(v=>v/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function planetExplorerGeometry(globe,sample,look,{feet=[],arm=0,bob=0}={}){
 const size=globe.c*2,unit=size/globe.r/50;
 const n=sample.point,f=sample.forward,right=normal(cross(f,n));
 const stride=[-1,1].map((side,i)=>{
  const foot=feet[i]??sample, across=normal(cross(foot.forward,foot.point));
  const center=normal(foot.point.map((v,j)=>v+unit*(across[j]*side*.37+foot.forward[j]*(side*.075+.105))));
  const tangent=normal(cross(center,across));
  return {center,across,forward:tangent,lift:(foot.lift??0)/10,side};
 });
 const point=(part,x,y,z)=>{
  const body=(armShift=0)=>n.map((v,j)=>v*(1+(y+bob/10)*unit)+unit*(right[j]*x+f[j]*(z+armShift)));
  if(part.limb==='arm')return body(clamp(arm,-.55,.55)*part.side*clamp((2.04-y)/.9,0,1));
  if(!part.limb)return body();
  const foot=stride[part.side>0?1:0];
  const onFoot=foot.center.map((v,j)=>v*(1+(y+foot.lift)*unit)+unit*(foot.across[j]*(x-part.side*.37)+foot.forward[j]*(z-part.side*.075-.105)));
  if(part.limb==='boot')return onFoot;
  // The boot keeps its independent terrain anchor; the trouser cuff follows it
  // and the upper leg stays attached to the moving hips.
  const upper=body(),weight=clamp((y-.23)/.87,0,1);
  return onFoot.map((v,j)=>v+(upper[j]-v)*weight);
 };
 const faces=[];
 for(const part of explorerParts(look)){
  const {x,y,z,w,h,d,paint}=part;
  const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
  const quad=(coords,shade)=>{
   const p=coords.map(v=>globe.project(...point(part,...v)));
   const a=p[0],b=p[1],c=p[2];
   const winding=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   if(winding<-.0001)faces.push({points:p,depth:p.reduce((sum,v)=>sum+v[2],0)/4,fill:tint(paint,shade)});
  };
  quad([[l,y,f],[r,y,f],[r,t,f],[l,t,f]],.94);
  quad([[r,y,b],[l,y,b],[l,t,b],[r,t,b]],.81);
  quad([[r,y,f],[r,y,b],[r,t,b],[r,t,f]],.69);
  quad([[l,y,b],[l,y,f],[l,t,f],[l,t,b]],.78);
  quad([[l,t,f],[r,t,f],[r,t,b],[l,t,b]],1.11);
  quad([[l,y,b],[r,y,b],[r,y,f],[l,y,f]],.52);
 }
 return {
  faces:faces.sort((a,b)=>a.depth-b.depth),
  support:stride.map(x=>x.center.map(v=>v*(1+x.lift*unit))),
 };
}
export function paintPlanetExplorer(ctx,globe,sample,look,gait){
 paintFaces(ctx,planetExplorerGeometry(globe,sample,look,gait).faces);
}
