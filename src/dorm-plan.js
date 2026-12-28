import {bedShifts} from "./chase-plan.js";
// Metres, north = -Z. Keep the classic plan available for short rounds and practice.
// All V2 geometry, including the exterior, is shared by physics, renderer and map.
export const levels = [1,2,3,4];
export const storey = 3.8;
export const levelName = n => n===4 ? "ดาดฟ้า" : "ชั้น "+n;
export const zoneNames = ["ส่วนกลาง","2A","2B","3A","3B","ดาดฟ้า"];
export const zoneAt = p => p.floor===1 ? 0 : p.floor===4 ? 5 : 1+2*(p.floor-2)+Number(p.x>=0);
export const poweredAt = (game,p) => !!(game.dorm.power & (1<<zoneAt(p)));
export const plans = Object.fromEntries(levels.map(f=>[f,{walls:[],props:[],rooms:[],doors:[],hides:[],drawers:[]}]));
export const flights = [
  {id:"A",x:-20,z:-6,w:2.4}, {id:"B",x:20,z:-6,w:2}, {id:"C",x:25,z:12,w:1.6}
];
export const run = 7;
// Only the six usable ends of C have a lock. The bottom and roof dead
// ends have permanent guard rails, just like the other two shafts.
export const fireGates = Object.fromEntries(levels.map(f=>{
  const s=flights.find(q=>q.id==="C");
  const ends=[];
  for(const up of [true,false]){
    if(up?f===4:f===1)continue;
    ends.push({x:s.x,z:up?s.z:s.z-run,w:s.w,d:.13,up,floor:f,kind:"fire-gate"});
  }
  return [f,ends];
}));
export const stairAt = p => p && flights.find(s => Math.abs(p.x-s.x)<s.w/2 && p.z<s.z && p.z>s.z-run);
export const stairFoot = (s,floor,up) => ({x:s.x, z:s.z+(up?.5:-run-.5),floor,v2:true});
export function dormHeight(p){
  const s=stairAt(p);
  const t=s?(s.z-p.z)/run:0;
  return ((p.floor||3)-3+t-Number(t>=.5))*storey;
}
// Change the logical floor only at the midpoint. The two half flights meet
// at exactly the same world Y, in either direction.
export function crossStair(p,oldZ){
  const s=stairAt(p);
  if(!s)return;
  const mid=s.z-run/2;
  p.floor+=Number(p.z<=mid)-Number(oldZ<=mid);
}
export const bedroomNames = [
  ["นักศึกษาไอที","โต๊ะเครื่องแป้ง","ย้ายออก","ห้องเสื้อผ้า","นักดนตรี","ห้องว่าง",
   "ชมรมถ่ายภาพ","น้ำรั่ว","เตียงสองชั้น","หนังสือ","ยันต์","ผู้ดูแลหอ"],
  ["ห้องไหม้","นาฬิกาหยุด","สายเรียกเข้า","ผนังแตก","คนหาย","ประตูลั่น",
   "ผ้าคลุม","กระดิ่ง","ต้นเพลิง","เครื่องบันทึก","เวรสุดท้าย","เมย์"]
];
export const rooms = new Map();
export const doors = [];
export const bedroomHead=2.32;
export const portalHead=2.27;
// Local hinge offsets in metres. A small reveal lets the far corner
// rotate past the jamb. The frame's fixed stop covers it when shut.
export function bedroomDoorFit(d){
  return {pin:d.w/2+.004,arm:d.d/2-.01,span:d.d-.016};
}
export const sites = {};
export const hides = [], drawers = [];
const wall = (f,x,z,w,d,kind="wall") => plans[f].walls.push({x,z,w,d,kind,floor:f});
const line = (f,axis,fixed,lo,hi,gaps=[],kind) => {
  for(const [a,b] of [...gaps,[hi,hi]]){
    if(a>lo)axis==="x"?wall(f,(a+lo)/2,fixed,a-lo,.16,kind):wall(f,fixed,(a+lo)/2,.16,a-lo,kind);
    lo=b;
  }
};
const prop = (f,kind,x,z,w,d,extra={}) => {
  const b={kind,x,z,w,d,floor:f,v2:true,...extra};
  plans[f].props.push(b);
  return b;
};
function room(f,id,name,x,z,w,d) {
  const r={floor:f,id,name,x,z,w,d,v2:true};
  rooms.set(id,r);plans[f].rooms.push(r);
  return r;
}
function station(f,id,x,z,dx=0,dz=1,kind="desk"){
  const at={kind,id,x,z,floor:f,v2:true,dx,dz,w:dx?.75:1.65,d:kind==="gate"?.18:dx?1.25:.76};
  if(kind!=="lock")plans[f].props.push(at);
  at.stand={floor:f,x:x+dx*1.23,z:z+dz*1.23,v2:true};
  sites[id]=at;
  return at;
}
function hiding(f,kind,x,z,w,d,id,dz=1){
  const b=prop(f,kind,x,z,w,d,{number:id,dz});
  hides.push(b);plans[f].hides.push(b);
}
function drawer(at,dx,dz){
  const b={x:at.x+dx,z:at.z+dz,floor:at.floor,v2:true,index:drawers.length};
  drawers.push(b);plans[b.floor].drawers.push(b);
}
for(const f of levels){
  const roof=f===4;
  const edge=roof?"rail":"outer";
  line(f,"x",-16,-23,23,f===1?[[-1.4,1.4]]:[],edge);
  line(f,"x",16,-23,23,f===1?[[-2,2]]:[],edge);
  line(f,"z",-23,-16,16,[],edge);
  line(f,"z",23,-16,16,[[12.5,15]],edge);
  for(const side of [-1,1]){
    if(f>1){
      wall(f,side*6,0,.14,16,"rail");
      wall(f,0,side*8,12,.14,"rail");
    }
    for(const s of flights)wall(f,s.x+side*s.w/2,s.z-run/2,.12,run+.184,"banister");
  }
  // Close the unused ends of the stair shafts at ground and roof level.
  if(f===1||roof)for(const s of flights)wall(f,s.x,roof?s.z:s.z-run,s.w,.12,"banister");
  // External fire escape with a return walkway on every landing.
  if(f>1){
    wall(f,27.8,9.5,.14,12,"rail");
    if(roof){
      // The roof exit occupies the gap in this guard rail. Closed gate
      // collision lives at its authored site just inside the boundary.
      wall(f,(23+25.975)/2,3.5,25.975-23,.14,"rail");
      wall(f,(27.625+27.8)/2,3.5,27.8-27.625,.14,"rail");
    }else wall(f,25.4,3.5,4.8,.14,"rail");
    wall(f,25.4,15.5,4.8,.14,"rail");
  }
  if(!roof){
    const north=f===1?["ไฟฟ้า","ซักรีด"]:f===2?["อ่านหนังสือ","นั่งเล่น"]:["พิธีกรรม","เก็บหลักฐาน"];
    const south=f===1?["CCTV","พยาบาล"]:f===2?["น้ำรวม","แม่บ้าน"]:["พื้นที่ไฟไหม้","ทางขึ้นดาดฟ้า"];
    for(const [i,s] of [-1,1].entries()){
      for(const [names,sign] of [[north,-1],[south,1]]){
        const name=names[i],x=s*11,z=sign*(f===1?13.5:14.8);
        const inner=sign<0?6:7, depth=f===1?5:2.4;
        // On the bedroom floors the service rooms terminate the corridor
        // without intruding into any of the six 4 m-wide private rooms.
        const r=room(f,name,name,s*(16+inner)/2,z,16-inner,depth);
        r.portal={x,z:sign*(f===1?11:13.6),width:f===1?2:1.9,axis:"x",floor:f};
        if(f===1){
          for(const a of [inner,16])wall(f,s*a,z,.16,depth);
          line(f,"x",sign*11,...(s<0?[-16,-inner]:[inner,16]),[[x-1,x+1]]);
        }else{
          // The upper-floor return walkway is a separate 1.6m corridor
          // (|z|=12..13.6), not a hole through a service room. A single
          // entrance leads from the corridor to the named private room.
          for(const a of [inner,16])wall(f,s*a,z,.16,depth);
          line(f,"x",sign*12,...(s<0?[-16,-inner]:[inner,16]));
          line(f,"x",sign*13.6,...(s<0?[-16,-inner]:[inner,16]),[[x-.95,x+.95]]);
        }
        const at=station(f,name,x,sign*15.1,0,-sign,name==="ไฟฟ้า"?"panel":name==="CCTV"?"monitor":"desk");
        drawer(at,0,-sign*.45);
        const furnishing=({"พยาบาล":"cot","นั่งเล่น":"sofa","ซักรีด":"washer","พื้นที่ไฟไหม้":"ruins","พิธีกรรม":"shrine"})[name]||"shelf";
        if(name==="น้ำรวม")prop(f,"bathroom-sink",x+s*3,15.54,.94,.65,{dx:0,dz:-1});
        else prop(f,furnishing,x+s*3,f===1?z:sign*15.22,1.2,f===1?2.8:1.1);
      }
    }
    if(f===1){
      const store=room(f,"เก็บของ","เก็บของ",-3.75,-13.5,4.5,5);
      store.portal={x:-3.85,z:-11,width:1.7,axis:"x",floor:f};
      wall(f,-1.5,-13.5,.16,5);
      line(f,"x",-11,-6,-1.5,[[-4.7,-3]]);
      hiding(1,"closet",-5.2,-15,1,1.4,101);
      prop(1,"crate",-2.5,-13,1.3,1.3);
      room(f,"ล็อบบี้","ล็อบบี้",0,13.5,14,5);
      station(1,"ล็อบบี้",4.5,13.5,-1,0,"monitor");
      prop(1,"sofa",-4.7,13.8,1.2,3.3);
    }
  }
}
for(const [i,s] of [-1,1].entries()){
  const names=i?["ห้องน้ำ","ครัว","โรงอาหาร"]:["ห้องช่าง","รปภ.","สำนักงาน"];
  wall(1,s*17,0,.16,18);
  // Separate service rooms. Each has its own corridor entrance; there is no
  // unmarked direct opening between the bathroom/kitchen/dining or offices.
  for(const z of [-9,-3,3,9])line(1,"x",z,...(s<0?[-17,-10]:[10,17]));
  names.forEach((name,j)=>{
    const z=-6+j*6;
    const r=room(1,name,name,13.5*s,z,7,6);
    r.portal={x:10*s,z,width:1.88,axis:"z",floor:1};
    line(1,"z",10*s,z-3,z+3,[[z-.94,z+.94]]);
    const at=station(1,name,16.25*s,z,-s,0,name==="รปภ."?"radio":"desk");
    drawer(at,-s*.42,0);
    if(name==="ห้องน้ำ"){
      // Public bathroom: separate WC cubicles and wash basin, with
      // front aisle and original search station/closet still reachable.
      for(const x of [11.2,12.23])prop(1,"bathroom-sink",x,-3.445,.92,.64,{dx:0,dz:-1});
      for(const x of [12.05,14.15,16.25])wall(1,x,-8,.14,1.90,"stall");
      for(const [x,hinge] of [[13.1,-1],[15.2,1]]){
        prop(1,"toilet",x,-8.49,.69,.74,{dx:0,dz:1});
        // Open leaves park inside the stalls. The 1.12 m clear opening
        // and the leaf itself belong to both navigation and rendering.
        for(const side of [-1,1])wall(1,x+side*.78,-7.105,.4,.11,"stall");
        wall(1,x+hinge*.58,-7.62,.075,1.02,"stall-door");
      }
      hiding(1,"closet",15.8,-3.58,1.65,.8,102+3*i+j,-1);
    }else{
      const kind={"ห้องช่าง":"shelf","สำนักงาน":"files","ครัว":"stove"}[name]??"table";
      prop(1,kind,12.3*s,z+1.7,2,1,name==="โรงอาหาร"?{dining:true}:{});
      hiding(1,"closet",15.8*s,z-2,1.65,.8,102+3*i+j);
    }
  });
}
// Authored private room dimensions in metres: clear footprint is 5.5 m
// radial × 4 m longitudinal. Every bedroom remains on its original wing.
export const bedroomDepth=5.5, bedroomWidth=4;
for(const f of [2,3])for(const s of [-1,1]){
  const inner=s*10,outer=s*(10+bedroomDepth);
  const along=(j)=>-12+j*bedroomWidth;
  // 304–305 have a ruined, 1.3 m opening on the living-area side,
  // never through the en-suite. 312 is still reachable only by its lock.
  for(let j=1;j<6;j++){
    line(f,"x",along(j),...(s<0?[outer,inner]:[inner,outer]),
      f===3&&s<0&&j===4?[[-14.6,-13.3]]:[]);
  }
  for(let i=0;i<6;i++){
    const index=i+(s>0?6:0),id=f*100+index+1,z=along(i)+bedroomWidth/2;
    const r=room(f,id,bedroomNames[f-2][index],s*(10+bedroomDepth/2),z,bedroomDepth,bedroomWidth);
    r.layout=[0,1,2,3,4,5,1,4,0,3,2,5][index];
    const rx=u=>s*(10+u);
    const doorZ=z+.7,doorWidth=1.32;
    line(f,"z",inner,z-2,z+2,[[doorZ-doorWidth/2,doorZ+doorWidth/2]]);
    // This is the wall onto the enclosed outer circulation corridor, NOT
    // the building facade at |x|=23. Keep bedrooms private. The locked
    // final room retains a boarded warning on its solid wall.
    if(id===312){line(f,"z",outer,z-2,z+2,[[z-.84,z+.84]]);wall(f,outer,z,.16,1.68,"boards");}
    else line(f,"z",outer,z-2,z+2);
    const door={x:inner,z:doorZ,floor:f,number:id,side:s,w:.12,d:doorWidth,v2:true};
    doors.push(door);plans[f].doors.push(door);
    // 2.40 × 1.95 m en-suite on the interior/quiet side: hard partition,
    // 1.32 m passage and its open leaf parked flat against the partition.
    const bathW=2.4,bathD=1.95, bathEnd=z-2+bathD;
    const uGap=[.98,2.30];
    const span=s<0?[rx(bathW),rx(0)]:[rx(0),rx(bathW)];
    const gap=s<0?[rx(uGap[1]),rx(uGap[0])]:[rx(uGap[0]),rx(uGap[1])];
    line(f,"x",bathEnd,...span,[gap],"bathroom");
    wall(f,rx(bathW),z-2+bathD/2,.14,bathD,"bathroom");
    // The bathroom door is an open physical leaf and never closes over a
    // player; its frame/hinge are authored for the renderer.
    const length=uGap[1]-uGap[0]-.016;
    const bathDoor={x:rx(bathW-.115),z:bathEnd-.09-length/2,w:.064,d:length,floor:f,room:id,v2:true};
    r.bathroom={x:rx(bathW/2),z:z-2+bathD/2,w:bathW,d:bathD,door:bathDoor,
      opening:{x:rx((uGap[0]+uGap[1])/2),z:bathEnd,w:uGap[1]-uGap[0]},
      entry:{x:rx(1.90),z:bathEnd+.36,floor:f,v2:true},
      stand:{x:rx(1.90),z:bathEnd-.45,floor:f,v2:true}};
    wall(f,bathDoor.x,bathDoor.z,bathDoor.w,bathDoor.d,"bath-door");
    prop(f,"toilet",rx(1.82),z-1.54,.69,.74,{room:id,dx:0,dz:1});
    prop(f,"bathroom-sink",rx(.33),z-.52,.5,.55,{room:id,dx:s,dz:0});
    prop(f,"shower",rx(.495),z-1.49,.72,.78,{room:id,dx:0,dz:1,walkable:true});
    // Keep independent living/study circulation on the opposite side of
    // the bath. Side variants change bed textiles, furniture and desk end.
    const bedOnSouth=[1,4].includes(r.layout);
    const breachedRoom=id===304||id===305;
    const bedZ=bedShifts.get(id)??(breachedRoom?z+(id===304?-1.35:1.35):z+(bedOnSouth?1.32:-1.35));
    const bedKind=id===209?"bunk":id===307?"covered":[301,309].includes(id)?"burnt":"bed";
    const bedU=[3.64,3.55,3.84,3.72,3.91,3.61][r.layout];
    const bed=prop(f,bedKind,rx(bedU),bedZ,2.05,.88,{room:id});
    if(index%2===0){bed.number=1000+id;hides.push(bed);plans[f].hides.push(bed);}
    const deskZ=z+(bedZ>z?-.43:.61);
    const at=station(f,id,rx(4.99),deskZ,-s,0,id===312?"tape":"desk");
    drawer(at,-s*.42,-.32);drawer(at,-s*.42,.32);
    hiding(f,"closet",rx([1.79,1.90,2.05,1.60,1.94,1.65][r.layout]),z+1.58,1.22,.62,id,-1);
    if(r.layout===1)prop(f,"files",rx(3.88),z-1.59,1.36,.50,{room:id});
    if(r.layout===3&&!breachedRoom)prop(f,"table",rx(3.5),z+1.55,1.10,.60,{room:id});
    if(r.layout===5&&id!==206&&id!==312)prop(f,"files",rx(3.56),z+1.60,1.33,.5,{room:id});
    if(id===209)prop(f,"shelf",rx(4.85),z+1.59,.70,.52,{room:id});
    if(id===203||id===301||id===309)prop(f,"crate",rx(4.93),z+1.55,.65,.56,{room:id});
  }
}
// Soft cover interrupts sight without blocking movement. The cart only
// rolls between two stops in the west service lane.
export const curtains=[202,204,307,"พยาบาล"].map(id=>{
  const r=rooms.get(id);
  return {id,x:typeof id==="number"?Math.sign(r.x)*12.45:13,z:r.z+.45,w:.08,d:typeof id==="number"?1.46:3,floor:r.floor,v2:true};
});
export const cart={x:-20,z:0,w:1.35,d:.82,floor:1,v2:true};
export const cartPosition=dorm=>({...cart,z:dorm.cartZ});
export const floorSounds=[
  ["paper",1,-12,6],["bottle",1,8,-2],["water",1,11.8,-6],
  ["paper",2,13.6,1.5],["water",2,14.84,-4.5],["bottle",2,-8,5],
  ["paper",3,-13,4.5],["bottle",3,8,-4],["water",4,-14,10]
].map(([kind,floor,x,z],id)=>({kind,floor,x,z,id,v2:true}));
prop(1,"vending",15.9,8.17,1.38,1.03);
prop(1,"fridge",11.11,-2.36,1.15,.97);
prop(1,"shelf",-13.8,-8.37,2.1,.95);
prop(1,"mail",6.56,13.4,.72,3.2);
prop(1,"counter",4.6,11.95,.95,1.8);
prop(1,"counter",4.6,14.98,.95,1.5);
// Common washroom keeps the valve station and a WC cubicle off the walkway.
prop(2,"toilet",-8.25,15.47,.69,.74,{dx:0,dz:-1});
wall(2,-9.18,15.23,.14,1.44,"stall");
// Debris at the two damaged corners leaves a clear route around the courtyard.
prop(3,"ruins",-9.2,-.10,1.15,1.18);
prop(3,"ruins",6.87,4.02,1.1,1.7);
prop(3,"shrine",-8.4,-14.93,1.15,1.5);
for(const f of levels)for(const x of [-21.95,21.95]){
  prop(f,"pipe",x,7,.55,.55);
  if(f===2||f===3)prop(f,"bench",x,1,.72,3.2);
}
for(const x of [-6,6])prop(1,"pot",x,17.6,.86,.86);
for(const x of [-8.8,9.6])prop(1,"lamp",x,21.95,.46,.46);
// Courtyard, services, rooftop and grounds
for(const x of [-3.5,3.5])prop(1,"pillar",x,10.63,.35,.35);
prop(1,"tree",-2,-1,1.1,1.1);prop(1,"well",2,2,2.2,2.2);
for(const s of [-1,1])prop(1,"bench",s*3.8,-4,2.6,.7);
for(const [x,name] of [[-14,"ปั๊มน้ำ"],[14,"ห้องเครื่อง"]]){
  const r=room(4,name,name,x,12,9,8);r.portal={x,z:8,width:2,axis:"x",floor:4};
  for(const d of [-4.5,4.5])wall(4,x+d,12,.16,8);
  line(4,"x",8,x-4.5,x+4.5,[[x-1,x+1]]);
  const at=station(4,name,x,14.8,0,-1,"panel");drawer(at,0,-.42);
  prop(4,"motor",x+2.9,12.8,1.4,3);
}
for(const x of [-7,0,7])prop(4,"tank",x,-12.9,3.8,3.8);
for(const x of [-16,-14,-12,-10])prop(4,"line",x,0,.18,6);
for(const z of [-3,0,3])prop(4,"motor",13,z,2.1,1.6);
prop(4,"antenna",3,13,.6,.6);
prop(4,"bench",-4,11,2.6,.7);
for(const z of [-24,24])for(const side of [-1,1])wall(1,side*(30+.825)/2,z,30-.825,.22,"fence");
for(const x of [-30,30])wall(1,x,0,.22,48,"fence");
for(const x of [-23,-19,-15,-11])prop(1,"car",x,20.2,2.25,4.3);
for(const x of [13,15,17,19])prop(1,"bike",x,20.7,.66,2);
for(const z of [-12,-9])prop(1,"bin",-26,z,1.5,1.5);
prop(1,"tank",-25.5,4,2.9,2.9);
station(1,"แผงฉุกเฉินนอกหอ",-26.5,17.2,1,0,"panel");
prop(1,"booth",7,20,3.2,3.5);
station(1,"รั้วหลัง",0,-23.45,0,1,"gate");
station(1,"ประตูหน้า",0,23.45,0,-1,"gate");
station(4,"หนีไฟ",26.8,4.05,0,1,"gate");
const lock312=doors.find(d=>d.number===312);
station(3,"312-lock",lock312.x-.16,lock312.z,-1,0,"lock");

for(const f of [1,2,3,4])for(const x of [-18,18]){
  const at=prop(f,"crate",x,6,.8,.85);
  drawer(at,0,-.46);drawer(at,0,.46);
}
// Each x/y/z is the physical optical centre, not the housing centre.
// Indoor viewpoints are unchanged. Roof lenses sit on real rail-mounted
// arms at the courtyard corners instead of unsupported overhead boxes.
export const cameras = levels.flatMap(floor=>(floor===4?[
  ["ปีก A",-6.65,7.35,-6.65,-6,[-6,8]],
  ["ปีก B",6.65,-7.35,6.65,7,[6,-8]],
  ["ทางเหนือ",-5.45,-8.68,9,-8.68,[-6,-8]]
]:[
  ["ปีก A",-8,8,-8,-6],["ปีก B",8,-8,8,7],["ทางเหนือ",-8,-9.9,9,-9.9]
]).map(([name,x,z,tx,tz,rail])=>({name,x,z,floor,v2:true,y:2.7,yaw:Math.atan2(x-tx,z-tz),pitch:-.22,
  mount:rail?{kind:"rail",x:rail[0],z:rail[1]}:{kind:"ceiling",underside:3.505}
})));
export const placeName = p => plans[p.floor]?.rooms.find(r=>Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2);
export const location = p => {
  const r=placeName(p);
  if(r)return typeof r.id==="number"?"ห้อง "+r.id+" · "+r.name:r.name;
  if(Math.abs(p.x)>23||Math.abs(p.z)>16)return p.floor===1?"ลานนอกหอ":"บันได C";
  if(Math.abs(p.x)<6&&Math.abs(p.z)<8)return "ลานกลาง";
  return (p.x<0?"ปีก A":"ปีก B")+(p.z<-8?" · เหนือ":p.z>8?" · ใต้":"");
};
