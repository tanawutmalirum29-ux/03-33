import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sculptFace, sculptHand } from "./human-sculpts.js";
import { sampleQuestMotion } from "./quest-motion.js";

const PI = Math.PI, SIDES = [-1, 1];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi,v));
const colorFrom = (color, scale) => new T.Color(color).multiplyScalar(scale).getHex();
const palette = {
  runner: { color:0xf3ad43, skin:0xc98a63,hair:0x241714,lower:0x202635,shoe:0x393a40, stature:1.76, shoulder:.178,hips:.116,chest:.121,shin:.382,thigh:.421, upperArm:.244, foreArm:.232, cadence:1.95, stride:.49, swing:.64 },
  medic: { color:0x6dc8ec, skin:0xe0ab87,hair:0x3b251d,lower:0xd9d5cb,shoe:0xece9df, stature:1.71, shoulder:.166,hips:.106,chest:.127,shin:.369,thigh:.409,upperArm:.238,foreArm:.219,cadence:1.67,stride:.41,swing:.43 },
  blind: { color:0xb893f9, skin:0xb98567,hair:0xa8a39a,lower:0x3c3831,shoe:0x33231b, stature:1.67, shoulder:.176,hips:.116,chest:.123,shin:.355,thigh:.394,upperArm:.235,foreArm:.220,cadence:1.40,stride:.32,swing:.23 },
  guard: { color:0x97cd6d, skin:0xa96c48,hair:0x181315,lower:0x222b45,shoe:0x201e1d, stature:1.81, shoulder:.238,hips:.135,chest:.158,shin:.394,thigh:.426,upperArm:.260,foreArm:.239,cadence:1.46,stride:.40,swing:.38 },
};
const geometryCache = new Map();
// Geometry is shared only in its unpainted template form. Each merged
// articulated segment owns its geometry, but all use the game's shared shaders.
function template(key, make) {
  if (!geometryCache.has(key)) geometryCache.set(key, make());
  return geometryCache.get(key).clone();
}
function pivot(parent,name,x=0,y=0,z=0) {
  const result=new T.Group();result.name=name;result.position.set(x,y,z);parent.add(result);return result;
}
function modelPart(group,mats) {
  const batches = new Map();
  function part(g,x,y,z,color,ry=0,rz=0,rx=0,material="plain") {
    g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);
    if(!g.attributes.tint){
      const paint=new T.Color(color).convertLinearToSRGB(), data=new Float32Array(g.attributes.position.count*3);
      for (let i=0;i<data.length;i+=3)paint.toArray(data,i);
      g.setAttribute("tint",new T.BufferAttribute(data,3));
    }
    const mat=mats[material];
    if (!mat) throw new Error("missing character material "+material);
    if (!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);
  }
  const box=(x,y,z,w,h,d,c,ry,rz,rx,m)=>part(template("cube",()=>new T.BoxGeometry(1,1,1)).scale(w,h,d),x,y,z,c,ry,rz,rx,m);
  const ball=(x,y,z,a,b,c,t,ry,rz,rx,m)=>part(template("sphere",()=>new T.SphereGeometry(1,16,12)).scale(a,b,c),x,y,z,t,ry,rz,rx,m);
  const ring=(x,y,z,r,w,c,ry,rz,rx,m)=>part(new T.TorusGeometry(r,w,6,20),x,y,z,c,ry,rz,rx,m);
  // Elliptical cross sections describe a continuous garment or muscle volume.
  // Fold offsets are restrained so clothes do not look like separate sausages.
  function profile(rings,c,fold=0,cap=false) {
    const positions=[], uv=[], indices=[], tints=[], slices=24, base=new T.Color(c).convertLinearToSRGB();
    rings.forEach(([y,a,b,z=0,x0=0],r)=>{
      for(let j=0;j<=slices;j++) {
        const t=j/slices*2*PI;
        const f=1+fold*Math.sin(t*7+r*1.1)*Math.sin(r*1.9+.6);
        positions.push(x0+a*f*Math.cos(t),y,z+b*f*Math.sin(t));uv.push(j/slices,r/(rings.length-1));
        // Small natural shading in the folds and seam valleys. Smooth
        // vertex shading; no separate textures or extra draw calls.
        const shade=1-.07*Math.abs(Math.cos(t*3+r*.81))*Math.min(1,fold*28)-.035*Math.sin(r*1.8+t*5)*Math.min(1,fold*28);
        tints.push(Math.min(1,base.r*shade),Math.min(1,base.g*shade),Math.min(1,base.b*shade));
      }
    });
    for(let r=0;r<rings.length-1;r++)for(let j=0;j<slices;j++){
      const a=r*(slices+1)+j,b=a+slices+1;indices.push(a,b,a+1,b,b+1,a+1);
    }
    if(cap){
      // Closed end fans are important at the shoulder during large
      // arm swings. They prevent an open tube revealing the scene.
      const low=positions.length/3;
      positions.push(rings[0][4]||0,rings[0][0],rings[0][3]||0);uv.push(.5,0);tints.push(...base.toArray());
      const hi=positions.length/3,top=(rings.length-1)*(slices+1);
      positions.push(rings.at(-1)[4]||0,rings.at(-1)[0],rings.at(-1)[3]||0);uv.push(.5,1);tints.push(...base.toArray());
      for(let j=0;j<slices;j++){indices.push(low,j,j+1,hi,top+j+1,top+j);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setAttribute("tint",new T.Float32BufferAttribute(tints,3));geo.setIndex(indices);geo.computeVertexNormals();
    part(geo,0,0,0,c);
  }
  function tube(points,a,b,c,m="plain") {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const n=Math.max(5,points.length*4),round=8, geo=new T.TubeGeometry(curve,n,1,round,false), p=geo.attributes.position;
    // TubeGeometry uses getPointAt(), so custom radii remain centred on the original curve.
    for(let i=0;i<=n;i++){const center=curve.getPointAt(i/n), radius=a+(b-a)*i/n;
      for(let j=0;j<=round;j++){const k=i*(round+1)+j;p.setXYZ(k,center.x+(p.getX(k)-center.x)*radius,center.y+(p.getY(k)-center.y)*radius,center.z+(p.getZ(k)-center.z)*radius);}
    }
    geo.computeVertexNormals();part(geo,0,0,0,c,0,0,0,m);
  }
  function finish() {
    for(const [m, gs] of batches) {
      const g=mergeGeometries(gs);
      if (!g) throw new Error("incompatible character geometry");
      group.add(new T.Mesh(g,m));
      gs.forEach(g=>g.dispose());
    }
    batches.clear();
  }
  return {part,box,ball,ring,tube,profile,finish};
}
function makeFace(head,mats,p,job,c){
  return sculptFace(head,mats,p,job,c,{modelPart,pivot});
}
function buildHand(wrist,mats,skin,s,scale,job){
  return sculptHand(wrist,mats,skin,s,scale,job,{modelPart,pivot});
}
// Sample a garment's actual surface for conformal woven patches, collars,
// seams, pockets and buttons. These feed the existing body mesh batching.
function surfaceDepth(rings,x,y,sign=1){
  let i=1;
  while(i<rings.length-1&&y>rings[i][0])i++;
  const a=rings[i-1],b=rings[i],t=clamp((y-a[0])/(b[0]-a[0]),0,1);
  const w=T.MathUtils.lerp(a[1],b[1],t),d=T.MathUtils.lerp(a[2],b[2],t),z=T.MathUtils.lerp(a[3]||0,b[3]||0,t);
  return z+sign*d*Math.sqrt(Math.max(0,1-(x/w)**2));
}
function garmentPatch(b,rings,x0,x1,y0,y1,c,{offset=.004,sign=1,taper=1,skew=0}={}){
  const v=[],uv=[],idx=[],nx=5,ny=5;
  for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++){
    const t=i/ny,q=j/nx,mid=(x0+x1)/2,half=(x1-x0)/2;
    const x=mid+(q*2-1)*half*(1-(1-taper)*t)+skew*t,y=T.MathUtils.lerp(y0,y1,t);
    v.push(x,y,surfaceDepth(rings,x,y,sign)+offset*sign);uv.push(q,t);
    if(i&&j){const k=i*(nx+1)+j;
      if(sign>0)idx.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1);
      else idx.push(k-nx-2,k,k-nx-1,k-nx-2,k-1,k);}
  }
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();b.part(g,0,0,0,c);
}
function garmentLine(b,rings,xy,c,r=.0026,offset=.004,sign=1){
  b.tube(xy.map(([x,y])=>[x,y,surfaceDepth(rings,x,y,sign)+offset*sign]),r,r*.75,c);
}
function shoe(b,w,job,c){
  // Low shoe uppers built as smoothly tapered soles and toe boxes, no
  // floating laces over spherical feet. Boots are taller than sneakers.
  const boot=job==="guard",runner=job==="runner",medic=job==="medic";
  const sole=runner?0xe2dfd4:medic?0xb6b5aa:colorFrom(c,.55);
  b.profile([[-.066,w*.88,.115,.038],[-.058,w,.122,.040],[-.043,w*.98,.122,.040],[-.032,w*.91,.110,.036]],sole,.012);
  b.profile([[-.042,w*.95,.116,.041],[-.025,w,.115,.043],[-.004,w*.97,.094,.037],[.016,w*.85,.063,.009],
    [boot?.074:.035,w*.68,.034,-.013],[boot?.083:.043,w*.60,.028,-.010]],c,.025);
  if(boot)b.profile([[.015,w*.74,.047,-.006],[.067,w*.76,.045,-.009],[.085,w*.69,.043,-.010]],0x282624,.025);
  // Toe cap seam curves over the actual front upper.
  b.tube([[-w*.75,-.013,.090],[-w*.42,-.007,.109],[w*.42,-.007,.109],[w*.75,-.013,.090]],.0023,.0021,colorFrom(c,.73));
  if(runner||boot||job==="blind"){
    const lace=runner?0xe7e4dc:boot?0x383637:0x8c7760;
    for(let i=0;i<4;i++){
      const z=.013+i*.016,y=.029-i*.007;
      b.tube([[-w*.39,y,z],[w*.39,y-.003,z+.010]],.0028,.0025,lace);
    }
    if(runner){
      // Lateral running-shoe accents and heel pulltab are genuinely
      // part of the sole, so remain fixed throughout foot IK.
      for(const side of SIDES)b.tube([[side*w*.84,-.023,-.042],[side*w*.97,-.018,.024],[side*w*.85,-.023,.075]],.0042,.0024,0xe8c56d);
      b.box(0,.005,-.073,w*.32,.037,.010,0x9a9b99);
    }
  }else{
    b.tube([[-w*.73,.001,.016],[-w*.43,.019,.021],[w*.43,.019,.021],[w*.73,.001,.016]],.0086,.007,c);
    b.box(w*.51,.010,.019,.014,.011,.013,0xb2ada2);
  }
}

export function makeHuman(mats,job="runner",color,options={}) {
  job=Object.hasOwn(palette,job)?job:"runner";
  const p=options.archiveMother&&job==="medic"?{...palette.medic,archiveMother:true,skin:0xdba37b,hair:0x201b20,color:0x6f9290}:options.archiveOwner&&job==="guard"?{...palette.guard,archiveOwner:true,skin:0xc28d69,hair:0x352b24,lower:0x37312c,color:0x9b8261}:palette[job], c=color??p.color, root=new T.Group();root.name=job;
  const hipY=p.shin+p.thigh+.068, headBase=p.stature-(job==="guard"?.30:.25), chestColor=job==="guard"?(p.archiveOwner?0x9b8261:0x8fa6bd):job==="blind"?0x4b423b:job==="medic"?(p.archiveMother?0x73928f:0xe4e6df):c;
  const pelvis=pivot(root,"hips",0,hipY,0), spine=pivot(pelvis,"spine",0,.06,0);
  const bottom=modelPart(pelvis,mats), body=modelPart(spine,mats);
  const hipWidth=p.hips+(job==="guard"?.06:.036), depth=p.chest*.82;
  bottom.profile([[-.09,.075,depth*.6],[-.045,hipWidth,depth],[.025,hipWidth,depth],[.085,hipWidth*.85,depth*.9]],p.lower,.022);
  if(job==="medic"||job==="blind") {
    const skirt=pivot(pelvis,"coat-hem",0,0,0),m=modelPart(skirt,mats),medic=job==="medic";
    // Tailored uniform skirt vs. an older man's heavy overcoat with a
    // straighter hem. Leg joints remain free beneath both garments.
    const length=medic?.275:.36;
    const coatRings=[[-length,medic?.178:.195,depth*(medic?1.02:1.12)],
      [-length+.019,medic?.177:.195,depth*(medic?1.03:1.12)],
      [-length*.62,medic?.169:.188,depth*1.04],[-.065,.159,depth*.98],[.01,.154,depth*.94],[.07,.142,depth*.90]];
    m.profile(coatRings,chestColor,medic?.035:.058);
    if(medic){
      const apronColor=p.archiveMother?0xcac1a6:0xede9dc;
      garmentPatch(m,coatRings,-.115,.115,-length+.020,.040,apronColor,{offset:.007,taper:.83});
      for(const side of SIDES){
        garmentLine(m,coatRings,[[side*.115,-length+.024],[side*.112,-.163],[side*.102,-.032],[side*.096,.03]],0xc4c1b5,.002,.009);
        garmentPatch(m,coatRings,side<0?-.105:.033,side<0?-.033:.105,-.169,-.113,0xdcd8ce,{offset:.010});
      }
    }else{
      garmentLine(m,coatRings,[[-.010,-length+.012],[-.014,-.19],[-.011,.045]],0x292724,.006,.005);
      garmentLine(m,coatRings,[[.021,-length+.015],[.017,-.18],[.015,.04]],0x6b5d50,.002,.006);
      garmentLine(m,coatRings,[[0,-length+.012],[0,-.14],[0,.03]],0x242221,.0035,.004,-1);
      for(const side of SIDES){
        garmentPatch(m,coatRings,side<0?-.133:.055,side<0?-.055:.133,-.18,-.097,0x493e34,{offset:.005,taper:1.08});
        garmentLine(m,coatRings,[[side*.052,-.096],[side*.100,-.107],[side*.134,-.101]],0x736452,.0035,.008);
        garmentLine(m,coatRings,[[side*.143,-.015],[side*.161,-.19],[side*.177,-length+.015]],0x38312c,.0024,.004,-1);
      }
    }
    m.finish();
  }
  bottom.finish();
  const torsoHeight=headBase-hipY-.12, waist=job==="guard"?.181:job==="blind"?.151:p.hips*1.08, shoulder=p.shoulder;
  const torsoRings=[[-.014,waist,.097],[.016,waist*1.015,.100,.006],[torsoHeight*.24,waist*1.045,p.chest*.88,.009],
    [torsoHeight*.44,shoulder*.91,p.chest,job==="guard"?.022:.008],
    [torsoHeight*.64,shoulder*.98,p.chest*(job==="runner"||job==="medic"?1.04:.96),.002],
    [torsoHeight*.81,shoulder,p.chest*.81,-.005],[torsoHeight-.058,shoulder*.99,p.chest*.68,-.006],
    [torsoHeight-.033,shoulder*.84,p.chest*.61,-.007],[torsoHeight-.012,shoulder*.57,p.chest*.54,-.005],[torsoHeight+.015,.063,.052]];
  body.profile(torsoRings,chestColor,job==="blind"?.027:.018);
  const neckScale=job==="guard"?1.23:job==="medic"?.94:1;
  body.profile([[torsoHeight-.033,.067*neckScale,.052*neckScale],[torsoHeight+.017,.047*neckScale,.044*neckScale,.004],
    [torsoHeight+.056,.043*neckScale,.042*neckScale,.008],[torsoHeight+.070,.049*neckScale,.045*neckScale,.005]],p.skin,.006);
  const z=(x,y)=>surfaceDepth(torsoRings,x,y);
  // Role-specific clothing sits on the real moving torso rather than
  // boxes floating a constant depth in front of its chest.
  if(job==="runner"){
    // Strip of dark trim around the scoop neckline, shoulder openings
    // and sportswear seams; front/back bibs and metallic fastening dots.
    const ty=torsoHeight,trim=colorFrom(c,.43);
    garmentLine(body,torsoRings,[[-.091,ty-.052],[-.051,ty-.076],[0,ty-.080],[.051,ty-.076],[.091,ty-.052]],trim,.0040,.006);
    for(const side of SIDES){
      garmentLine(body,torsoRings,[[side*.13,ty-.067],[side*.153,ty*.61],[side*.125,ty*.31],[side*.111,.011]],trim,.005,.004);
      garmentLine(body,torsoRings,[[side*.143,ty*.62],[side*.125,ty*.31],[side*.116,.025]],0xe8d3a0,.0024,.006);
      garmentLine(body,torsoRings,[[side*.13,ty-.065],[side*.145,ty*.64],[side*.121,.05]],trim,.004,.004,-1);
    }
    const yc=ty*.48, h=.057;
    for(const sign of SIDES){
      garmentPatch(body,torsoRings,-.082,.082,yc-h,yc+h,0xeae8de,{offset:.006,sign,taper:.98});
      for(const x of [-.033,.033]){
        for(const y of [yc+.032,yc,yc-.032])garmentLine(body,torsoRings,[[x-.017,y],[x+.018,y]],0x252733,.0044,.009,sign);
        garmentLine(body,torsoRings,[[x+sign*.018,yc+.033],[x+sign*.018,yc-.033]],0x252733,.0044,.009,sign);
      }
      for(const x of [-.074,.074])for(const y of [yc+.048,yc-.048])body.part(new T.SphereGeometry(.0033,8,6),x,y,surfaceDepth(torsoRings,x,y,sign)+sign*.010,0x89877f);
    }
    body.ring(0,.018,.004,waist*.98,.004,trim,0,0,PI/2);
  }
  if(job==="medic"){
    const ty=torsoHeight;
    garmentLine(body,torsoRings,[[-.068,ty-.032],[-.106,ty-.086],[-.063,ty-.157],[0,ty-.180],[.063,ty-.157],[.106,ty-.086],[.068,ty-.032]],0xadbebd,.004,.005);
    garmentPatch(body,torsoRings,-.098,.098,.010,ty*.58,p.archiveMother?0xcac1a6:0xece9dc,{offset:.005,taper:.87});
    garmentLine(body,torsoRings,[[-.095,.018],[-.090,ty*.42],[-.087,ty*.58]],0xbec5bf,.0025,.008);
    garmentLine(body,torsoRings,[[.095,.018],[.090,ty*.42],[.087,ty*.58]],0xbec5bf,.0025,.008);
    const yy=ty*.46;
    if(!p.archiveMother){
    garmentPatch(body,torsoRings,-.027,.027,yy-.008,yy+.008,0xb62f33,{offset:.009});
    garmentPatch(body,torsoRings,-.008,.008,yy-.027,yy+.027,0xb62f33,{offset:.010});
    // Name badge and breast pocket, blue role accent and stethoscope
    // routed along shoulder/collar and over the exact garment profile.
    garmentPatch(body,torsoRings,.078,.124,ty*.66,ty*.75,c,{offset:.006});
    garmentLine(body,torsoRings,[[.083,ty*.715],[.119,ty*.715]],0xf1eee2,.0015,.009);
    for(const side of SIDES)garmentLine(body,torsoRings,[[side*.062,ty-.014],[side*.106,ty*.78],[side*.112,ty*.60],[side*.077,ty*.43]],0x333c40,.0055,.012);
    garmentLine(body,torsoRings,[[-.075,ty*.43],[-.033,ty*.32],[.017,ty*.29],[.052,ty*.35],[.075,ty*.43]],0x333c40,.0055,.012);
    body.part(new T.SphereGeometry(1,14,8).scale(.020,.022,.007),.070,ty*.38,z(.070,ty*.38)+.018,0x9ba8a9);
    body.part(new T.SphereGeometry(1,12,7).scale(.013,.014,.006),.070,ty*.38,z(.070,ty*.38)+.023,0x52626a);
    }
    garmentLine(body,torsoRings,[[-waist*.84,.025],[0,.024],[waist*.84,.025]],0xbac5c1,.004,.004);
  }
  if(job==="blind"){
    const ty=torsoHeight;
    // Warm weathered coat, not a plain tunic: lapels, seam, row of worn
    // buttons, rear center seam and a short woven rust-coloured scarf.
    garmentLine(body,torsoRings,[[-.017,.011],[-.019,ty*.45],[-.017,ty*.75],[0,ty-.037]],0x26231f,.006,.004);
    for(const side of SIDES){
      garmentLine(body,torsoRings,[[side*.062,ty-.024],[side*.114,ty*.84],[side*.070,ty*.69],[side*.106,ty*.61],[side*.035,ty*.23]],0x827060,.006,.008);
      garmentLine(body,torsoRings,[[side*.121,ty*.49],[side*.129,ty*.26],[side*.115,.03]],0x352d28,.0033,.004);
    }
    for(const y of [ty*.19,ty*.38,ty*.57]) {
      body.part(new T.SphereGeometry(1,12,8).scale(.010,.010,.004),.017,y,z(.017,y)+.004,0x817055);
      body.part(new T.SphereGeometry(1,9,6).scale(.002,.002,.002),.016,y,z(.016,y)+.008,0x302b27);
    }
    garmentLine(body,torsoRings,[[0,.03],[0,ty*.48],[0,ty*.89]],0x2e2b27,.003,.004,-1);
    const scarf=0x815032;
    body.profile([[ty-.048,.071,.061],[ty-.015,.076,.064],[ty+.026,.066,.057],[ty+.039,.057,.052]],scarf,.055);
    garmentPatch(body,torsoRings,.031,.081,ty*.30,ty-.024,scarf,{offset:.014,taper:.77,skew:-.009});
    garmentLine(body,torsoRings,[[.037,ty*.32],[.044,ty*.56],[.030,ty*.75],[.028,ty-.024]],0xad7750,.0027,.018);
  }
  if(p.archiveOwner){
    const ty=torsoHeight,trim=0x6d5847;
    body.profile([[-.017,waist+.012,.105],[.002,waist+.013,.106],[.042,waist+.010,.108]],0x372f28,.01);
    body.box(0,.014,.120,.053,.036,.012,0x84745e);
    garmentLine(body,torsoRings,[[0,.044],[0,ty*.38],[0,ty*.69],[0,ty-.023]],trim,.0035,.004);
    for(const side of SIDES)garmentLine(body,torsoRings,[[side*.056,ty-.013],[side*.099,ty-.059],[side*.071,ty-.114],[side*.031,ty-.065]],trim,.0045,.007);
    garmentPatch(body,torsoRings,-.155,-.083,ty*.43,ty*.64,0x93765a,{offset:.004});
    for(const y of [ty*.18,ty*.34,ty*.50,ty*.66])body.part(new T.SphereGeometry(.0045,9,6),0,y,z(0,y)+.004,0xb3a186);
  }
  if(job==="guard"&&!p.archiveOwner){
    const ty=torsoHeight,navy=0x243047;
    body.profile([[-.017,waist+.012,.105],[.002,waist+.013,.106],[.042,waist+.010,.108]],0x252528,.01);
    body.box(0,.014,.120,.070,.038,.012,0xb49a64);
    body.box(0,.014,.129,.050,.027,.007,0x3a3631);
    body.box(0,.014,.136,.045,.004,.003,0xab9465);
    garmentLine(body,torsoRings,[[0,.044],[0,ty*.38],[0,ty*.69],[0,ty-.023]],0x6e879d,.0035,.004);
    for(const side of SIDES){
      garmentLine(body,torsoRings,[[side*.056,ty-.013],[side*.098,ty-.059],[side*.078,ty-.119],[side*.031,ty-.065]],navy,.0053,.007);
      const x0=side<0?-.166:.084,x1=side<0?-.084:.166;
      garmentPatch(body,torsoRings,x0,x1,ty*.43,ty*.65,0x8199ad,{offset:.004,taper:1});
      garmentPatch(body,torsoRings,x0-.004,x1+.004,ty*.59,ty*.67,navy,{offset:.008,taper:.95});
      garmentLine(body,torsoRings,[[x0,ty*.45],[x1,ty*.45]],0x657d91,.0025,.008);
      body.part(new T.SphereGeometry(.0045,9,6),side*.12,ty*.625,z(side*.12,ty*.625)+.010,0xc4ab68);
      garmentLine(body,torsoRings,[[side*.111,ty-.031],[side*.153,ty-.049],[side*.191,ty-.068]],navy,.0034,.005);
    }
    // Flat structured navy tie and golden breast shield.
    garmentPatch(body,torsoRings,-.022,.022,ty*.25,ty*.81,navy,{offset:.008,taper:.65});
    garmentPatch(body,torsoRings,-.022,.022,ty*.79,ty*.91,0x303b51,{offset:.010,taper:1.12});
    const x=-.120,y=ty*.72;
    body.part(new T.SphereGeometry(1,12,8).scale(.017,.021,.004),x,y,z(x,y)+.009,0xc2a365);
    body.part(new T.SphereGeometry(1,10,6).scale(.009,.012,.003),x,y,z(x,y)+.013,0x776746);
    for(const y of [ty*.18,ty*.31])body.part(new T.SphereGeometry(.004,9,6),0,y,z(0,y)+.004,0xc1bfc1);
  }
  body.finish();

  const neck=pivot(spine,"neck",0,torsoHeight+.041,0),head=pivot(neck,"head",0,.013,.006);
  const hair=makeFace(head,mats,p,job,c);
  const limbs=[];
  for(const s of SIDES){
    const thigh=pivot(pelvis,s<0?"left-hip":"right-hip",s*p.hips,0,0);
    const tb=modelPart(thigh,mats);
    const r=job==="guard"?.103:job==="blind"?.076:.072;
    const thighColor=job==="runner"?p.skin:p.lower;
    tb.profile([[-p.thigh-.01,r*.59,r*.66],[-p.thigh*.73,r*.78,r*.83],[-p.thigh*.34,r,r*.98],[.025,r*.94,r*.9]],thighColor,.025);
    if(job==="runner"){
      tb.profile([[-p.thigh*.52,r*.94,r*.94],[-p.thigh*.36,r*1.14,r*1.11],[.03,r*1.08,r*1.05]],p.lower,.045);
      tb.tube([[s*r*.92,-p.thigh*.51,0],[s*r*1.10,-p.thigh*.27,0],[s*r*.98,0,0]],.007,.006,c);
    }else{
      const crease=colorFrom(p.lower,.66);
      tb.tube([[s*r*.75,.005,r*.23],[s*r*.87,-p.thigh*.28,r*.29],[s*r*.66,-p.thigh*.67,r*.20],[s*r*.55,-p.thigh*.91,r*.14]],.0024,.0018,crease);
      tb.tube([[0,-.043,r*.91],[.003,-p.thigh*.38,r*.98],[0,-p.thigh*.72,r*.76]],.0022,.0013,colorFrom(p.lower,1.14));
    }
    tb.finish();
    const knee=pivot(thigh,"knee",-0,-p.thigh,0),kb=modelPart(knee,mats);
    const kneeColor=job==="runner"?p.skin:p.lower;
    kb.profile([[-p.shin-.008,r*.43,r*.45],[-p.shin*.78,r*.53,r*.56],[-p.shin*.38,r*.74,r*.81],[-.04,r*.59,r*.65],[.035,r*.56,r*.62]],kneeColor,.027);
    if(job==="runner"){
      kb.profile([[-p.shin+.002,r*.45,r*.5],[-p.shin+.085,r*.48,r*.54],[-p.shin+.112,r*.50,r*.56]],0xe8e6da,.017);
      if(s<0){
        kb.profile([[-.036,r*.62,r*.70],[-.017,r*.66,r*.74],[.027,r*.64,r*.71]],0x353946,.018);
        kb.ball(0,.003,.046,r*.66,r*.5,.018,0x252731);
      }
    }else{
      const crease=colorFrom(p.lower,.66);
      kb.tube([[s*r*.55,.011,r*.23],[s*r*.73,-p.shin*.36,r*.18],[s*r*.52,-p.shin*.70,r*.14],[s*r*.44,-p.shin+.020,r*.12]],.0021,.0016,crease);
      if(job==="guard"||job==="blind")kb.tube([[0,-.049,r*.61],[.004,-p.shin*.36,r*.76],[0,-p.shin*.72,r*.57]],.0020,.0015,colorFrom(p.lower,1.12));
    }
    kb.finish();
    const ankle=pivot(knee,"ankle",0,-p.shin,0),fb=modelPart(ankle,mats);
    const shoeW=job==="guard"?.083:job==="medic"?.062:.069;
    shoe(fb,shoeW,job,p.shoe);
    fb.finish();

    const shoulderJoint=pivot(spine,"shoulder",s*(p.shoulder+.003),torsoHeight-.061,0);
    const upper=pivot(shoulderJoint,"upper-arm",0,0,0),ub=modelPart(upper,mats);
    const armR=job==="guard"?.071:job==="blind"?.060:.047;
    const longSleeve=job==="blind";
    // Deltoid cap is a real closed shoulder underneath the shirt. It
    // overlaps the torso at the joint while tapering into the biceps;
    // arms previously ended with a hollow cylinder cut at the top.
    if(job==="runner"){
      ub.profile([[-p.upperArm-.008,armR*.69,armR*.68],[-p.upperArm*.65,armR*.82,armR*.85],[-p.upperArm*.30,armR*.94,armR],
        [-.033,armR*1.08,armR*1.01],[.006,armR*1.05,armR*.98,0,-s*armR*.09],
        [.027,armR*.87,armR*.80,0,-s*armR*.20],[.042,armR*.46,armR*.46,0,-s*armR*.38],[.048,.001,.001,0,-s*armR*.46]],p.skin,.018,true);
    }else if(!longSleeve){
      // Covered arms only need the skin below the cuff. The sleeve has
      // its own closed cap, so no underlying skin can poke through.
      ub.profile([[-p.upperArm-.008,armR*.69,armR*.68],[-p.upperArm*.72,armR*.80,armR*.83],
        [-p.upperArm*.49,armR*.90,armR*.89],[-p.upperArm*.42,armR*.78,armR*.82]],p.skin,.012,true);
    }
    if(job!=="runner"){
      ub.profile([[-p.upperArm*(longSleeve?.99:.50),armR*1.04,armR*1.08],[-p.upperArm*.23,armR*1.13,armR*1.09],
        [.004,armR*1.10,armR*1.04,0,-s*armR*.10],[.026,armR*.93,armR*.89,0,-s*armR*.23],
        [.040,armR*.57,armR*.53,0,-s*armR*.35],[.051,.001,.001,0,-s*armR*.46]],chestColor,.022,true);
      if(!longSleeve)ub.profile([[-p.upperArm*.5,armR*1.06,armR*1.1],[-p.upperArm*.42,armR*1.07,armR*1.1]],colorFrom(chestColor,.73));
    }
    if(job==="guard"&&!p.archiveOwner){
      // Shoulder-tab sits against the contoured sleeve and rotates with
      // it; the narrow metallic strip does not hover over the upper arm.
      ub.box(-s*.024,.041,-.001,.062,.009,.045,0x243047,0,-s*.18);
      ub.box(-s*.010,.048,-.001,.014,.004,.039,0xb89a5d,0,-s*.18);
      ub.profile([[-.074,armR*1.17,armR*1.12],[-.029,armR*1.17,armR*1.12]],s>0?c:0x29344c);
      ub.box(s*armR*1.09,-.064,.011,.006,.033,.050,0x354560,0,0,.04);
      ub.box(s*armR*1.135,-.062,.011,.004,.008,.036,0xc6a35e,0,0,.04);
    }
    if(job==="medic")ub.profile([[-p.upperArm*.51,armR*1.09,armR*1.12],[-p.upperArm*.475,armR*1.09,armR*1.12]],c,.013);
    if(job==="runner")ub.tube([[s*armR*.53,-.035,-.005],[s*armR*.75,-.102,.012],[s*armR*.48,-p.upperArm+.032,.008]],.0020,.0013,colorFrom(p.skin,.83));
    ub.finish();
    const elbow=pivot(upper,"elbow",0,-p.upperArm,0),eb=modelPart(elbow,mats);
    eb.profile([[-p.foreArm-.012,armR*.48,armR*.5],[-p.foreArm*.7,armR*.54,armR*.56],[-p.foreArm*.28,armR*.78,armR*.76],[.025,armR*.66,armR*.65]],longSleeve?chestColor:p.skin,.016);
    if(longSleeve)eb.profile([[-p.foreArm-.006,armR*.56,armR*.57],[-p.foreArm+.034,armR*.60,armR*.61]],colorFrom(chestColor,.65),.018);
    if(job==="runner"){
      eb.profile([[-p.foreArm+.015,armR*.60,armR*.64],[-p.foreArm+.056,armR*.62,armR*.64]],0x333b46);
      eb.box(0,-p.foreArm+.035,armR*.066+.031,.033,.026,.010,0x10151c);
      eb.box(0,-p.foreArm+.035,armR*.066+.037,.021,.017,.003,0x7996a0);
    }
    if(longSleeve)eb.tube([[s*armR*.46,-.025,-.028],[s*armR*.67,-p.foreArm*.45,-.022],[s*armR*.52,-p.foreArm+.024,-.015]],.0026,.0017,colorFrom(chestColor,.63));
    eb.finish();
    const wrist=pivot(elbow,"wrist",0,-p.foreArm,0);
    const hand=buildHand(wrist,mats,p.skin,s,job==="guard"?1.08:.94,job);
    limbs.push({side:s,thigh,knee,ankle,shoulder:shoulderJoint,upper,elbow,wrist,...hand});
  }
  const gear=pivot(root,"gear"), harness=pivot(gear,"harness");
  const eq=modelPart(harness,mats);
  if(job==="runner"){
    eq.ring(0,.037,0,.135,.014,0x333a42,0,0,PI/2);
    eq.box(.109,.018,-.091,.137,.087,.067,0x343a46,-.32);
    eq.box(.105,.029,-.129,.119,.062,.010,0x252c34,-.32);
    eq.tube([[.040,.061,-.106],[.095,.062,-.139],[.161,.061,-.122]],.0028,.0022,0x8a8b88);
    eq.box(.161,.058,-.122,.012,.009,.010,0xc6b484);
    eq.box(0,.040,.121,.035,.023,.012,0x555b62);
  } else if(job==="medic"){
    eq.tube([[-.161,.390,.034],[-.089,.282,.139],[.104,.113,.143],[.227,-.081,.055]],.012,.012,0x6a4a37);
    eq.box(.245,-.083,.012,.113,.174,.218,0xe1ddd0);
    eq.box(.246,-.046,.013,.120,.095,.228,0xc7c4ba);
    eq.box(.306,-.082,.012,.006,.025,.095,0xbb3435);
    eq.box(.307,-.082,.012,.006,.095,.025,0xbb3435);
    eq.tube([[.245,-.010,-.09],[.305,-.012,-.087],[.305,-.015,.095],[.245,-.012,.111]],.0026,.0024,0x575451);
    eq.box(.309,-.039,-.081,.008,.016,.010,0x827b6a);
    eq.box(.243,.011,.015,.045,.017,.086,0x82725d);
  } else if(job==="blind"){
    eq.tube([[.15,.37,.03],[.06,.21,.12],[-.17,.005,.11],[-.22,-.075,.02]],.013,.013,0x5b4330);
    eq.box(-.218,-.075,-.040,.107,.169,.182,0x715238,-.25);
    eq.box(-.271,-.043,-.041,.011,.082,.187,0x876444,-.25);
    eq.box(-.276,-.064,-.042,.007,.037,.024,0x3f3529,-.25);
    eq.box(-.281,-.067,-.041,.006,.014,.020,0xb0a06f,-.25);
    eq.tube([[-.271,-.095,-.111],[-.272,-.141,-.089],[-.272,-.140,.021],[-.271,-.093,.040]],.0029,.0024,0x493627);
  } else {
    // Radio aerial, speaker grille and push-to-talk button; service
    // belt holster retains its previous location and proportions.
    eq.box(-.225,.025,.055,.065,.125,.061,0x24282c);
    eq.box(-.225,.061,.090,.040,.026,.007,0x52605e);
    for(let i=0;i<4;i++)eq.box(-.225,.008+i*.009,.089,.037,.0030,.005,0x151719);
    eq.box(-.262,.052,.058,.009,.027,.022,0x6d5842);
    eq.tube([[-.237,.080,.06],[-.239,.153,.060],[-.231,.195,.060]],.0065,.0038,0x141518);
    eq.box(.195,.009,-.069,.075,.095,.074,0x292a2b);
    eq.box(.196,.043,-.072,.078,.037,.083,0x34363a);
    eq.tube([[.219,.014,-.03],[.255,-.122,-.035],[.278,-.258,-.042]],.021,.025,0x252524);
    eq.ring(.226,-.016,-.030,.027,.006,0x67696a,0,0,PI/2);
  }
  eq.finish();
  let cane;
  if(job==="blind"){
    cane=pivot(gear,"cane");
    const cb=modelPart(cane,mats);
    cb.tube([[0,.047,0],[0,-.103,0]],.018,.018,0x222227);
    cb.tube([[0,-.103,0],[0,-.91,0]],.012,.012,0xf0efe8);
    cb.tube([[0,-.91,0],[0,-1.08,0]],.012,.011,0xc4362b);
    cb.ball(0,-1.087,0,.018,.018,.018,0xe7e4db);
    cb.finish();
  }
  // Lamp remains the last direct child, as required by the existing vision
  // and cutscene toggles. Its pose follows the chest/head every update.
  const lamp=pivot(root,"lamp"), lb=modelPart(lamp,mats);
  // Sculpted little flashlight housing, rim and a recessed glass lens.
  // Shared emissive shader and existing last-child lamp contract remain.
  lb.box(0,-.002,-.008,.061,.045,.033,0x30363b);
  lb.ring(0,0,.012,.0185,.0044,0x747777);
  lb.part(new T.SphereGeometry(1,14,9).scale(.016,.016,.006),0,0,.015,0xf9efba,0,0,0,"neon");
  lb.box(.023,.019,-.009,.009,.004,.011,0xb1a56f);
  lb.finish();
  root.userData.rig={job,p,hipY,pelvis,spine,neck,head,hair,limbs,gear,harness,cane,lamp,mats,questProps:new Map(),phase:0,speed:0,look:0,reach:0,hurt:0,track:0};
  poseHuman(root,{moving:0},0,0);
  return root;
}

const NEG_Y = new T.Vector3(0,-1,0);
const _v=new T.Vector3(), _tmp=new T.Vector3(), _q=new T.Quaternion(), _rq=new T.Quaternion(), _tip=new T.Vector3();
function localPoseFrom(parent,target,point,position,orientation){
  target.updateWorldMatrix(true,false);
  parent.updateWorldMatrix(true,false);
  target.localToWorld(_v.copy(point));
  parent.worldToLocal(_v);
  position.copy(_v);
  target.getWorldQuaternion(_q);
  parent.getWorldQuaternion(_rq).invert();
  orientation.copy(_rq.multiply(_q));
}
// Analytic two-segment leg IK. The target is ankle-height above the ground;
// bending the knee (only in its natural direction) keeps a planted foot level
// even as the hips breathe, turn, or dip for an interaction.
function legIK(l,p,h,z,raise,kneel=0,boarding=false){
  const a=p.thigh,b=p.shin;
  let y=h-.068-raise;
  let d=Math.hypot(y,z), max=a+b-.004, min=Math.abs(a-b)+.01;
  if(d>max){const s=max/d;y*=s;z*=s;d=max;}
  if(d<min)d=min;
  const k=Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
  const x=Math.atan2(-z,y)-Math.atan2(b*Math.sin(k),a+b*Math.cos(k));
  l.thigh.rotation.set(clamp(x,boarding?-1.43:-1.1,.7),0,0);
  l.knee.rotation.x=clamp(k,0,boarding?Math.min(2.43,1.50+.80*kneel):1.50+.80*kneel);
  l.ankle.rotation.x=-l.thigh.rotation.x-l.knee.rotation.x;
}
// Work props are small rigid meshes in the character's actual palm. They
// are allocated once per used prop, then reused; no per-frame geometry,
// light source, texture, material or timer.
function workProp(r,type,limb){
  let obj=r.questProps.get(type);
  if(obj){if(obj.parent!==limb.wrist)limb.wrist.add(obj);return obj;}
  obj=pivot(limb.wrist,"quest-prop."+type,0,-.047,.034);
  const b=modelPart(obj,r.mats),metal=0xa5aea9,dark=0x252c2c,orange=0xc47436;
  const cyl=(x,y,z,a,bb,h,c,rz=0,m="plain")=>b.part(new T.CylinderGeometry(a,bb,h,10),x,y,z,c,0,rz,0,m);
  if(type==="fuse"){
    cyl(0,0,.012,.021,.021,.13,0xd7cdae,PI/2);
    for(const s of SIDES){cyl(s*.067,0,.012,.022,.022,.030,metal,PI/2);cyl(s*.086,0,.012,.016,.016,.012,0xb59450,PI/2);}
    b.box(0,.019,.012,.060,.005,.024,0x7e311f);
  }else if(type==="wire"){
    for(const s of SIDES){
      const c=s<0?0xc54a3c:0x355681;
      b.tube([[s*.065,.025,.01],[s*.065,-.034,.037],[s*.015,-.075,.060],[s*.022,-.04,.024]],.009,.009,c);
      cyl(s*.065,.043,.01,.011,.009,.054,metal);
      b.box(s*.064,.064,.010,.026,.024,.03,dark);
    }
  }else if(type==="clipboard"){
    obj.position.set(0,-.09,.036);
    b.box(0,-.025,0,.175,.245,.016,0x735841);
    b.box(0,-.026,.012,.159,.221,.008,0xdbd7bd);
    b.box(0,.068,.019,.076,.027,.018,metal);
    // Text-like paper lines, not puzzle content or hidden hints.
    for(let i=0;i<7;i++)b.box(-.018,-.008-i*.022,.018,.104-(i%3)*.015,.004,.0018,0x655c49);
    b.box(.050,-.081,.021,.042,.034,.008,0x89483c);
  }else if(type==="radio"){
    b.box(0,-.016,.014,.076,.128,.043,dark);
    b.box(0,.020,.038,.047,.027,.008,0x6d9385);
    for(let i=0;i<5;i++)b.box(0,-.038+i*.008,.040,.048,.003,.004,metal);
    cyl(.024,.062,.012,.012,.012,.024,0x828e85);
    cyl(-.021,.119,.012,.005,.008,.145,dark);
    b.box(.041,-.016,.009,.008,.031,.024,orange);
  }else if(type==="tool"){
    cyl(0,0,.015,.019,.019,.105,0x654039,PI/2);
    for(let i=0;i<5;i++)cyl(-.04+i*.02,0,.015,.020,.020,.006,dark,PI/2);
    cyl(.099,0,.015,.005,.005,.13,metal,PI/2);
    b.box(.164,0,.015,.018,.003,.012,metal);
  }else if(type==="flare"){
    cyl(0,0,.013,.022,.022,.184,0x9f362c,PI/2);
    for(const s of SIDES)cyl(s*.095,0,.013,.024,.024,.018,metal,PI/2);
    cyl(.107,0,.013,.018,.018,.012,0xfcc06e,PI/2,"neon");
    b.box(.01,.021,.013,.07,.004,.022,0xd4b49d);
  }else{
    b.box(0,-.012,.009,.095,.10,.035,0x776044);
    b.box(0,.030,.015,.077,.02,.041,metal);
    b.box(0,-.021,.029,.055,.027,.007,0xc6bfa3);
  }
  b.finish();
  if(type==="flare")obj.userData.flareTip=obj.children.find(mesh=>mesh.material===r.mats.neon);
  r.questProps.set(type,obj);return obj;
}
const _toolAim=new T.Vector3(),_toolX=new T.Vector3(1,0,0);
const _armTarget=new T.Vector3(),_armDir=new T.Vector3(),_armOut=new T.Vector3(),_armUpper=new T.Vector3(),_armFore=new T.Vector3(),_ax=new T.Vector3(),_ay=new T.Vector3(),_az=new T.Vector3(),_armMatrix=new T.Matrix4(),_armQuat=new T.Quaternion(),_oldQuat=new T.Quaternion();
// Solve each arm at its two original bone lengths. The upper link is
// twisted into the elbow bend plane; the forearm bends ONLY at local X,
// never backwards or dislocated. Wrist motion is independent.
function workArm(root,l,p,target,amount,side,grip){
  if(amount<=0)return;
  l.shoulder.rotation.set(0,0,0);
  root.updateWorldMatrix(true,false);
  l.shoulder.worldToLocal(root.localToWorld(_armTarget.set(target.x,target.y,target.z)));
  const a=p.upperArm,b=p.foreArm,dist=clamp(_armTarget.length(),Math.abs(a-b)+.042,a+b-.012);
  _armDir.copy(_armTarget).normalize();
  if(_armDir.lengthSq()<.1)_armDir.set(0,-1,0);
  const along=(a*a-b*b+dist*dist)/(2*dist);
  // Elbow folds down and slightly outward, not across the rib cage.
  _armOut.set(side*.42,-.9,-.25).addScaledVector(_armDir,-_armDir.dot(_armOut)).normalize();
  if(_armOut.lengthSq()<.1)_armOut.set(side,0,0).addScaledVector(_armDir,-_armDir.x*side).normalize();
  _armUpper.copy(_armDir).multiplyScalar(along).addScaledVector(_armOut,Math.sqrt(Math.max(0,a*a-along*along)));
  _armFore.copy(_armDir).multiplyScalar(dist).sub(_armUpper).normalize();
  _ay.copy(_armUpper).normalize().negate();
  _az.copy(_armFore).addScaledVector(_ay,-_armFore.dot(_ay)).normalize();
  _ax.crossVectors(_ay,_az).normalize();
  _armMatrix.makeBasis(_ax,_ay,_az);
  _armQuat.setFromRotationMatrix(_armMatrix);
  l.upper.quaternion.slerp(_armQuat,amount);
  const bend=Math.acos(clamp(_armUpper.normalize().dot(_armFore),-1,1));
  _oldQuat.setFromAxisAngle(_ax.set(1,0,0),-clamp(bend,.04,2.15));l.elbow.quaternion.slerp(_oldQuat,amount);
  l.wrist.rotation.set(T.MathUtils.lerp(l.wrist.rotation.x,.04,amount),T.MathUtils.lerp(l.wrist.rotation.y,-side*(.72+target.roll*.38),amount),T.MathUtils.lerp(l.wrist.rotation.z,clamp(target.roll,-.43,.43),amount));
  l.fingers.rotation.x=-T.MathUtils.lerp(-l.fingers.rotation.x,clamp(grip,.07,.84),amount);
  l.thumb.rotation.z=-side*clamp(grip*.28,.025,.24);
}
// Expose only the player's actual arms/held prop in first person during
// work. Never render another duplicate avatar or hide the rig parents.
export function firstPersonQuestArms(group,on){
  const r=group?.userData.rig;if(!r||r.firstPersonWork===on)return;
  r.firstPersonWork=on;
  if(on){
    r.hiddenForWork=[];
    group.traverse(node=>{
      if(!node.isMesh)return;
      let a=node,arm=false;while(a&&a!==group){if(r.limbs.some(l=>l.shoulder===a)){arm=true;break;}a=a.parent;}
      if(!arm){r.hiddenForWork.push([node,node.visible]);node.visible=false;}
    });
  }else{
    for(const [node,visible] of r.hiddenForWork||[])node.visible=visible;
    r.hiddenForWork=[];
  }
}
function envelope(progress) {
  const s=clamp(Number(progress)||0,0,1);
  return Math.sin(PI*s);
}
const lowerActions = new Set(["pickup","collect","ward","fuse","key","note","clue","drop","toggle"]);
const forwardActions = new Set(["panel","bell","case","radio","fax","water","pump","escape","skill","camera","leave","hide","toggle"]);
const skillActions = new Set(["skill","ward"]);
export function poseHuman(group,state={},dt=1/60,t=0) {
  const r=group.userData.rig;
  if (!r) return;
  const {job,p,pelvis,spine,neck,head,hair,limbs,gear,harness,cane,lamp}=r;
  const step=clamp(Number(dt)||0,0,.10);
  const ease=step?1-Math.exp(-step*12):1;
  const speed=clamp(Number(state.moving)||0,0,5.5);
  r.speed += (speed-r.speed)*ease;
  const walking=clamp(r.speed/.85,0,1), run=state.running?clamp((r.speed-1.5)/2.3,0,1):0;
  if(walking>.001)r.phase=(r.phase+step*2*PI*(p.cadence*(.28+.72*clamp(r.speed/2.65,0,1))+.58*run))%(2*PI);
  let turn=0;
  if(Number.isFinite(state.yaw)) {
    if(Number.isFinite(r.lastYaw))turn=Math.atan2(Math.sin(state.yaw-r.lastYaw),Math.cos(state.yaw-r.lastYaw));
    r.lastYaw=state.yaw;
  }
  const look=step?clamp(turn/step*.055,-.24,.24):0;
  r.look+=(look-r.look)*ease;
  const task=!state.downed&&!state.hurt&&!state.shelter?sampleQuestMotion(state.questPose):null;
  const action=task?"":state.action||"", progress=Number.isFinite(state.actionProgress)?state.actionProgress:.5;
  const amount=action?envelope(progress):0;
  r.reach+=(amount-r.reach)*ease;
  const reach=r.reach;
  const fear=clamp(Number(state.fear)||0,0,1);
  r.hurt+=(clamp(Number(state.hurt)||0,0,1)-r.hurt)*ease;
  const hurt=r.hurt;
  // Catch does not lock gameplay or delay respawn. If the survivor stays
  // still, show a knee-first collapse and recovery; walking blends it out.
  const fall=state.downed?1:action==="caught"?Math.sin(PI*clamp(progress,0,1))*(1-walking):0;
  const boardingDuck=clamp(Number(state.boardingDuck)||0,0,1),boardingSeat=clamp(Number(state.boardingSeat)||0,0,1);
  const squat=reach*(lowerActions.has(action)? .035 : 0)+.055*hurt+.30*fall+(state.downed?.10:0)+(state.crouch?.23:0)+(task?task.crouch*task.amount:0)+.135*boardingDuck+.075*boardingSeat;
  const breath=.0028*Math.sin(t*2.3+p.hips*19);
  const bob=.016*walking*(.45+.55*run)*(.4+.6*Math.abs(Math.cos(r.phase)));
  // Feet are the floor reference; vertical bob does not change collision.
  pelvis.position.y=r.hipY-.012+bob-squat+breath;
  pelvis.rotation.set(0,0,0);
  const bend=(job==="blind"?.105:job==="guard"?.022:0)+run*.14+reach*(lowerActions.has(action)?.19:.035)+hurt*.30+fall*.23+(state.crouch?.16:0)+(task?task.bend*task.amount:0)+.12*boardingDuck;
  spine.rotation.x=clamp(bend,-.10,.65);
  spine.rotation.y=clamp(Math.sin(r.phase)*walking*.055+r.look*.52+(task?task.turn*task.amount:0),-.22,.22);
  spine.rotation.z=clamp(.018*Math.sin(r.phase)*walking-.053*hurt,-.12,.12);
  const lookPitch=clamp(Number(state.pitch)||0,-.48,.45);
  neck.rotation.x=-lookPitch*.4-bend*.32;
  neck.rotation.y=r.look*.5;
  head.rotation.x=-lookPitch*.50-bend*.36+(task?.amount||0)*.22;
  head.rotation.y=r.look+Math.sin(t*1.1)*.032*(1-walking);
  head.rotation.z=job==="blind"?.035+fear*.045:0;
  hair.rotation.x=.10*walking*Math.sin(r.phase-.8)+.16*run;
  hair.rotation.z=.09*walking*Math.sin(r.phase);
  const hem=pelvis.getObjectByName("coat-hem");
  if(hem){hem.rotation.x=walking*Math.sin(r.phase)*.045+run*.055;hem.rotation.z=walking*Math.sin(r.phase)*.027;}
  for(let i=0;i<limbs.length;i++){
    const l=limbs[i],s=l.side,phase=r.phase+i*PI;
    // At each half-cycle the foot rolls from toe-off to the new heel contact.
    // Negative sin = planted, positive sin = swung above the floor.
    const stride=p.stride*(.30+.70*clamp(r.speed/2.4,0,1))*(1+.23*run)*walking;
    const z=Math.cos(phase)*stride*.5+s*.10*fall;
    const lift=Math.max(0,Math.sin(phase))*(.047+.035*run)*walking;
    legIK(l,p,pelvis.position.y,z,lift,fall+(task?.crouch||0)+.82*boardingDuck+.40*boardingSeat,boardingDuck>.05);
    const armAmount=walking*p.swing*(.48+.52*run);
    let arm=-Math.cos(phase)*armAmount;
    let elbow=-.16-.60*run-.18*walking;
    let spread=s*.105;
    if(job==="blind"&&i===0){arm=-.45-.10*walking-.08*Math.sin(r.phase);elbow=-.53;spread=-.12;}
    if(job==="medic")elbow-=.15;
    if(job==="guard")spread=s*.09;
    const active=i===1 || (job==="blind"&&i===0&&skillActions.has(action));
    if(active&&action){
      if(forwardActions.has(action)||lowerActions.has(action)) {
        const low=lowerActions.has(action);
        arm+=(low?-.48:-.94)*reach;
        elbow-=reach*(low?.32:.43);
        spread=s*(.10+reach*.045);
      }
      if(action==="ward"||action==="skill"){
        arm-=reach*.38;elbow-=reach*.36;
      }
    }
    if(action==="skill") {
      // The guard reaches to the radio, medic shields the patient, runner
      // tucks elbows for the silent dash, cane owner performs a short tap.
      if(job==="guard"&&i===0){arm-=.7*reach;elbow-=.70*reach;}
      if(job==="medic"){arm-=.42*reach;spread=s*(.14+.27*reach);}
      if(job==="runner"){arm+=.50*reach;elbow-=.36*reach;}
    }
    arm-=hurt*.40+fear*.10+fall*.65;
    elbow-=fear*.26+hurt*.28;
    if(job==="blind"&&i===0){arm=clamp(arm,-.54,-.27);elbow=clamp(elbow,-.65,-.40);}
    l.shoulder.rotation.y=s*(Math.sin(phase)*walking*.024);
    l.upper.rotation.set(clamp(arm,-1.75,.78),0,spread);
    l.elbow.rotation.x=clamp(elbow,-1.68,-.035); // no reverse elbow
    l.wrist.rotation.x=clamp(-l.elbow.rotation.x*.14+reach*.10,-.30,.30);
    // Relaxed hands face the thighs with thumbs forward. During a reach
    // the forearm pronates naturally, not flipping palm outside the body.
    l.wrist.rotation.y=-s*(job==="blind"&&i===0?1.04:.91-reach*.22);
    l.wrist.rotation.z=clamp(s*reach*.10,-.25,.25);
    const grip=job==="blind"&&i===0 ? .77 : active&&action? .66*reach : .14+.10*walking+.25*fear;
    l.fingers.rotation.x=-clamp(grip,.08,.82);l.thumb.rotation.z=-s*clamp(grip*.30,.02,.24);
  }
  for(const prop of r.questProps.values())prop.visible=false;
  if(task){
    // Cane stays in the left hand for single-hand work; for two-handed
    // work it rests out of the way until the task ends.
    for(const [i,target] of [[0,task.L],[1,task.R]]){
      if(job==="blind"&&i===0&&!task.two)continue;
      workArm(group,limbs[i],p,target,task.amount,limbs[i].side,target.grip);
    }
    if(task.prop&&task.amount>.075&&state.questPropsVisible!==false){
      const limb=limbs[task.hand<0?0:1],obj=workProp(r,task.prop,limb);
      obj.visible=true;
      // The hospital screwdriver's shaft points at the actual panel trim
      // screw, not diagonally skyward with the generic portable grip.
      const aimed=task.prop==="tool"?task.toolAim:task.prop==="flare"?task.flareAim:null;
      if(aimed){
        group.updateWorldMatrix(true,true);
        const {x,y,z}=aimed;
        limb.wrist.worldToLocal(group.localToWorld(_toolAim.set(x,y,z))).sub(obj.position).normalize();
        obj.quaternion.setFromUnitVectors(_toolX,_toolAim);
      }else if(task.prop==="tool"||task.prop==="flare")obj.quaternion.identity();
      if(task.prop==="flare"){
        // Do not make an unignited hospital flare glow during preparation.
        // Dorm keeps its original material and grip.
        if(obj.userData.flareTip)obj.userData.flareTip.visible=task.flareLit!==false;
      }
    }
  }
  // Brief boarding hand support while climbing the low rescue step.
  // These fields exist only in the post-victory hospital presentation.
  if(boardingDuck>.05&&boardingSeat<.8&&!task){
    workArm(group,limbs[1],p,{x:.17,y:1.08,z:.30,grip:.72,roll:-.15},boardingDuck*(1-boardingSeat),limbs[1].side,.72);
  }
  if(cane)cane.visible=!task?.two&&boardingDuck<.1;
  // A separate shelter pose layer preserves the ordinary gait, combat and
  // legacy dorm cupboard animations. Crouch on the approach; for a bed or
  // vehicle rotate the articulated pelvis and crawl backward on bent elbows
  // so the head remains toward the opening. A shelf uses a hand reach and
  // tucked stance, rather than an implausible horizontal body.
  const shelter=state.shelter;
  if(shelter){
    const bend=shelter.bend||0,prone=shelter.crawl||0,wave=shelter.crawlCycle||0;
    const mix=(a,b,t)=>a+(b-a)*t;
    pelvis.position.y=mix(pelvis.position.y-.23*bend,.19,prone);
    pelvis.rotation.x=1.48*prone;
    spine.rotation.x=mix(.20*bend,-.12,prone);
    spine.rotation.y=.045*wave*prone;
    neck.rotation.x=-.27*prone;
    head.rotation.x=-.22*prone;
    for(let i=0;i<limbs.length;i++){
      const l=limbs[i],w=i===0?wave:-wave;
      if(prone<.001)legIK(l,p,pelvis.position.y,0,0,.28*bend);
      else{
        l.thigh.rotation.set(mix(l.thigh.rotation.x,.08+.22*w,prone),0,.04*l.side*prone);
        l.knee.rotation.x=mix(l.knee.rotation.x,.16+.20*Math.max(0,w),prone);
        l.ankle.rotation.x=mix(l.ankle.rotation.x,-.12,prone);
      }
      l.upper.rotation.x=mix(-.45*bend-(i===1?.80*(shelter.reach||0):0),-1.45+.25*w,prone);
      l.upper.rotation.z=l.side*(.125+.14*prone);
      l.elbow.rotation.x=mix(-.48-.42*bend,-1.18+.22*w,prone);
      l.wrist.rotation.x=mix(.12,.20,prone);
      l.wrist.rotation.y=-l.side*(.91-.40*prone);
    }
  }
  localPoseFrom(gear,pelvis,_tip.set(0,0,0),harness.position,harness.quaternion);
  // Put the head lamp exactly on its animated forehead, and other work
  // lights on their upper chest; position + direction follow their parent.
  if(job==="runner")localPoseFrom(group,head,_tip.set(0,.218,.110),lamp.position,lamp.quaternion);
  else localPoseFrom(group,spine,_tip.set(job==="guard"?.16:-.11,.27,p.chest+.015),lamp.position,lamp.quaternion);
  if(cane) {
    localPoseFrom(gear,limbs[0].wrist,_tip.set(-.004,-.060,.027),cane.position,cane.quaternion);
    // Grounded continuous sweep, solved in root coordinates from the moving
    // wrist to the ground. The shaft has fixed length; no scaling/teleport.
    const a=cane.position;
    const y=clamp(a.y-.018,0,1.08), radius=Math.sqrt(Math.max(.006,1.087**2-y*y));
    const angle=.07+.14*walking*Math.sin(rigTime(t,r.phase))+(action==="skill"?reach*.13:0);
    _tip.set(a.x-radius*Math.sin(angle),.018,a.z+radius*Math.cos(angle));
    _tmp.copy(_tip).sub(a).normalize();
    cane.quaternion.setFromUnitVectors(NEG_Y,_tmp);
  }
}
function rigTime(t,phase){return phase+t*.32;}
