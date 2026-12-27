import {exitChoreography} from "./exit-motion.js";
import { addDormCamera } from "./dorm-cctv-models.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { deskDetails, equipment, interactiveDetails, signAtlas, facade, grounds, sanitary, dormMaterials, roomPalette, roomDetails } from "./dorm-details.js";
import * as T from "three";
import { plans, levels, storey, flights, run, sites, cameras, poweredAt, stairAt } from "./dorm-plan.js";
import { slab, sealed, dormSight } from "./dorm-path.js";
import { available, done, names, target, pages, escapeReady, dormQuestMarkerStations } from "./dorm-quests.js";
import { doorClosed } from "./room-door.js";
import { roomLightOn } from "./map-interactions.js";

const pi=Math.PI;
const iron=0x475555, rust=0x794638, wood=0x846146, bone=0xe2d9bb, dark=0x222828;
const brass=0xd3af6c, mint=0x7de2bc, ember=0xf16b45;
function boxBatch(group,materials){
  const batch=new Map();
  function box(x,y,z,w,h,d,material="plain",tint=0xffffff,ry=0,rz=0,rx=0){
    if(!batch.has(material))batch.set(material,[]);
    batch.get(material).push({x,y,z,w,h,d,tint,ry,rz,rx});
  }
  function finish(){
    const temp=new T.Object3D(),color=new T.Color();
    for(const [key,rows] of batch){
      const geo=new T.BoxGeometry();
      const mesh=new T.InstancedMesh(geo,materials[key],rows.length);
      rows.forEach(({x,y,z,w,h,d,tint,ry,rz,rx},i)=>{
        temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,"YZX");temp.scale.set(w,h,d);temp.updateMatrix();
        mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,color.setHex(tint).convertLinearToSRGB());
      });
      mesh.computeBoundingSphere();group.add(mesh);
    }
  }
  return {box,finish};
}

// Cut the real courtyard and stair openings out of each slab.
function deck(box,f){
  const cuts=flights.slice(0,2).map(s=>[s.x-s.w/2,s.x+s.w/2,s.z-run,s.z]);
  cuts.push([-6,6,-8,8]);
  const xs=[-23,...cuts.flatMap(c=>c.slice(0,2)),23].sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],x=(a+b)/2;
    const cut=cuts.find(c=>x>c[0]&&x<c[1]);
    for(const [lo,hi] of cut?[[-16,cut[2]],[cut[3],16]]:[[-16,16]]){
      box(x,-.125,(lo+hi)/2,b-a,.25,hi-lo,"tile",f===3?0x9a8680:0xe6e5dc);
      if(f>1)box(x,-.27,(lo+hi)/2,b-a,.05,hi-lo,"plaster",0xb6b6a0);
    }
  }
  if(f===1){
    box(0,-.2,0,60,.34,48,"plaster",0x687477);
    box(0,-.055,0,12,.1,16,"tile",0x678578);
    for(const x of [-25,-21,-17,-13,-9])box(x,.005,20,.09,.02,5.2,"plain",bone);
    for(let i=-6;i<=6;i++)box(0,.005,-19.7+i*.48,2.3,.02,.28,"plain",0x738888);
  }else{
    for(const [x,z,w,d] of [[23.6,9.5,1.2,12],[26.8,9.5,2,12],[25,4.25,1.6,1.5],[25,13.75,1.6,3.5]])
      box(x,-.1,z,w,.2,d,"plain",iron);
  }
  for(const s of flights){
    const metal=s.id==="C";
    if(f<4){
      for(let i=0;i<22;i++){
        const z=s.z-run*(i+.5)/22,y=(i+1)*storey/22;
        box(s.x,y-.095,z,s.w,.19,run/22+.01,metal?"plain":"plaster",metal?iron:0xc3bda8);
        box(s.x,y+.003,z+.13,s.w,.01,.045,"plain",i%4?brass:bone);
        if(!(i%3))for(const k of [-1,1])
          box(s.x+k*s.w*.49,y+.5,z,.05,1,.05,"plain",iron);
      }
      for(const k of [-1,1])box(s.x+k*s.w*.49,storey/2+1.06,s.z-run/2,.075,.085,Math.hypot(run,storey),"plain",brass,0,0,Math.atan(storey/run));
    }
    if(f===1||f===4){
      const z=s.z-(f===1?run:0);
      box(s.x,.6,z,s.w,1.2,.08,"plain",iron);
      box(s.x,1.18,z,s.w,.05,.1,"plain",brass);
    }
  }
}
function wallSet(f,b){
  const {box}=b;
  for(const w of plans[f].walls){
    const {x,z,w:width,d,kind}=w;
    if(kind==="outer"){facade(w,b);continue;}
    if(kind==="rail"||kind==="banister"){
      const long=width>d;
      for(const y of [.15,.6,1.08])box(x,y,z,width,.065,d,"plain",y===1.08?0x98a192:iron);
      const count=Math.ceil(Math.max(width,d)/1.3);
      for(let i=0;i<=count;i++)box(x+(long?width:0)*(i/count-.5),.54,z+(long?0:d)*(i/count-.5),.065,1.08,.065,"plain",iron);
      continue;
    }
    if(kind==="window"||kind==="boards"){
      // These private-room boundaries face the internal outer corridor,
      // not the outdoors. Match the existing solid collision/LOS partition.
      box(x,1.765,z,width,3.53,d,"wall",f===3?0x89736c:0xecebdc);
      box(x,.11,z,width+.025,.22,d+.025,"plain",0x303735);
      if(kind==="boards")for(const side of [-1,1])for(let i=0;i<5;i++)
        box(x+side*.13,1.08+i*.3,z,.10,.23,d-.08,"wood",wood,0,0,i%2?.08:-.08);
      continue;
    }
    if(kind==="bath-door"){
      // The leaf is parked open at its jamb; physical width and direction
      // match dorm-plan, while the handle and kickplate stay inside it.
      box(x,1.12,z,width,2.24,d,"wood",0x756d58);
      box(x,2.21,z,width+.015,.065,d,"plain",iron);
      box(x,.11,z,width+.018,.16,d-.04,"enamel",0xa5a797);
      for(const k of [-1,1]){
        box(x+k*width*.5,1.05,z+d*.33,.018,.15,.078,"plain",iron);
        box(x+k*(width*.5+.035),1.05,z+d*.30,.055,.052,.16,"plain",brass);
      }
      continue;
    }
    if(kind==="bathroom"){
      // Upper rendered partition remains opaque to sight, exactly as collision.
      box(x,1.765,z,width,3.53,d,"wall",0xc2c3af);
      box(x,.85,z,width+.012,1.68,d+.012,"ceramic",0x9eb5ac);
      box(x,1.72,z,width+.018,.045,d+.018,"plain",0x596e66);
      box(x,.075,z,width+.021,.14,d+.021,"plain",0x707c73);
      continue;
    }
    const h=kind==="fence"?2.45:3.53;
    box(x,h/2,z,width,h,d,"wall",f===3?0x89736c:f===2?0xecebdc:0xd4d7bc);
    box(x,.11,z,width+.025,.22,d+.025,"plain",0x303735);
  }
}
function furnishings(p,b,art,plate,mats){
  const {x,z,w,d,kind,id,floor:f}=p;
  const {box}=b;
  const at=(dx,y,dz,a,h,c,paint,mat="plain",...r)=>box(x+dx,y,z+dz,a,h,c,mat,paint,...r);
  const cylinder=(y,r,h,color,dx=0,dz=0)=>art.part(new T.CylinderGeometry(r,r,h,16),x+dx,y,z+dz,"plain",color);
  const legs=(height,tint)=>{
    for(const a of [-1,1])for(const k of [-1,1])at(a*(w/2-.09),height/2,k*(d/2-.09),.08,height,.08,tint);
  };
  if(sanitary(p,b,art)||equipment(p,b,art,plate))return;
  if(kind==="pillar"){at(0,1.72,0,w,3.44,d,0xe1d6c7,"wall");return;}
  if(["bed","bunk","covered","burnt","sofa","bench"].includes(kind)){
    const seat=kind==="sofa"||kind==="bench",char=kind==="burnt",covered=kind==="covered";
    const [color,accent]=roomPalette(p.room??0);
    // Mattress and bedding follow the long axis of the collision footprint.
    const turned=!seat&&d>w,L=turned?d:w,W=turned?w:d,angle=turned?pi/2:0;
    const part=(u,y,v,len,h,width,col,mat="plain",ry=0,rz=0,rx=0)=>{
      const dx=turned?v:u,dz=turned?-u:v;
      box(x+dx,y,z+dz,len,h,width,mat,col,angle+ry,rz,rx);
    };
    legs(.42,iron);
    part(0,.42,0,L,.14,W,char?dark:wood,"wood");
    if(seat){
      at(0,.8,d*.42,w,.72,.16,kind==="sofa"?0x516e65:wood,"fabric");
      at(0,.54,0,w,.16,d,0x778578,"fabric");
      for(const k of [-1,1])at(k*(w/2-.11),.68,0,.18,.26,d-.05,0x5d7469,"fabric");
      if(kind==="sofa")for(let i=-1;i<=1;i++)at(i*w*.26,.66,d*.24,w*.28,.20,.27,0x899b8b,"fabric");
      return;
    }
    for(const lift of kind==="bunk"?[0,1.16]:[0]){
      // Piped seams, cotton sheets and creased top duvet, layered over frame.
      part(0,.55+lift,0,L-.065,.17,W-.065,char?0x4b4841:0xc9c4ae,"fabric");
      for(const k of [-1,1])part(0,.595+lift,k*(W/2-.047),L-.09,.025,.025,char?0x44362d:bone,"fabric");
      for(const k of [-1,1])part(k*(L/2-.062),.595+lift,0,.024,.025,W-.1,char?dark:bone,"fabric");
      // Rounded cotton pillow catches the directional flashlight instead of
      // appearing as a hard rectangular block; retain the footprint.
      const pu=L*.29;
      art.part(new RoundedBoxGeometry(L*.25,.175,W*.72,2,.062),
        x+(turned?0:pu),.71+lift,z+(turned?-pu:0),mats.fabric,char?0x514a43:0xf0e6cc,angle-.04);
      for(const k of [-1,1])part(L*.29,.77+lift,k*W*.29,L*.22,.018,.021,char?dark:0xb4ad9e,"plain");
      part(-L*.20,.68+lift,0,L*.55,.10,W-.06,char?0x423b34:covered?bone:color,char?"soot":"fabric");
      for(let i=0;i<5;i++)part(-L*.41+i*L*.096,.732+lift,0,.025,.008,W*.91,char?0x594936:color,"fabric",i*.021);
      for(const k of [-1,1])part(-L*.20,.62+lift,k*(W/2-.035),L*.54,.26,.06,char?dark:color,char?"soot":"fabric");
      if(covered){
        part(0,.74+lift,0,L-.04,.095,W-.025,0xc9c2b7,"fabric");
        for(const k of [-1,1])part(0,.51+lift,k*(W/2-.024),L-.03,.52,.048,0xc9c2b7,"fabric");
      }
      if(char)for(let j=0;j<7;j++)part(Math.sin(j*2.4)*L*.39,.748+lift,Math.cos(j*1.3)*W*.37,.12,.025,.13,0x302b27,"soot",j*.3);
    }
    for(const a of [-1,1])for(const k of [-1,1])part(a*(L/2-.045),kind==="bunk"?1.13:.49,k*(W/2-.04),.055,kind==="bunk"?2.26:.98,.055,iron);
    for(const k of [-1,1]){
      part(L/2-.046,.91, k*W*.26,.052,.10,W*.35,wood,"wood");
      part(L*.22,.08,k*.12,.29,.14,.15,char?0x51463b:dark);
    }
    if(kind==="bunk"){
      // Guard rails and ladder on the short end, contained within bed bounds.
      for(const k of [-1,1])part(0,2.04,k*(W/2-.035),L-.11,.055,.065,iron);
      for(let j=0;j<7;j++)part(-L/2+.067,.30+j*.26,0,.065,.045,W*.52,iron);
      for(const k of [-1,1])part(-L/2+.067,1.02,k*W*.28,.065,2.02,.065,iron);
    }
    return;
  }
  if(kind==="shelf"||kind==="files"||kind==="washer"){
    // Long service blocks used to look like blank cyan cubes from the
    // walkway. Model their usable long face, with geometry kept in bounds.
    const sideways=d>w,L=sideways?d:w,D=sideways?w:d,angle=sideways?pi/2:0;
    const unit=(u,y,v,A,H,B,color,mat="plain",ry=0)=>{
      at(sideways?v:u,y,sideways?-u:v,A,H,B,color,mat,angle+ry);
    };
    if(kind==="washer"){
      const count=Math.max(1,Math.round(L/.91)),span=L/count;
      for(let n=0;n<count;n++){
        const u=(n+.5)*span-L/2,ww=span-.055,rr=Math.min(.34,ww*.36,D*.33);
        unit(u,.54,0,ww,1.08,D-.045,0xb9c0b7,"enamel");
        unit(u,1.10,0,ww,.045,D-.03,0x949f94,"enamel");
        for(const k of [-1,1]){
          const v=k*(D/2-.018);
          const X=x+(sideways?v:u),Z=z+(sideways?-u:v);
          art.part(new T.CylinderGeometry(rr+.045,rr+.045,.042,18),X,.51,Z,"plain",iron,0,sideways?pi/2:0,sideways?0:pi/2);
          art.part(new T.CylinderGeometry(rr,rr,.046,18),X+k*(sideways?.019:0),.51,Z+k*(sideways?0:.019),"plain",dark,0,sideways?pi/2:0,sideways?0:pi/2);
          art.part(new T.CylinderGeometry(rr*.75,rr*.75,.052,18),X+k*(sideways?.024:0),.51,Z+k*(sideways?0:.024),"plain",0x829997,0,sideways?pi/2:0,sideways?0:pi/2);
          unit(u,.93,v,ww*.82,.12,.032,0x596c66);
          unit(u-ww*.25,.93,v+k*.025,.12,.052,.028,0x313c38);
          unit(u+ww*.24,.93,v+k*.025,.075,.072,.045,n%2?mint:brass);
          unit(u+rr*.73,.55,v+k*.02,.055,.13,.03,0x9faaa0);
        }
      }
      return;
    }
    const h=kind==="files"?1.94:2.1,paint=kind==="files"?0x8b9290:0x6e7a74;
    if(kind==="files"){
      const bays=Math.max(1,Math.round(L/.7)),span=L/bays;
      unit(0,h/2,0,L,h,D,paint,"enamel");
      for(let n=0;n<bays;n++)for(let j=0;j<4;j++)for(const k of [-1,1]){
        const u=(n+.5)*span-L/2,v=k*(D/2+.005),y=.29+j*.43;
        unit(u,y,v,span-.055,.39,.025,0x65716d,"enamel");
        unit(u,y+.09,v+k*.026,span*.42,.055,.02,0xc6bfa5);
        unit(u,y-.06,v+k*.026,.14,.034,.033,iron);
      }
      return;
    }
    // Open storage shelves retain a central opaque back so the authored
    // collision/sight footprint remains truthful. Functional electrical,
    // record and laundry supplies are contained within the original prop.
    unit(0,h*.5,0,L-.09,h,.13,0x53625b,"enamel");
    for(const k of [-1,1])unit(k*(L/2-.055),h*.5,0,.075,h,D,paint,"enamel");
    for(let j=0;j<5;j++)unit(0,.08+j*.49,0,L,.065,D,paint,"enamel");
    const bays=Math.max(1,Math.round(L/.75)),span=L/bays;
    for(let n=0;n<bays;n++)for(let j=0;j<4;j++)for(const k of [-1,1]){
      const u=(n+.5)*span-L/2,v=k*D*.27,y=.12+j*.49;
      if((n+j+p.floor)%3===0){
        for(let a=-1;a<=1;a++)unit(u+a*span*.19,y+.14,v,span*.15,.27,D*.32,[0x6c756c,0xb9ab83,0x91735d][a+1],"wood");
      }else{
        unit(u,y+.12,v,span*.70,.24,D*.37,j%2?0x8a836a:0x746b51,"wood");
        unit(u,y+.14,v+k*D*.19,span*.36,.05,.018,0xc1ba9d);
      }
    }
    return;
  }
  if(["closet","crate","bin","sink","booth"].includes(kind)){
    const h=kind==="crate"?.78:kind==="washer"||kind==="sink"||kind==="bin"?1.1:2.12;
    const paint=kind==="closet"?0x645143:kind==="crate"?0x9b774f:kind==="washer"?0xb6beb6:0x738080;
    at(0,h/2,0,w,h,d,paint,kind==="closet"?"wood":"plain");
    for(const dir of [-1,1]){
      const face=dir*(d/2+.012);
      if(kind==="booth")at(0,1.5,face,w-.22,.79,.05,0x1e3136);
      else if(kind==="closet"){
        at(0,1,face,.025,1.97,.02,dark);
        for(const a of [-1,1]){
          at(.1*a,1,face,.04,.25,.085,brass);
          for(let j=0;j<4;j++)at(a*.33,1.61+j*.06,face,.33,.026,.024,dark);
        }
      }else for(let j=0;j<3;j++)at(0,h*(.18+.32*j),face,w*.91,.055,.04,iron);
    }
    if(kind==="sink"){
      at(0,1.07,0,w+.025,.08,d+.025,0xc4cac1,"enamel");
      art.ball(x,1.11,z,w*.32,.034,d*.31,"plain",0x435552);
      at(0,1.25,-d*.39,.065,.27,.065,iron);
      at(0,1.36,-d*.25,.065,.05,d*.3,iron);
      at(0,1.62,-d*.46,w*.74,.74,.044,0xa8c3c1,"mirror");
    }
    if(kind==="booth"){
      at(0,2.18,0,w,.18,d,0x67736e,"enamel");
      for(const k of [-1,1]){
        at(k*(w/2-.04),1.58,0,.085,.09,d,iron);
        at(k*(w/2+.013),1.55,0,.026,.79,d*.72,0x617a76,"vehicleGlass");
        for(const t of [-1,1])at(k*(w/2+.02),1.55,t*d*.36,.045,.85,.04,iron);
        at(0,1.58,k*(d/2-.05),w,.08,.085,iron);
      }
      at(0,.79,-d*.508,.76,1.51,.028,0x42504c,"enamel");
      at(.29,.99,-d*.52,.052,.12,.05,brass);
      at(0,.03,-d*.39,w*.68,.06,.12,0x424c4c);
    }
    return;
  }
  if(kind==="tank"||kind==="well"){
    const h=kind==="well"?.88:2.5;
    cylinder(h/2,w/2,h,kind==="well"?0x6a6b62:0x3d6972);
    cylinder(h+.01,w*.42,.035,dark);
    for(const y of [.13,h*.25,h*.5,h*.75,h-.09])cylinder(y,w/2+.028,.055,iron);
    if(kind==="tank"){
      cylinder(h+.08,w*.17,.12,iron);
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        at(Math.cos(a)*w*.44,h*.61,Math.sin(a)*w*.44,.09,h*.79,.1,0x456064,"enamel",a);
      }
      art.wire([[x+w*.23,h-.14,z],[x+w*.43,h-.14,z],[x+w*.45,.21,z],[x+w*.45,.17,z+d*.38]],.055,iron);
      at(w*.45,.65,0,.11,.16,.16,rust);
      plate("น้ำ",x,1.86,z+d*.50,.54,0);
    }
    return;
  }
  if(kind==="tree"){
    art.part(new T.CylinderGeometry(.18,.47,5.8,10),x,2.9,z,"wood",0x76533e,0,.04);
    for(let i=0;i<11;i++){
      const dx=Math.sin(i*2.4),dz=Math.cos(i*2.4),y=3.54+i*.358;
      const r=1.4+Math.sin(i*1.4)*.61;
      art.wire([[x-.06,y-1.6,z],[x+dx*.6,y-.68,z+dz*.7],[x+dx*r,y,z+dz*r]],.088,0x644833);
      for(let j=0;j<4;j++)art.part(mergeVertices(new T.DodecahedronGeometry(.85+j*.12,0).scale(1,.68,1)),
        x+dx*r+.52*Math.sin(j*2),y+j*.2,z+dz*r+.61*Math.cos(j*2),"plain",[0x244436,0x345747,0x47573b,0x48684f][(i+j)%4],i*.74,j*.26);
      at(dx*.35,.14,dz*.35,.13,.19,.47,0x5b4330,"wood",i*2.4);
    }
    for(const [y,color] of [[1.2,0xad422d],[1.4,brass],[1.54,0x368573]])cylinder(y,.43,.12,color);
    return;
  }
  if(kind==="line"){
    for(const k of [-1,1])at(0,1,k*d*.5,.065,2,.065,iron);
    at(0,2,0,.045,.04,d,iron);
    for(const k of [-1,0,1])at(0,1.43,k*1.54,.06,1.15,.96,k?0x94867e:bone);
    return;
  }
  if(kind==="antenna"){
    cylinder(2.1,.09,4.2,iron);
    for(let i=0;i<5;i++)at(0,2.9+i*.25,0,1.8-i*.26,.05,.05,iron);
    at(0,4.3,0,.14,.16,.14,ember,"neon");return;
  }
  if(kind==="car"||kind==="bike"){
    const car=kind==="car";
    if(!car){
      for(const k of [-1,1]){
        art.part(new T.CylinderGeometry(.32,.32,.13,16),x,.34,z+k*.65,"plain",dark,0,pi/2);
        art.part(new T.CylinderGeometry(.18,.18,.15,12),x,.34,z+k*.65,"plain",iron,0,pi/2);
      }
      at(0,.56,0,.32,.46,1.39,0x602f27);
      at(0,.83,.21,.49,.13,1.06,dark);
      at(0,.96,-.55,.38,.68,.26,iron);
      at(0,1.27,-.49,.75,.047,.09,dark);
      at(0,1.13,-.71,.18,.15,.067,bone);
      at(0,.48,.58,.28,.15,.08,rust);
      at(0,.36,.17,.21,.29,.31,iron,"enamel");
      at(.18,.31,.32,.055,.105,.57,iron);
      for(const k of [-1,1]){
        at(k*.22,1.22,-.46,.05,.09,.055,iron);
        at(k*.25,1.32,-.48,.19,.12,.043,0x72827d,"mirror");
      }
      return;
    }
    at(0,.64,0,w,.63,d,x%3?iron:0x6f3c35);
    at(0,1.14,0,w*.87,.57,d*.55,0x243238);
    at(0,1.44,0,w*.88,.07,d*.51,iron);
    for(const k of [-1,1]){
      at(k*w*.445,1.14,0,.041,.40,d*.42,0x53696b,"vehicleGlass");
      at(k*w*.45,1.14,0,.048,.39,.07,dark);
      at(k*w*.5,.87,0,.044,.04,d*.76,iron);
      for(const j of [-1,1]){
        at(k*w*.50,.84,j*d*.17,.048,.035,.15,0xb9b8ad);
        at(k*w*.50,.57,j*d*.27,.033,.043,d*.28,rust,"soot");
      }
      at(0,1.17,k*d*.277,w*.77,.44,.036,0x526669,"vehicleGlass");
      at(0,.51,k*d*.495,w*.75,.105,.065,0x4a5555);
      at(0,.64,k*d*.50,.43,.16,.027,0xc2c2b3);
      if(k<0)for(let n=-2;n<=2;n++)at(n*.12,.74,-d*.51,.08,.045,.02,dark);
    }
    for(const dx of [-1,1])for(const dz of [-1,1]){
      art.part(new T.CylinderGeometry(.365,.365,.237,14),x+dx*w*.46,.365,z+dz*d*.31,"plain",dark,0,pi/2);
      art.part(new T.CylinderGeometry(.195,.195,.243,12),x+dx*w*.46,.365,z+dz*d*.31,"plain",iron,0,pi/2);
      at(dx*w*.3,.71,dz*d*.51,w*.21,.17,.09,dz<0?bone:rust);
    }
    return;
  }
  if(kind==="motor"){
    at(0,.63,0,w,1.26,d,0x88938b);
    for(let i=0;i<10;i++)at(0,.24+i*.09,d*.5,w*.85,.045,.05,dark);
    cylinder(1.29,.53,.06,iron);
    for(const k of [-1,1])at(k*w*.35,.06,0,.32,.12,d*.82,iron);
    at(0,1.36,0,w*.62,.20,d*.25,0x697e75,"enamel");
    for(let i=0;i<7;i++)at(0,1.48,-d*.28+i*d*.09,w*.51,.04,.035,iron);
    art.wire([[x-w*.32,.34,z-d*.42],[x-w*.40,.18,z-d*.36],[x-w*.43,.18,z+d*.40],[x-w*.42,.57,z+d*.43]],.041,rust);
    return;
  }
  if(kind==="gate"){
    const k=id==="รั้วหลัง"?1:-1;
    at(0,1.18,0,w,2.36,.18,iron);
    for(let i=-3;i<=3;i++)at(i*.21,1.25,0,.04,2.18,.28,dark);
    plate(id,x,1.68,z+(f===4?1:k)*.17,1.45,f===4||k===1?0:pi,true);return;
  }
  if(kind==="panel"){
    at(0,1.15,0,w,2.3,d,iron);
    if(p.dx){
      // Side-facing panel: use the authored approach vector instead of
      // putting the controls on the narrow end of its collision footprint.
      // Only the trim protrudes (less than a normal character radius).
      const side=Math.sign(p.dx),face=side*w*.5;
      at(face,1.48,0,.035,1.31,d*.94,dark);
      for(let i=0;i<6;i++){
        const dz=(i%3-1)*d*.30,y=1.22+Math.floor(i/3)*.50;
        at(face+side*.025,y,dz,.055,.39,d*.25,0x40504e);
        at(face+side*.055,y,dz,.039,.13,d*.12,i%2?brass:ember);
        at(face+side*.055,y-.14,dz,.036,.028,d*.12,iron);
      }
      at(face+side*.03,2.16,0,.025,.1,d*.86,brass);
      at(face+side*.03,.54,0,.028,.035,d*.82,dark);
      for(const k of [-1,1])at(face+side*.04,.50,k*d*.41,.034,.22,.04,iron);
      return;
    }
    for(let i=0;i<6;i++){
      const dx=(i%3-1)*.39,y=1.24+Math.floor(i/3)*.52;
      at(dx,y,0,.26,.4,d+.045,dark);
      at(dx,y,0,.14,.13,d+.14,i%2?brass:ember);
    }
    at(0,2.16,0,w*.8,.08,d+.025,brass);return;
  }
  if(id==="ห้องน้ำ"||id==="น้ำรวม"){
    // Same station footprint, stand, drawer anchors and interaction height.
    // These are maintenance/search cabinets, not bedroom desks and chairs.
    const dx=p.dx||0,dz=p.dz||0,side=!!dx;
    const W=side?d:w,D=side?w:d,angle=Math.atan2(dx,dz);
    const put=(u,y,v,A,H,B,tint,mat="plain")=>at(dx*v+dz*u,y,dz*v-dx*u,side?B:A,H,side?A:B,tint,mat);
    put(0,.08,0,W-.12,.16,D-.12,iron);
    put(0,.49,-.025,W-.07,.74,D-.08,0x768780,"enamel");
    put(0,.88,0,W,.08,D,0xaebbb1,"enamel");
    for(const k of [-1,1]){
      put(k*W*.235,.36,D/2-.027,W*.44,.37,.035,0x66766e,"enamel");
      put(k*W*.105,.39,D/2-.008,.035,.15,.018,iron);
      for(let i=0;i<3;i++)put(k*W*.235,.23+i*.045,D/2-.002,W*.28,.019,.012,dark);
    }
    if(id==="น้ำรวม"){
      // The fire-water task has a visible pipe/manifold and actual valve
      // wheel at its existing work surface; don't expose minigame answers.
      for(const k of [-1,1]){
        put(k*W*.36,1.20,-D*.29,.076,.58,.076,iron);
        put(k*W*.36,1.10,-D*.25,.13,.09,.13,brass);
      }
      put(0,1.44,-D*.29,W*.74,.074,.074,iron);
      put(0,1.30,-.035,.13,.13,.14,iron);
      const ox=x+dx*.08,oz=z+dz*.08;
      art.part(new T.TorusGeometry(.143,.024,6,18),ox,1.30,oz,"plain",rust,angle);
      put(0,1.30,.08,.27,.025,.025,rust);put(0,1.30,.08,.025,.27,.025,rust);
      plate("วาล์วน้ำ",x-dx*D*.29,1.56,z-dz*D*.29,Math.min(.58,W*.44),angle);
    }else{
      for(let i=0;i<3;i++){
        put((i-1)*W*.22,1.04,-D*.22,.11,.24,.11,i%2?0x9eb5a8:0xbfbca4,"enamel");
        put((i-1)*W*.22,1.18,-D*.22,.08,.055,.08,iron);
      }
      put(0,.96,D*.13,W*.40,.065,.22,0x626e66,"enamel");
    }
    return;
  }
  legs(.84,iron);
  at(0,.85,0,w,.13,d,wood,"wood");
  const sideways=Boolean(p.dx),front=p.dx||p.dz||1;
  if(kind==="desk"||kind==="tape"||kind==="table"){
    // Tucked chair and narrow drawer pedestal stay wholly in the old prop
    // footprint: the renderer never introduces an unmodelled obstacle.
    // p.dx/p.dz denotes the side approached by a character.
    const cross=sideways?d:w,along=sideways?w:d;
    const under=(u,y,v,A,H,B,col,mat="plain")=>at(sideways?v:u,y,sideways?u:v,sideways?B:A,H,sideways?A:B,col,mat);
    const seatW=Math.min(.43,cross*.38),seatD=Math.min(.38,along*.48);
    const seatU=cross*.13,seatV=front*(along/2-seatD*.51-.019);
    under(-cross*.32,.43,0,cross*.29,.75,along*.8,0x735940,"wood");
    for(let j=0;j<3;j++){
      under(-cross*.32,.19+j*.2,front*along*.39,cross*.25,.035,.035,iron);
      under(-cross*.32,.22+j*.2,front*along*.42,.11,.028,.038,brass);
    }
    for(const a of [-1,1])for(const k of [-1,1])under(seatU+a*seatW*.37,.22,seatV+k*seatD*.37,.045,.44,.045,iron);
    under(seatU,.45,seatV,seatW,.065,seatD,0x615648,"wood");
    under(seatU,.67,seatV+front*seatD*.42,seatW,.37,.05,0x786b58,"wood");
    under(seatU,.84,seatV+front*seatD*.42,seatW,.05,.062,wood,"wood");
  }else{
    at(0,.61,0,w*.96,.38,d*.97,0x674e3a,"wood");
    at(0,.6,0,w+.03,.04,d+.025,brass);
  }
  deskDetails(p,b,art,plate);
  if(kind==="monitor"||kind==="radio"||id===201){
    const sideways=!!p.dx;
    at(0,1.32,0,sideways?.29:1,.76,sideways?1:.3,dark);
    at(p.dx*.16,1.35,p.dz*.16,sideways?.02:.85,.55,sideways?.88:.02,0x497a72,"neon");
    for(let j=0;j<5;j++)at(p.dx*.18,1.12+j*.11,p.dz*.18,sideways?.02:.8,.019,sideways?.8:.02,0x234541);
  }
  if(typeof id!=="number")return;
  if([308,310,311].includes(id)){
    cylinder(.97,.2,.09,dark);art.ball(x,1.08,z,.18,.13,.18,"plain",brass);cylinder(1.22,.04,.08,brass);
  }
  if(id===312||id===310){
    at(0,1.02,-.28,.55,.2,.53,iron);
    for(const k of [-1,1])cylinder(1.14,.084,.035,bone,0,-.28+k*.12);
    plate("03:33",x-.11,1.65,z+.38,.49,-pi/2);
  }
  if(id===303||id===312){
    at(0,1,.38,.35,.16,.36,dark);if(id!==303)at(0,1.15,.38,.12,.09,.47,0x191a18);
    art.wire([[x,1,z+.32],[x-.37,.91,z+.33],[x-.4,.4,z+.44],[x-.3,.16,z+.21]],.014,dark);
  }
  if(id===302){
    const cy=2.1;
    art.part(new T.CylinderGeometry(.49,.49,.086,32),x,cy,z,"plain",iron,0,pi/2);
    art.part(new T.CylinderGeometry(.45,.45,.09,32),x+.008,cy,z,"plain",bone,0,pi/2);
    for(let i=0;i<12;i++){
      const a=i*pi/6;
      at(.06,cy+.395*Math.cos(a),-.395*Math.sin(a),.02,.065,.02,dark,"plain",0,0,-a);
    }
    for(const [len,a] of [[.27,3.55*pi/6],[.37,33*pi/30]])
      at(.073,cy+len*.5*Math.cos(a),-len*.5*Math.sin(a),.026,len,.033,dark,"plain",0,0,-a);
    plate("03:33",x+.055,1.42,z,.75,pi/2);
  }
  if([202,207,211,305,312].includes(id)){
    const dir=Math.sign(x);
    at(.17*dir,1.39,0,.07,.84,.56,id===211?brass:wood);
    at(.124*dir,1.4,0,.04,.74,.49,id===202?0x94bac6:bone,id===202?"mirror":"plain");
    if(id===211)plate("ยันต์",x+.07*dir,1.4,z,.45,-pi/2);
    else if(id!==202){
      art.ball(x+.086*dir,1.51,z,.04,.16,.13,"plain",dark);
      art.ball(x+.068*dir,1.49,z,.04,.105,.09,"plain",0xc38a65);
      at(.08*dir,1.21,0,.05,.21,.29,0x3e5b60);
    }
  }
  if(id===205){
    art.ball(x,1.3,z,.15,.36,.32,"wood",wood);at(0,1.93,0,.1,.93,.13,dark);
    at(.16,1.32,0,.03,.19,.16,dark);
  }

  if(id===204||id===210||id===212)for(let i=0;i<8;i++)
    at(0,.95+i*.05,.13,.47,.048,.59,[rust,bone,iron][i%3],"plain",i*.41);
}

// Actual room switches turn the ceiling fan's neutral light cover on/off.
 // One instanced mesh per floor, active count only; no point-light/shadow cost.
function bedroomLightBatch(detail,materials,floor){
  const bedrooms=plans[floor].rooms.filter(r=>typeof r.id==="number");
  if(!bedrooms.length)return ()=>{};
  const mesh=new T.InstancedMesh(new T.CylinderGeometry(.15,.135,.055,12),materials.neon,bedrooms.length);
  const temp=new T.Object3D(),color=new T.Color(floor===3?0xffc68d:0xe5f2d3).convertLinearToSRGB();
  for(let i=0;i<bedrooms.length;i++)mesh.setColorAt(i,color);
  mesh.frustumCulled=false;mesh.count=0;detail.add(mesh);
  let mask=null,power=null;
  return game=>{
    if(mask===game.roomLights&&power===game.dorm.power)return;
    mask=game.roomLights;power=game.dorm.power;let n=0;
    for(const r of bedrooms)if(roomLightOn(game,r.id)){
      temp.position.set(r.x-Math.sign(r.x)*.38,3.035,r.z+(r.id%2?.27:-.39));temp.updateMatrix();mesh.setMatrixAt(n++,temp.matrix);
    }
    mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
  };
}
// The drawer face moves only for the survivor-visible, host-committed
// opened index. Never read private hiding occupants or loot distributions.
export const drawerOpenedForView=(game,index,hunting,shot)=>!hunting&&!shot&&!!game.dorm?.opened?.includes(index);
export function drawerParentFor(q){
  let parent=null,best=Infinity;
  for(const p of plans[q.floor].props){
    if(!p.id&&p.kind!=="crate")continue;
    const dist=Math.hypot(p.x-q.x,p.z-q.z);
    if(dist<best){best=dist;parent=p;}
  }
  return best<=.8?parent:null;
}
function drawerBatch(detail,b,materials,floor){
  const rows=plans[floor].drawers.map(q=>{
    const parent=drawerParentFor(q);
    if(!parent)return null;
    const dx=parent.dx??0,dz=parent.dz??(Math.sign(q.z-parent.z)||1);
    const face=dx?parent.w/2:parent.d/2;
    const lateral=dx?q.z-parent.z:q.x-parent.x,wide=Math.min(.27,(dx?parent.d:parent.w)*.29);
    const x=parent.x+dx*(face+.014)+(dx?0:lateral);
    const z=parent.z+dz*(face+.014)+(dx?lateral:0);
    const y=parent.kind==="panel"?.47:parent.kind==="crate"?.44:.69;
    const angle=Math.atan2(dx,dz);
    // A dark frame stays on the furniture face while the shallow drawer
    // slides toward the interaction point, within the character clearance.
    b.box(x,y,z,wide+.037,.15,.024,"plain",dark,angle);
    return {q,parent,x,y,z,dx,dz,angle,wide,open:null};
  }).filter(Boolean);
  if(!rows.length)return ()=>{};
  const faces=new T.InstancedMesh(new T.BoxGeometry(),materials.wood,rows.length);
  const handles=new T.InstancedMesh(new T.BoxGeometry(),materials.plain,rows.length);
  const temp=new T.Object3D(),color=new T.Color();
  faces.frustumCulled=false;handles.frustumCulled=false;detail.add(faces,handles);
  function place(mesh,i,r,offset,w,h,d){
    temp.position.set(r.x+r.dx*offset,r.y,r.z+r.dz*offset);
    temp.rotation.set(0,r.angle,0);temp.scale.set(w,h,d);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);
  }
  for(let i=0;i<rows.length;i++){
    const r=rows[i];
    faces.setColorAt(i,color.setHex(r.parent.kind==="panel"||["ห้องน้ำ","น้ำรวม"].includes(r.parent.id)?0x71847d:0x977855).convertLinearToSRGB());
    handles.setColorAt(i,color.setHex(brass).convertLinearToSRGB());
  }
  return (game,hunting,shot)=>{
    let changed=false;
    for(let i=0;i<rows.length;i++){
      const r=rows[i],open=drawerOpenedForView(game,r.q.index,hunting,shot);
      if(r.open===open)continue;
      r.open=open;changed=true;
      place(faces,i,r,open?.075:.018,r.wide,.12,.044);
      place(handles,i,r,open?.102:.045,.095,.028,.034);
    }
    if(changed){faces.instanceMatrix.needsUpdate=true;handles.instanceMatrix.needsUpdate=true;}
  };
}
export const exitVisualReady=(game,route)=>game?.exitOpenings!=null?!!game.exitOpenings[route]?.open:done(game,"report")&&done(game,route)&&escapeReady(game)&&!game.result;
// Distinct exit hardware. Existing gate props define the authoritative
// footprint; leaf and mechanism transforms derive only from saved progress.
function dormExitHardware(detail,build,floor){
  const rows=[];
  for(const [route,id] of [["front","ประตูหน้า"],["rear","รั้วหลัง"],["fire","หนีไฟ"]]){
    const at=sites[id];if(at.floor!==floor)continue;
    const root=new T.Group();root.position.set(at.x,0,at.z);root.rotation.y=Math.atan2(at.dx,at.dz);detail.add(root);
    const half=at.w/2,bracket=build(root);
    for(const side of [-1,1]){
      bracket.box(side*(half+.055),1.18,0,.11,2.36,.21,"plain",iron);
      for(const y of [.43,1.96])bracket.box(side*half,y,.055,.12,.11,.20,"plain",dark);
    }
    bracket.finish();
    const leaves=[];
    for(const side of [-1,1]){
      const leaf=new T.Group();leaf.position.x=side*half;root.add(leaf);
      const m=build(leaf),cx=-side*half*.5;
      if(route==="fire"){
        m.box(cx,1.18,0,half-.025,2.28,.14,"plain",iron);
        for(let i=0;i<4;i++)m.box(cx,.36+i*.49,.08,half-.06,.05,.08,"plain",dark);
      }else{
        for(const y of [.17,1.12,2.22])m.box(cx,y,0,half-.025,.10,.12,"plain",iron);
        for(let i=0;i<4;i++)m.box(-side*(.10+i*.185),1.18,0,.047,2.12,.08,"plain",iron);
        m.box(-side*(half-.055),1.16,0,.075,2.26,.13,"plain",dark);
        if(route==="front")m.box(cx,1.10,.05,half-.09,.40,.10,"plain",0x7e5744);
      }
      m.finish();leaves.push({side,leaf});
    }
    const mechanism=new T.Group();mechanism.position.set(0,1.17,.14);root.add(mechanism);
    const m=build(mechanism);
    const chain=[];
    let cover=null,wheel=null;
    if(route==="front"){
      m.box(-.15,0,0,.34,.13,.085,"plain",0x92583d);
      m.box(.14,0,0,.29,.12,.085,"plain",iron);
      m.box(0,0,.055,.25,.041,.075,"plain",brass);
    }else if(route==="rear"){
      // Alternating chain link planes; split around the severed middle.
      for(let i=0;i<7;i++){
        const ring=new T.Group();ring.position.set((i-3)*.082,0,.055);mechanism.add(ring);
        const q=build(ring);q.part(new T.TorusGeometry(.058,.015,6,10),0,0,0,"plain",rust,0,i%2?0:pi/2,i%2?pi/2:0);q.finish();chain.push(ring);
      }
      m.box(.11,-.13,.04,.14,.18,.095,"plain",0x92764c);
      m.part(new T.TorusGeometry(.057,.016,6,12,Math.PI),.11,-.037,.055,"plain",iron);
    }else{
      m.box(0,.09,-.016,.45,.38,.105,"plain",dark);
      cover=new T.Group();cover.position.set(0,.23,.065);mechanism.add(cover);
      const c=build(cover);c.box(0,-.145,0,.43,.30,.074,"plain",rust);c.finish();
      wheel=new T.Group();wheel.position.set(0,.08,.125);mechanism.add(wheel);
      const w=build(wheel);w.part(new T.TorusGeometry(.155,.024,8,20),0,0,0,"plain",brass);
      for(const a of [0,pi/3,2*pi/3])w.box(0,0,0,.034,.28,.052,"plain",iron,0,a);
      w.finish();
    }
    m.finish();rows.push({route,leaves,mechanism,chain,cover,wheel,root});
  }
  return game=>{
    for(const row of rows){
      const {progress,leaf}=exitChoreography(game,row.route),p=progress|| (game?.exitOpenings==null&&exitVisualReady(game,row.route)?1:0);
      const fraction=p===1?1:leaf;
      for(const {side,leaf:obj} of row.leaves)obj.rotation.y=-side*Math.PI*.47*fraction;
      row.mechanism.visible=p<.97;
      if(row.route==="front"){row.mechanism.rotation.z=.58*Math.max(0,Math.min(1,(p-.25)/.50));row.mechanism.position.y=1.17-.17*Math.max(0,(p-.5)*2);}
      if(row.route==="rear")for(const [i,link] of row.chain.entries()){
        const tear=Math.max(0,Math.min(1,(p-.5)/.25));link.position.y=-tear*(.07+.1*Math.abs(i-3));link.position.x=(i-3)*(.082+.018*tear);link.visible=!(i===3&&p>=.75);
      }
      if(row.cover)row.cover.rotation.x=-1.55*Math.min(1,p*4);
      if(row.wheel)row.wheel.rotation.z=-2.6*Math.PI*Math.max(0,Math.min(1,(p-.25)/.5));
    }
  };
}
function exitIndicators(detail,build,floor){
  const rows=[];
  for(const [route,site] of [["front","ประตูหน้า"],["rear","รั้วหลัง"],["fire","หนีไฟ"]]){
    const at=sites[site];if(at.floor!==floor)continue;
    const root=new T.Group(),angle=Math.atan2(at.dx,at.dz);
    const depth=.09; // rendered gate leaf is 18cm deep, not the site clearance
    root.position.set(at.x+at.dx*(depth+.025),2.05,at.z+at.dz*(depth+.025));root.rotation.y=angle;
    const lamp=(tint)=>{const g=new T.Group(),a=build(g);a.box(0,0,0,.16,.085,.055,"plain",tint);a.finish();root.add(g);return g;};
    const locked=lamp(0xb59761),ready=lamp(0x76b9a3);detail.add(root);rows.push({route,locked,ready});
  }
  return game=>{for(const r of rows){r.ready.visible=exitVisualReady(game,r.route);r.locked.visible=!r.ready.visible;}};
}
// Work-site motion observes only the public task id already synchronized to
// survivors. No answer, board contents, progress or new game state is read.
export function localDormIncident(game,self,hunting,shot,reduced=false){
  const event=game.dorm?.incident,now=game.team?.time,at=event&&sites[event.site];
  if(hunting||shot||reduced||!self||self.hidden||self.downed||self.camera!=null||
    !event||!at||!Number.isFinite(now)||now<event.time||now-event.time>=2.6||
    self.floor!==at.floor||Math.hypot(self.x-at.stand.x,self.z-at.stand.z)>7||
    !dormSight(game,self,at.stand))return null;
  return {...event,age:now-event.time};
}
const workSites=[
  ["tools","ห้องช่าง","fuse"],["spare","ซักรีด","fuse"],["extra","รปภ.","fuse"],
  ["breaker","ไฟฟ้า","panel"],["frontKey","แผงฉุกเฉินนอกหอ","panel"],
  ["roofRelay","ห้องเครื่อง","panel"],["tape",312,"tape"],
  ["report","ล็อบบี้","radio"],["footage","CCTV","cctv"]
];
export function equipmentWorkVisible(game,self,hunting,shot,id,at){
  if(hunting||shot||!self||self.hidden||self.downed||self.camera!=null||
    game.result||self.floor!==at.floor||Math.hypot(self.x-at.stand.x,self.z-at.stand.z)>6||
    !dormSight(game,self,at.stand))return false;
  for(const slot in game.players){
    const p=game.players[slot];
    if(p.work?.id===id&&!p.eliminated&&!p.downed&&!p.hidden&&p.floor===at.floor&&
      Math.hypot(p.x-at.stand.x,p.z-at.stand.z)<2.5)return true;
  }
  return false;
}
function equipmentMotion(detail,build,at,kind,id){
  const root=new T.Group(),movements=[];
  root.visible=false;detail.add(root);
  // Each group owns a single batched mesh. Inactive cues are not drawn.
  function shape(x,y,z,paint,animate){
    const g=new T.Group(),a=build(g);
    g.position.set(x,y,z);paint(a);a.finish();root.add(g);
    movements.push({g,animate});
  }
  if(kind==="panel"||kind==="radio"){
    const angle=Math.atan2(at.dx,at.dz),side=!!at.dx;
    const front=kind==="panel"?(side?at.w:at.d)/2+.095:.196;
    const face=new T.Group();
    face.position.set(at.x+at.dx*front,0,at.z+at.dz*front);
    face.rotation.y=angle;root.add(face);
    // Panel's small pivoted lever/meter needle or radio tuning sweep.
    const g=new T.Group(),a=build(g);
    g.position.set(0,kind==="panel"?.79:1.36,0);
    a.box(0,0,0,.061,.061,.035,"plain",iron);
    if(kind==="panel")a.box(0,.10,.008,.047,.22,.038,"neon",brass);
    else a.box(0,0,.008,.025,.22,.025,"neon",mint);
    a.finish();face.add(g);
    movements.push({g,animate:(g,t)=>{
      if(kind==="panel")g.rotation.z=.52*Math.sin(t*5.8);
      else g.position.x=.25*Math.sin(t*5.2);
    }});
  }else if(kind==="fuse"){
    // Fuse cartridge moves in the existing supply station work area, not
    // into the aisle. No color/order from the secret puzzle is displayed.
    const g=new T.Group(),a=build(g);
    a.box(0,0,0,.19,.045,.09,"plain",0xb7ad93);
    for(const k of [-1,1])a.box(k*.08,0,0,.043,.053,.10,"plain",iron);
    a.finish();
    g.position.set(at.x+at.dx*.23,1.11,at.z+at.dz*.23);root.add(g);
    const originX=g.position.x,originZ=g.position.z;
    movements.push({g,animate:(g,t)=>{
      g.position.x=originX+.11*Math.sin(t*4.2)*(at.dz||0);
      g.position.z=originZ+.11*Math.sin(t*4.2)*(at.dx||0);
      g.rotation.y=Math.atan2(at.dx,at.dz)+.32*Math.sin(t*4.2);
    }});
  }else if(kind==="tape"){
    for(const k of [-1,1])shape(at.x,1.183,at.z-.28+k*.12,a=>{
      // Two exposed reel cores: visible rotation on top of the cassette.
      a.box(0,0,0,.126,.018,.025,"plain",brass);
      a.box(0,0,0,.026,.018,.126,"plain",iron);
    },(g,t)=>{g.rotation.y=t*(k>0?3.9:5.1);});
  }else if(kind==="cctv"){
    for(const k of [-1,1])for(const y of [1.25,1.84])shape(at.x+.92*k,y,at.z-.201,a=>{
      a.box(0,0,0,.48,.019,.011,"neon",0x9fc7ad);
    },(g,t)=>{g.position.y=y+((t*.42+(k>0?.17:0))%1-.5)*.29;});
  }
  return {id,at,root,movements};
}
export function buildDormScene(scene,build,materials,sign,glow,uniforms){
  materials=dormMaterials(materials,uniforms);
  const root=new T.Group(),parts=[],leaves=[],lamps=[],gates=[],points=[],updates=[],workMotions=[],drawerUpdates=[],exitUpdates=[],bedroomLights=[],print=signAtlas(uniforms);
  scene.add(root);
  for(const floor of levels){
    const level=new T.Group(),detail=new T.Group();
    level.position.y=(floor-3)*storey;
    root.add(level);level.add(detail);
    const shell=boxBatch(level,materials),b=boxBatch(detail,materials),art=build(detail);
    const plate=(text,x,y,z,w,angle,green=false)=>print(art,text,x,y,z,w,angle,green);
    interactiveDetails(floor,b,art,detail,build,updates);
    parts.push({floor,detail});
    deck(shell.box,floor);wallSet(floor,shell);
    if(floor===3){
      // Broken 304/305 shared wall: frame the authored 1.3m opening with
      // exposed masonry entirely outside its standing/walking clearance.
      const bx=-13.95,bz=4;
      shell.box(bx,2.90,bz,1.30,1.26,.16,"soot",0x9b8277);
      for(const side of [-1,1])for(let i=0;i<7;i++){
        const x=bx+side*(.65+.045+(i%3)*.023);
        shell.box(x,.18+i*.33,bz,.085,.18,.19,"plain",i%2?0x6b4d40:0x847565);
      }
      for(let i=0;i<9;i++)shell.box(bx-.58+i*.145,2.34+.024*Math.sin(i*2.3),bz,.12,.13,.19,"plain",i%2?0x6b4d40:0x847565);
      plate("ช่องผนังพัง",bx,2.71,bz-.10,.95,pi);
    }
    for(const p of plans[floor].props)if(p.kind!=="gate")furnishings(p,b,art,plate,materials);
    exitUpdates.push(dormExitHardware(detail,build,floor));
    bedroomLights.push(bedroomLightBatch(detail,materials,floor));
    drawerUpdates.push(drawerBatch(detail,b,materials,floor));
    exitUpdates.push(exitIndicators(detail,build,floor));
    for(const [id,site,kind] of workSites){
      const at=sites[site];
      if(at.floor===floor)workMotions.push(equipmentMotion(detail,build,at,kind,id));
    }
    for(const r of plans[floor].rooms){
      roomDetails(r,b,art,plate,materials);
      if(r.bathroom){
        const {x:bx,z:bz,w:bw,d:bd,opening}=r.bathroom;
        const op=opening??{x:bx+Math.sign(bx)*.44,z:bz+bd/2,w:1.32};
        // Finish the physical opening without narrowing the traversable gap.
        b.box(bx,.008,bz,bw-.045,.014,bd-.045,"ceramic",0xa3b5ad);
        b.box(op.x,2.91,op.z,op.w+.035,1.24,.16,"wall",0xc2c3af);
        for(const side of [-1,1]){
          b.box(op.x+side*(op.w/2+.037),1.14,op.z,.065,2.28,.18,"enamel",0x707a72);
        }
        b.box(op.x,2.27,op.z,op.w+.14,.065,.18,"enamel",0x707a72);
        b.box(op.x,.009,op.z,op.w,.014,.16,"ceramic",0x879b93);
      }
      let {x,z,name,id}=r,angle=0;
      if(typeof id==="number"){
        const dor=plans[floor].doors.find(door=>door.number===id);
        if(!dor)continue;
        const side=Math.sign(dor.x);
        angle=-side*pi/2;x=dor.x;z=dor.z;
        b.box(x,2.96,z,.18,1.13,dor.d+.02,"wall",floor===3?0x796464:0xcecebb);
        plate(String(id),x-side*.12,2.62,z,Math.min(1.05,dor.d*.84),angle,id===312);
        // Switch location matches the interior approach used by roomLightAction.
        b.box(x+side*.11,1.30,z+.96,.055,.15,.12,"enamel",bone);
        b.box(x+side*.145,1.30,z+.96,.025,.067,.045,"plain",iron);
      }else if(r.portal){
        // A real authored doorway connects the service room to its
        // corridor. A lintel spans overhead; jambs sit OUTSIDE the clear
        // physical width so the frame never narrows navigation clearance.
        const q=r.portal,alongX=q.axis==="x",side=Math.sign(alongX?q.z:q.x);
        const put=(u,y,v,w,h,d,mat,tint)=>alongX?b.box(q.x+u,y,q.z+v,w,h,d,mat,tint):
          b.box(q.x+v,y,q.z+u,d,h,w,mat,tint);
        put(0,2.91,0,q.width+.035,1.24,.16,"wall",floor===3?0x796464:0xcecebb);
        for(const k of [-1,1])put(k*(q.width/2+.037),1.14,0,.065,2.28,.18,"enamel",0x707a72);
        put(0,2.27,0,q.width+.14,.065,.18,"enamel",0x707a72);
        plate(name,alongX?q.x:q.x-side*.106,2.65,alongX?q.z-side*.106:q.z,
          Math.min(q.width*.9,1.9),alongX?(side>0?pi:0):-side*pi/2);
        // Rooftop service housings already had a ceiling cap.
        if(floor===4)b.box(x,3.54,12,9.3,.18,8.2,"plaster");
      }else if(Math.abs(z)===13.5&&name!=="ล็อบบี้"){
        angle=z>0?pi:0;z=Math.sign(z)*10.87;
        b.box(x,2.98,z,.01+2,1.1,.21,"wall");
        plate(name,x,2.65,z*.987,2,angle);
      }else if(Math.abs(z)<9&&floor===1){
        angle=-Math.sign(x)*pi/2;x=Math.sign(x)*9.9;
        b.box(x,2.96,z,.21,1.14,1.92,"wall");
        plate(name,x*.985,2.64,z,1.76,angle);
      }else if(floor===4){
        b.box(x,2.96,8,2,1.14,.21,"wall");
        b.box(x,3.54,12,9.3,.18,8.2,"plaster");
        plate(name,x,2.69,7.86,1.92,pi);
      }
    }
    for(const d of plans[floor].doors){
      const door=new T.Group(),model=build(door);
      const leafDepth=d.d-.05;
      model.box(0,1.14,0,.11,2.28,leafDepth,"wood",d.number===312?rust:floor===3?0x65483c:0x886849);
      model.box(0,2.19,0,.125,.045,leafDepth*.91,"plain",wood);
      model.box(0,.12,0,.125,.09,leafDepth*.93,"plain",iron);
      for(const k of [-1,1]){
        model.box(0,1.24,k*leafDepth*.42,.13,2.03,.05,"plain",wood);
        model.box(k*.065,1.08,leafDepth*.36,.035,.16,.09,"plain",iron);
        model.ball(k*.115,1.08,leafDepth*.36,.058,.054,.068,"plain",brass);
        model.box(k*.095,1.08,leafDepth*.28,.044,.05,.18,"plain",brass);
      }
      model.finish();detail.add(door);leaves.push({door,d});
    }
    for(const s of flights){
      if(s.id!=="C"){
        for(const side of [-1,1]){
          const z=side<0?-13:-6;
          if((side>0&&floor===4)||(side<0&&floor===1))continue;
          plate(s.id+(side>0?" ↑ ":" ↓ ")+(floor+side),s.x,3.03,z,1.8,side>0?0:pi,true);
        }
      }else for(const z of [s.z,s.z-run]){
        const mesh=new T.Group(),gate=build(mesh);
        gate.box(s.x,1.09,z,s.w,2.18,.13,"plain",iron);
        gate.box(s.x,1.4,z,1.3,.45,.16,sign("C • LOCK","#411711","#ffaa74"));
        gate.finish();detail.add(mesh);gates.push(mesh);
      }
    }
    if(floor===1){
      grounds(shell,art,plate);
      plate("รั้วหน้า ↓",0,2.7,15.8,2,pi,true);
      plate("ตู้ไฟ ←    ↑ รั้วหลัง",0,2.65,-10.96,3.55,0,true);
      plate("ส่งหลักฐาน",4.02,1.98,13.5,1.4,-pi/2);
      plate("← ห้องช่าง     ซักรีด ↑",-8,2.75,-7.55,2.7,0,true);
      b.box(0,3.35,10.61,10.1,.14,.19,"plain",wood);
      for(let i=0;i<12;i++)b.box(-5+i*.85,3.12,10.61,.14,.33,.15,"plain",0x817455);
    }
    for(const x of [-8,8]){
      if(floor<4)for(const z of [-9.85,-5,0,5,9.85]){
        const light=new T.Group(),bulb=build(light);
        b.box(x,3.38,z,1.74,.15,.4,"plain",iron);
        bulb.box(x,3.29,z,1.54,.06,.21,"neon",floor===3?0xe58859:0xb8f1d7);
        bulb.finish();detail.add(light);
        lamps.push({light,x,z,floor});
      }
      if(floor<4)plate("บันได "+(x<0?"A ←":"B →"),x,2.87,-10.82,2.42,0,true);
      if(floor===4){
        // Each roof label mounts flush against its service housing's
        // north wall, outside the doorway at x±14. No unsupported sign.
        const sx=Math.sign(x)*11.5;
        b.box(sx,2.84,7.904,2.05,.68,.066,"plain",iron);
        plate((x<0?"A":"B")+" • ดาดฟ้า",sx,2.84,7.868,1.98,pi,true);
      }else plate((x<0?"A":"B")+" • "+floor,x,2.84,10.82,1.98,pi,true);
    }
    if(floor===2)plate("★",22.89,1.74,12.03,.75,-pi/2,true);
    for(const q of cameras.filter(c=>c.floor===floor))addDormCamera(b,q);
    for(const at of dormQuestMarkerStations().filter(q=>q.floor===floor)){
      const obj=new T.Group(),marker=build(obj);
      const q=at.kind==="lock"||at.id==="312-lock"?at.stand??at:at;
      obj.position.set(q.x+.38*(q.dx||0),1.88,q.z+.38*(q.dz||0));
      marker.box(0,0,0,.16,.16,.16,"neon",0xffcd6f,0,pi/4);
      marker.finish();glow(obj,0,0,0,.75,.75,0xffb446,.6);
      detail.add(obj);points.push({obj,at});
    }
    shell.finish();b.finish();art.finish();
  }
  function update(game,self,t,hunting,shot,reduced=false){
    for(const update of bedroomLights)update(game);
    for(const update of drawerUpdates)update(game,hunting,shot);
    for(const update of exitUpdates)update(game);
    for(const cue of workMotions){
      cue.root.visible=equipmentWorkVisible(game,self,hunting,shot,cue.id,cue.at);
      if(cue.root.visible)for(const m of cue.movements)m.animate(m.g,t);
    }
    const active=new Set();
    const event=localDormIncident(game,self,hunting,shot,reduced);
    for(const update of updates)update(game.dorm,t,event);
    if(!hunting&&!shot&&self?.camera==null){
      for(const id of names)if(available(game,id))active.add(target(game,id));
      pages.forEach(([site],i)=>{if(!game.notes[i])active.add(sites[site]);});
    }
    for(const {obj,at} of points){
      obj.visible=active.has(at);
      if(obj.visible){obj.position.y=(at.kind==="panel"?2.58:1.89)+Math.sin(t*2.8)*.08;obj.rotation.y=t;}
    }
    for(const {door,d} of leaves){
      const closed=sealed(game,d)||doorClosed(game,d.number),p=closed?d:slab(d);
      door.position.set(p.x,0,p.z);door.rotation.y=closed?0:d.side*pi/2;
    }
    for(const mesh of gates)mesh.visible=!done(game,"fireKey");
    for(const lamp of lamps)lamp.light.visible=poweredAt(game,lamp)&&!(lamp.floor===3&&done(game,"unlock"));
    for(const p of parts)p.detail.visible=!!shot||p.floor===self?.floor||
      Math.abs(p.floor-self?.floor)===1&&(!!stairAt(self)||Math.abs(self.x)<9||Math.abs(self.x)>18);
  }
  return {root,update};
}
