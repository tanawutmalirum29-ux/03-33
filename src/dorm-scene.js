import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { deskDetails, equipment, interactiveDetails, signAtlas, facade, grounds, sanitary, dormMaterials, roomPalette, roomDetails } from "./dorm-details.js";
import * as T from "three";
import { plans, levels, storey, flights, run, sites, cameras, poweredAt, stairAt } from "./dorm-plan.js";
import { slab, sealed, dormSight } from "./dorm-path.js";
import { available, done, names, target, pages } from "./dorm-quests.js";
import { doorClosed } from "./room-door.js";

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
      box(x,.5,z,width,1,d,"wall");
      box(x,3.03,z,width,1,d,"wall");
      box(x,1.76,z,.045,1.53,d,"window");
      for(const y of [1,1.78,2.52])box(x,y,z,.22,.08,d,"plain",iron);
      for(const dz of [-.8,0,.8])box(x,1.76,z+dz,.2,1.55,.055,"plain",iron);
      if(kind==="boards")for(let i=0;i<5;i++)box(x-.14,1.08+i*.3,z,.1,.27,1.87,"wood",wood,0,0,i%2?.14:-.12);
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
function furnishings(p,b,art,plate){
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
      part(L*.29,.71+lift,0,L*.25,.175,W*.72,char?0x514a43:0xf0e6cc,"fabric",-.04);
      for(const k of [-1,1])part(L*.29,.77+lift,k*W*.29,L*.22,.018,.021,char?dark:0xb4ad9e,"plain");
      part(-L*.20,.68+lift,0,L*.55,.10,W-.06,char?0x423b34:covered?bone:color,char?"soot":"fabric");
      for(let i=0;i<5;i++)part(-L*.41+i*L*.096,.736+lift,0,.042,.022,W*.93,char?0x67513a:accent,"fabric",i*.021);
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
  if(["closet","shelf","files","crate","bin","washer","sink","booth"].includes(kind)){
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
    if(kind==="washer")for(const k of [-1,1]){
      const rr=Math.min(.38,d*.33);
      art.part(new T.CylinderGeometry(rr+.06,rr+.06,.045,18),x+k*w*.50,.57,z,"plain",iron,0,pi/2);
      art.part(new T.CylinderGeometry(rr,rr,.052,18),x+k*w*.51,.57,z,"plain",dark,0,pi/2);
      art.part(new T.CylinderGeometry(rr*.72,rr*.72,.057,18),x+k*w*.52,.57,z,"window",0x879e9b,0,pi/2);
      at(k*w*.52,.96,-d*.24,.055,.09,.24,0x384a49);
      at(k*w*.52,.95,d*.18,.055,.08,.10,brass);
    }
    if(kind==="sink"){
      at(0,1.07,0,w+.025,.08,d+.025,0xc4cac1,"enamel");
      art.ball(x,1.11,z,w*.32,.034,d*.31,"plain",0x435552);
      at(0,1.25,-d*.39,.065,.27,.065,iron);
      at(0,1.36,-d*.25,.065,.05,d*.3,iron);
      at(0,1.62,-d*.46,w*.74,.74,.044,0x849b97,"window");
    }
    if(kind==="booth"){
      at(0,2.18,0,w,.18,d,0x67736e,"enamel");
      for(const k of [-1,1]){
        at(k*(w/2-.04),1.58,0,.085,.09,d,iron);
        at(0,1.58,k*(d/2-.05),w,.08,.085,iron);
      }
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
        at(k*.25,1.32,-.48,.19,.12,.043,0x72827d,"window");
      }
      return;
    }
    at(0,.64,0,w,.63,d,x%3?iron:0x6f3c35);
    at(0,1.14,0,w*.87,.57,d*.55,0x243238);
    at(0,1.44,0,w*.88,.07,d*.51,iron);
    for(const k of [-1,1]){
      at(k*w*.445,1.14,0,.041,.40,d*.42,0x53696b,"window");
      at(k*w*.45,1.14,0,.048,.39,.07,dark);
      at(k*w*.5,.87,0,.044,.04,d*.76,iron);
      for(const j of [-1,1]){
        at(k*w*.50,.84,j*d*.17,.048,.035,.15,0xb9b8ad);
        at(k*w*.50,.57,j*d*.27,.033,.043,d*.28,rust,"soot");
      }
      at(0,1.17,k*d*.277,w*.77,.44,.036,0x526669,"window");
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
    at(0,1,.38,.35,.16,.36,dark);at(0,1.15,.38,.12,.09,.47,0x191a18);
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
    at(.124*dir,1.4,0,.04,.74,.49,id===202?0x94bac6:bone);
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

// Work-site motion observes only the public task id already synchronized to
// survivors. No answer, board contents, progress or new game state is read.
const workSites=[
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
  const root=new T.Group(),parts=[],leaves=[],lamps=[],gates=[],points=[],updates=[],workMotions=[],print=signAtlas(uniforms);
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
    for(const p of plans[floor].props)furnishings(p,b,art,plate);
    for(const [id,site,kind] of workSites){
      const at=sites[site];
      if(at.floor===floor)workMotions.push(equipmentMotion(detail,build,at,kind,id));
    }
    for(const r of plans[floor].rooms){
      roomDetails(r,b,art,plate);
      let {x,z,name,id}=r,angle=0;
      if(typeof id==="number"){
        const dor=plans[floor].doors.find(door=>door.number===id);
        if(!dor)continue;
        const side=Math.sign(dor.x);
        angle=-side*pi/2;x=dor.x;z=dor.z;
        b.box(x,2.96,z,.18,1.13,dor.d+.02,"wall",floor===3?0x796464:0xcecebb);
        plate(String(id),x-side*.12,2.62,z,Math.min(1.05,dor.d*.84),angle,id===312);
        b.box(x-side*.01,1.42,z+dor.d*.5+.17,.13,.24,.14,"enamel",bone);
        b.box(x-side*.085,1.43,z+dor.d*.5+.17,.022,.055,.056,"plain",iron);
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
      plate((x<0?"A":"B")+" • "+(floor===4?"ดาดฟ้า":floor),x,2.84,10.82,1.98,pi,true);
    }
    if(floor===2)plate("★",22.89,1.74,12.03,.75,-pi/2,true);
    for(const q of cameras.filter(c=>c.floor===floor)){
      b.box(q.x,q.y+.19,q.z,.21,.32,.21,"plain",iron);
      b.box(q.x,q.y,q.z,.28,.23,.54,"plain",bone,q.yaw);
      b.box(q.x-.27*Math.sin(q.yaw),q.y,q.z-.27*Math.cos(q.yaw),.22,.16,.12,"plain",dark,q.yaw);
    }
    for(const at of Object.values(sites).filter(q=>q.floor===floor)){
      const obj=new T.Group(),marker=build(obj);
      obj.position.set(at.x+.38*at.dx,1.88,at.z+.38*at.dz);
      marker.box(0,0,0,.16,.16,.16,"neon",0xffcd6f,0,pi/4);
      marker.finish();glow(obj,0,0,0,.75,.75,0xffb446,.6);
      detail.add(obj);points.push({obj,at});
    }
    shell.finish();b.finish();art.finish();
  }
  function update(game,self,t,hunting,shot){
    for(const cue of workMotions){
      cue.root.visible=equipmentWorkVisible(game,self,hunting,shot,cue.id,cue.at);
      if(cue.root.visible)for(const m of cue.movements)m.animate(m.g,t);
    }
    const active=new Set();
    const event=game.dorm.incident;
    const scare=event&&game.team?.time-event.time<2.6?event.site:null;
    for(const update of updates)update(game.dorm,t,scare);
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
