import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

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
    const paint=new T.Color(color).convertLinearToSRGB(), data=new Float32Array(g.attributes.position.count*3);
    for (let i=0;i<data.length;i+=3)paint.toArray(data,i);
    g.setAttribute("tint",new T.BufferAttribute(data,3));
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
  function profile(rings,c,fold=0) {
    const positions=[], normals=[], uv=[], indices=[], slices=24;
    rings.forEach(([y,a,b,z=0],r)=>{
      for(let j=0;j<=slices;j++) {
        const t=j/slices*2*PI;
        const f=1+fold*Math.sin(t*7+r*1.1)*Math.sin(r*1.9+.6);
        positions.push(a*f*Math.cos(t),y,z+b*f*Math.sin(t));uv.push(j/slices,r/(rings.length-1));
      }
    });
    for(let r=0;r<rings.length-1;r++)for(let j=0;j<slices;j++){
      const a=r*(slices+1)+j,b=a+slices+1;indices.push(a,b,a+1,b,b+1,a+1);
    }
    const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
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
  return {box,ball,ring,tube,profile,finish};
}
function makeFace(head,mats,p,job,c) {
  const b=modelPart(head,mats), skin=p.skin,hair=p.hair, skinShade=colorFrom(skin,.77);
  // Jaw, cheekbones, brow, nose tip and cartilage have distinct but overlapping
  // volumes, rather than protruding bead-like facial features.
  b.profile([[-.004,.051,.056,.015],[.025,.085,.077,.008],[.073,.107,.092,0],[.126,.118,.101,-.005],[.178,.116,.104,-.011],[.217,.091,.084,-.016],[.242,.033,.031,-.018],[.248,.001,.001,-.02]],skin,.005);
  for(const s of SIDES) {
    b.ball(s*.111,.107,-.003,.022,.039,.023,skin);
    b.ball(s*.125,.106,.009,.009,.023,.011,skinShade);
    b.ball(s*.064,.098,.077,.038,.034,.033,skin);
    b.ball(s*.044,.143,.088,.032,.017,.014,skinShade,0,s*.1);
    b.ball(s*.045,.145,.100,.023,.009,.008,0xe8dcd0);
    b.ball(s*.045,.145,.107,.010,.010,.004,job==="guard"?0x251a14:0x39271c);
    b.ball(s*.045+.002,.147,.111,.004,.004,.002,0x100b09);
    b.tube([[s*.019,.157,.100],[s*.046,.159,.104],[s*.072,.153,.087]],.0038,.0029,skinShade);
    b.tube([[s*.019,.177,.096],[s*.045,.179,.103],[s*.074,.17,.086]],.006,.0028,hair);
    b.ball(s*.011,.104,.115,.011,.008,.010,skin);
    b.ball(s*.009,.100,.12,.004,.003,.0025,0x694b3c);
  }
  b.ball(0,.122,.105,.013,.036,.02,skin);
  b.ball(0,.105,.12,.018,.014,.016,skin);
  b.tube([[-.025,.071,.095],[-.012,.076,.106],[0,.073,.109],[.012,.076,.106],[.025,.071,.095]],.004,.003,0x824b41);
  b.tube([[-.024,.069,.095],[0,.065,.108],[.024,.069,.095]],.0045,.0035,0xb46e60);
  b.ball(0,.040,.072,.044,.023,.035,skin);
  // A real hair cap plus shaped tapered strands; no bald strip behind the ears.
  b.ball(0,.202,-.020,.122,.069,.109,hair);
  b.ball(0,.153,-.066,.116,.106,.066,hair);
  for(let j=0;j<7;j++){
    const x=-.083+j*.027;
    b.tube([[x,.225,.05],[x*.96,.209,.084],[x*.85+.018,.193,.101]],.021,.007,hair);
  }
  for(const s of SIDES)b.tube([[s*.095,.202,.018],[s*.116,.171,.009],[s*.119,.132,.018]],.023,.006,hair);
  if(job==="blind"){
    for(const s of SIDES){
      b.ball(s*.048,.145,.112,.038,.025,.011,0x111318);
      b.ring(s*.048,.145,.117,.034,.004,0x6e6a60,0,0,.18);
      b.tube([[s*.080,.15,.11],[s*.126,.15,.047],[s*.127,.125,-.008]],.005,.005,0x48443d);
      b.tube([[s*.004,.059,.106],[s*.034,.054,.103],[s*.063,.038,.081]],.011,.002,p.hair);
    }
    b.box(0,.145,.12,.027,.008,.008,0x3b3933);
    b.ball(0,.251,-.015,.137,.035,.117,0x55503f);
    b.ball(0,.229,.098,.104,.012,.063,0x47432f);
  } else if(job==="guard"){
    b.ball(0,.244,-.007,.13,.04,.119,0x222b45);
    b.ball(0,.271,-.005,.146,.025,.13,0x25304a);
    b.ball(0,.228,.103,.104,.012,.071,0x15181b);
    b.ball(0,.25,.123,.023,.026,.008,0xd2ab4c);
    for(const s of SIDES)b.tube([[0,.086,.116],[s*.031,.085,.107],[s*.054,.071,.094]],.008,.003,hair);
  } else if(job==="medic"){
    b.ball(0,.230,-.05,.082,.05,.052,0xeeece2);
    b.box(0,.237,.01,.125,.058,.074,0xeeece2,0,0,-.15);
    b.box(0,.242,.051,.046,.013,.009,0xc4362b);
    b.box(0,.242,.052,.014,.046,.009,0xc4362b);
    b.ball(0,.117,-.116,.058,.054,.05,hair);
  } else {
    b.ring(0,.216,-.006,.111,.009,c,0,0,PI/2);
    b.ball(0,.206,-.119,.042,.043,.037,hair);
  }
  b.finish();
  const hairTail=pivot(head,"hair",0,.196,-.128);
  if(job==="runner"){const h=modelPart(hairTail,mats);h.tube([[0,0,0],[0,-.03,-.054],[.013,-.15,-.062],[.035,-.25,-.014]],.041,.007,hair);h.ring(0,-.009,-.009,.035,.006,c,0,0,PI/2);h.finish();}
  return hairTail;
}
function buildHand(wrist,mats,skin,s,scale,job) {
  const b=modelPart(wrist,mats);
  b.ball(0,-.036,.005,.036*scale,.048*scale,.023*scale,skin);
  b.ball(0,-.003,0,.027*scale,.025*scale,.021*scale,skin); b.finish();
  const fingers=pivot(wrist,"fingers",-s*.003,-.063*scale,.005);
  const f=modelPart(fingers,mats), thumb=pivot(wrist,"thumb",-s*.032*scale,-.025*scale,.014);
  const fingernail=colorFrom(skin,1.24);
  for(let k=0;k<4;k++){
    const x=(k-1.5)*.016*scale, len=[.039,.053,.057,.046][k]*scale;
    f.tube([[x,0,0],[x,-len*.55,.003],[x,-len,.010]],.010*scale,.007*scale,skin);
    f.ball(x,-len*.85,.014*scale,.005*scale,.010*scale,.002*scale,fingernail);
  }
  f.finish();
  const t=modelPart(thumb,mats); t.tube([[0,0,0],[-s*.011,-.016,.010],[-s*.009,-.034,.018]],.012*scale,.008*scale,skin);t.finish();
  return {fingers,thumb};
}

export function makeHuman(mats,job="runner",color) {
  job=Object.hasOwn(palette,job)?job:"runner";
  const p=palette[job], c=color??p.color, root=new T.Group();root.name=job;
  const hipY=p.shin+p.thigh+.068, headBase=p.stature-(job==="guard"?.30:.25), chestColor=job==="guard"?0x8fa6bd:job==="blind"?0x4b423b:job==="medic"?0xe4e6df:c;
  const pelvis=pivot(root,"hips",0,hipY,0), spine=pivot(pelvis,"spine",0,.06,0);
  const bottom=modelPart(pelvis,mats), body=modelPart(spine,mats);
  const hipWidth=p.hips+(job==="guard"?.06:.036), depth=p.chest*.82;
  bottom.profile([[-.09,.075,depth*.6],[-.045,hipWidth,depth],[.025,hipWidth,depth],[.085,hipWidth*.85,depth*.9]],p.lower,.022);
  if(job==="medic"||job==="blind") {
    const skirt=pivot(pelvis,"coat-hem",0,0,0), m=modelPart(skirt,mats);
    const length=job==="medic"?.27:.34;
    m.profile([[-length,.234,depth*1.2],[-length+.035,.231,depth*1.16],[-length*.6,.215,depth],[-.025,.175,depth*.9],[.065,.145,depth*.9]],chestColor,.044);
    if(job==="medic")m.profile([[-length+.03,.153,depth*1.28,.049],[-.16,.14,depth*1.18,.058],[.015,.135,depth*.94,.014]],0xeeeae1,.025);
    m.finish();
  }
  bottom.finish();
  const torsoHeight=headBase-hipY-.12, waist=job==="guard"?.20:job==="blind"?.166:p.hips*1.15, shoulder=p.shoulder;
  body.profile([[-.005,waist,.103],[.08,waist*1.025,p.chest*.92,.006],[torsoHeight*.46,shoulder*.96,p.chest,job==="guard"?.025:.008],[torsoHeight*.78,shoulder,p.chest*.91, .006],[torsoHeight-.018,shoulder*.63,p.chest*.65],[torsoHeight+.015,.063,.056]],chestColor,.028);
  body.profile([[torsoHeight-.03,.069,.06],[torsoHeight+.055,.052,.048,.005],[torsoHeight+.069,.048,.047,.005]],p.skin);
  // Garment collar, seams, and role-specific visual identity.
  for(const s of SIDES)body.tube([[s*.058,torsoHeight-.006,.045],[s*.105,torsoHeight-.05,.084],[s*.12,torsoHeight-.08,.096]],.010,.005,colorFrom(chestColor,.64));
  if(job==="runner"){
    body.box(0,.20,p.chest+.013,.165,.126,.009,0xe8e6da,0,0,-.05);
    for(const x of [-.035,.035]){for(const y of [.235,.20,.166])body.box(x,y,p.chest+.020,.044,.010,.006,0x242735);
      body.box(x+.016,.20,p.chest+.021,.011,.073,.006,0x242735);}
    for(const s of SIDES)body.tube([[s*.15,.055,.02],[s*.173,.18,.014],[s*.165,.27,.015]],.005,.004,colorFrom(c,.61));
  }
  if(job==="medic"){
    body.box(0,.17,p.chest+.010,.136,.246,.012,0xeeeae1);
    body.box(0,.245,p.chest+.02,.067,.021,.008,0xc4362b);
    body.box(0,.245,p.chest+.021,.021,.067,.008,0xc4362b);
    body.box(.078,.22,p.chest+.014,.048,.028,.009,c);
    for(const s of SIDES)body.tube([[s*.067,torsoHeight,.055],[s*.096,.29,p.chest+.013],[s*.045,.199,p.chest+.018]],.007,.007,0x262b2f);
    body.tube([[-.045,.199,p.chest+.018],[0,.177,p.chest+.02],[.045,.199,p.chest+.018]],.007,.007,0x262b2f);
    body.ball(.045,.196,p.chest+.03,.025,.025,.014,0xb4bfc1);
  }
  if(job==="blind"){
    body.tube([[0,torsoHeight-.035,p.chest*.75],[0,.19,p.chest+.013],[0,-.005,p.chest*.8]],.01,.008,0x25222a);
    for(const y of [.07,.16,.23])body.ball(.028,y,p.chest+.015,.013,.013,.006,0xc6a45c);
    body.ring(0,torsoHeight-.01,0,.066,.020,0x8c5a36,0,0,PI/2);
    body.tube([[.03,torsoHeight-.035,.071],[.065,.265,p.chest+.02],[.058,.125,p.chest+.02]],.032,.02,0x8c5a36);
  }
  if(job==="guard"){
    body.profile([[-.017,waist+.007,p.chest*.83],[.038,waist+.007,p.chest*.83]],0x222326);
    body.box(0,.009,p.chest*.83+.012,.073,.041,.021,0xd2ab4c);
    body.tube([[0,torsoHeight-.025,.065],[0,.26,p.chest],[0,.09,p.chest]],.019,.029,0x202333);
    for(const s of SIDES){
      body.box(s*.117,.24,p.chest+.003,.094,.075,.009,0x7f95ac);
      body.box(s*.117,.278,p.chest+.009,.10,.017,.012,0x28344f);
      body.box(s*.197,torsoHeight-.025,.002,.116,.024,.065,0x28344f,0,s*.10);
    }
    body.ball(-.116,.217,p.chest+.015,.023,.028,.007,0xd2ab4c);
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
    }
    tb.finish();
    const knee=pivot(thigh,"knee",-0,-p.thigh,0),kb=modelPart(knee,mats);
    const kneeColor=job==="runner"?p.skin:p.lower;
    kb.profile([[-p.shin-.008,r*.43,r*.45],[-p.shin*.78,r*.53,r*.56],[-p.shin*.38,r*.74,r*.81],[-.04,r*.59,r*.65],[.035,r*.56,r*.62]],kneeColor,.027);
    if(job==="runner"){
      kb.profile([[-p.shin+.002,r*.45,r*.5],[-p.shin+.085,r*.48,r*.54],[-p.shin+.112,r*.50,r*.56]],0xe8e6da,.017);
      if(s<0)kb.ball(0,.003,.04,r*.76,r*.58,.029,0x252731);
    }
    kb.finish();
    const ankle=pivot(knee,"ankle",0,-p.shin,0),fb=modelPart(ankle,mats);
    const shoeW=job==="guard"?.093:.072;
    fb.ball(0,-.022,.047,shoeW,.044,.121,p.shoe);
    fb.box(0,-.051,.038,shoeW*1.85,.029,.222,job==="runner"?0xe6e2d9:colorFrom(p.shoe,.6));
    fb.ball(0,-.006,-.031,shoeW*.86,.049,.059,p.shoe);
    for(let i=0;i<3;i++)fb.tube([[-shoeW*.52,.007,.031+i*.024],[shoeW*.52,.009,.031+i*.024]],.0034,.0034,job==="runner"?0xe8e6da:colorFrom(p.shoe,1.35));
    fb.finish();

    const shoulderJoint=pivot(spine,"shoulder",s*(p.shoulder+.019),torsoHeight-.061,0);
    const upper=pivot(shoulderJoint,"upper-arm",0,0,0),ub=modelPart(upper,mats);
    const armR=job==="guard"?.071:job==="blind"?.060:.047;
    const longSleeve=job==="blind";
    ub.profile([[-p.upperArm-.008,armR*.69,armR*.68],[-p.upperArm*.65,armR*.83,armR*.85],[-p.upperArm*.25,armR,armR],[.015,armR*.95,armR*.91]],longSleeve?chestColor:p.skin,.018);
    if(job!=="runner"){ub.profile([[-p.upperArm*(longSleeve?.99:.50),armR*1.04,armR*1.08],[-p.upperArm*.23,armR*1.13,armR*1.09],[.026,armR*1.06,armR*1.02]],chestColor,.028);if(!longSleeve)ub.profile([[-p.upperArm*.5,armR*1.06,armR*1.1],[-p.upperArm*.42,armR*1.07,armR*1.1]],colorFrom(chestColor,.73));}
    if(job==="guard"&&s>0)ub.profile([[-.074,armR*1.17,armR*1.12],[-.029,armR*1.17,armR*1.12]],c);
    ub.finish();
    const elbow=pivot(upper,"elbow",0,-p.upperArm,0),eb=modelPart(elbow,mats);
    eb.profile([[-p.foreArm-.012,armR*.48,armR*.5],[-p.foreArm*.7,armR*.54,armR*.56],[-p.foreArm*.28,armR*.78,armR*.76],[.025,armR*.66,armR*.65]],longSleeve?chestColor:p.skin,.016);
    if(longSleeve)eb.profile([[-p.foreArm-.006,armR*.56,armR*.57],[-p.foreArm+.034,armR*.60,armR*.61]],colorFrom(chestColor,.65),.018);
    if(job==="runner")eb.profile([[-p.foreArm+.015,armR*.6,armR*.64],[-p.foreArm+.056,armR*.62,armR*.64]],0xe8e6da);
    eb.finish();
    const wrist=pivot(elbow,"wrist",0,-p.foreArm,0);
    const hand=buildHand(wrist,mats,p.skin,s,job==="guard"?1.08:.94,job);
    limbs.push({side:s,thigh,knee,ankle,shoulder:shoulderJoint,upper,elbow,wrist,...hand});
  }
  const gear=pivot(root,"gear"), harness=pivot(gear,"harness");
  const eq=modelPart(harness,mats);
  if(job==="runner"){eq.box(.12,.01,-.10,.14,.105,.066,0x343a46,-.32);eq.ring(0,.033,0,.135,.014,0x343a46,0,0,PI/2);}
  else if(job==="medic"){eq.tube([[-.16,.39,.04],[-.08,.28,.13],[.14,.07,.14],[.23,-.08,.06]],.014,.014,0x6a4a37);eq.box(.25,-.08,.015,.118,.18,.24,0xe1ddd0);eq.box(.315,-.08,.015,.008,.026,.10,0xc4362b);eq.box(.316,-.08,.015,.008,.10,.026,0xc4362b);}
  else if(job==="blind"){eq.tube([[.15,.37,.03],[.06,.21,.12],[-.17,.005,.11],[-.22,-.075,.02]],.014,.014,0x5b4330);eq.box(-.23,-.07,-.05,.11,.18,.18,0x785c3c,-.25);}
  else {eq.box(-.225,.025,.055,.065,.125,.061,0x1c1e22);eq.tube([[-.23,.08,.06],[-.233,.18,.061]],.007,.007,0x141518);eq.tube([[.22,.035,-.028],[.28,-.27,-.042]],.023,.026,0x252524);}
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
  lb.box(0,-.002,-.009,.065,.052,.041,0x343a40);
  lb.ball(0,0,.015,.025,.022,.010,0xfff7bf,0,0,0,"neon");lb.finish();
  root.userData.rig={job,p,hipY,pelvis,spine,neck,head,hair,limbs,gear,harness,cane,lamp,phase:0,speed:0,look:0,reach:0,hurt:0,track:0};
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
function legIK(l,p,h,z,raise,kneel=0){
  const a=p.thigh,b=p.shin;
  let y=h-.068-raise;
  let d=Math.hypot(y,z), max=a+b-.004, min=Math.abs(a-b)+.01;
  if(d>max){const s=max/d;y*=s;z*=s;d=max;}
  if(d<min)d=min;
  const k=Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
  const x=Math.atan2(-z,y)-Math.atan2(b*Math.sin(k),a+b*Math.cos(k));
  l.thigh.rotation.set(clamp(x,-1.1,.7),0,0);
  l.knee.rotation.x=clamp(k,0,1.50+.80*kneel);
  l.ankle.rotation.x=-l.thigh.rotation.x-l.knee.rotation.x;
}
function envelope(progress) {
  const s=clamp(Number(progress)||0,0,1);
  return Math.sin(PI*s);
}
const lowerActions = new Set(["pickup","collect","ward","fuse","key","note","drop","toggle"]);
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
  const action=state.action||"", progress=Number.isFinite(state.actionProgress)?state.actionProgress:.5;
  const amount=action?envelope(progress):0;
  r.reach+=(amount-r.reach)*ease;
  const reach=r.reach;
  const fear=clamp(Number(state.fear)||0,0,1);
  r.hurt+=(clamp(Number(state.hurt)||0,0,1)-r.hurt)*ease;
  const hurt=r.hurt;
  // Catch does not lock gameplay or delay respawn. If the survivor stays
  // still, show a knee-first collapse and recovery; walking blends it out.
  const fall=action==="caught"?Math.sin(PI*clamp(progress,0,1))*(1-walking):0;
  const squat=reach*(lowerActions.has(action)? .035 : 0)+.055*hurt+.30*fall;
  const breath=.0028*Math.sin(t*2.3+p.hips*19);
  const bob=.016*walking*(.45+.55*run)*(.4+.6*Math.abs(Math.cos(r.phase)));
  // Feet are the floor reference; vertical bob does not change collision.
  pelvis.position.y=r.hipY-.012+bob-squat+breath;
  pelvis.rotation.set(0,0,0);
  const bend=(job==="blind"?.105:job==="guard"?.022:0)+run*.14+reach*(lowerActions.has(action)?.19:.035)+hurt*.30+fall*.23;
  spine.rotation.x=clamp(bend,-.10,.65);
  spine.rotation.y=clamp(Math.sin(r.phase)*walking*.055+r.look*.52,-.22,.22);
  spine.rotation.z=clamp(.018*Math.sin(r.phase)*walking-.053*hurt,-.12,.12);
  const lookPitch=clamp(Number(state.pitch)||0,-.48,.45);
  neck.rotation.x=-lookPitch*.4-bend*.32;
  neck.rotation.y=r.look*.5;
  head.rotation.x=-lookPitch*.50-bend*.36+Math.sin(t*8)*fear*.025;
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
    legIK(l,p,pelvis.position.y,z,lift,fall);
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
    l.wrist.rotation.z=clamp(s*reach*.10,-.25,.25);
    const grip=job==="blind"&&i===0 ? .77 : active&&action? .66*reach : .14+.10*walking+.25*fear;
    l.fingers.rotation.x=-clamp(grip,.08,.82);l.thumb.rotation.z=s*clamp(grip*.55,.05,.45);
  }
  localPoseFrom(gear,pelvis,_tip.set(0,0,0),harness.position,harness.quaternion);
  // Put the head lamp exactly on its animated forehead, and other work
  // lights on their upper chest; position + direction follow their parent.
  if(job==="runner")localPoseFrom(group,head,_tip.set(0,.218,.110),lamp.position,lamp.quaternion);
  else localPoseFrom(group,spine,_tip.set(job==="guard"?.16:-.11,.27,p.chest+.015),lamp.position,lamp.quaternion);
  if(cane) {
    localPoseFrom(gear,limbs[0].wrist,_tip.set(-.005,-.029,.034),cane.position,cane.quaternion);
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
