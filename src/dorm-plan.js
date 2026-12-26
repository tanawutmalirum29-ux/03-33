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
  const at={kind,id,x,z,floor:f,v2:true,dx,dz,w:dx?.75:1.65,d:dx?1.25:.76};
  if(kind!=="lock")plans[f].props.push(at);
  at.stand={floor:f,x:x+dx*1.23,z:z+dz*1.23,v2:true};
  sites[id]=at;
  return at;
}
function hiding(f,kind,x,z,w,d,id){
  const b=prop(f,kind,x,z,w,d,{number:id});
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
    for(const s of flights)wall(f,s.x+side*s.w/2,s.z-run/2,.12,run+.5,"banister");
  }
  // External fire escape with a return walkway on every landing.
  if(f>1){
    wall(f,27.8,9.5,.14,12,"rail");
    wall(f,25.4,3.5,4.8,.14,"rail");
    wall(f,25.4,15.5,4.8,.14,"rail");
  }
  if(!roof){
    const north=f===1?["ไฟฟ้า","ซักรีด"]:f===2?["อ่านหนังสือ","นั่งเล่น"]:["พิธีกรรม","เก็บหลักฐาน"];
    const south=f===1?["CCTV","พยาบาล"]:f===2?["น้ำรวม","แม่บ้าน"]:["พื้นที่ไฟไหม้","ทางขึ้นดาดฟ้า"];
    for(const [i,s] of [-1,1].entries()){
      for(const [names,sign] of [[north,-1],[south,1]]){
        const name=names[i],x=s*11,z=sign*13.5;
        const inner=sign<0?6:7;
        room(f,name,name,x,z,16-inner,5);
        for(const a of [inner,16])wall(f,s*a,z,.16,5);
        line(f,"x",sign*11,...(s<0?[-16,-inner]:[inner,16]),[[x-1,x+1]]);
        const at=station(f,name,x,sign*15.1,0,-sign,name==="ไฟฟ้า"?"panel":name==="CCTV"?"monitor":"desk");
        drawer(at,0,-sign*.45);
        const furnishing=({"พยาบาล":"cot","นั่งเล่น":"sofa","ซักรีด":"washer","น้ำรวม":"sink","พื้นที่ไฟไหม้":"ruins","พิธีกรรม":"shrine"})[name]||"shelf";
        prop(f,furnishing,x+s*3,z,1.2,2.8);
      }
    }
    if(f===1){
      room(f,"เก็บของ","เก็บของ",-3.75,-13.5,4.5,5);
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
  for(const z of [-9,-3,3,9])line(1,"x",z,...(s<0?[-17,-10]:[10,17]),Math.abs(z)===3?[[s*13-1,s*13+1]]:[]);
  names.forEach((name,j)=>{
    const z=-6+j*6;
    room(1,name,name,13.5*s,z,7,6);
    line(1,"z",10*s,z-3,z+3,[[z-.94,z+.94]]);
    const at=station(1,name,16.25*s,z,-s,0,name==="รปภ."?"radio":"desk");
    drawer(at,-s*.42,0);
    prop(1,["shelf","table","files","sink","stove","table"][i*3+j],12.3*s,z+1.7,2,1);
    hiding(1,"closet",15.8*s,z-2,1.65,.8,102+3*i+j);
  });
}
for(const f of [2,3])for(const s of [-1,1]){
  const outer=s*17;
  // The breach between 304 and 305 is a real opening in the partition.
  for(let j=0;j<=6;j++){
    const z=-9+j*3;
    line(f,"x",z,...(s<0?[-17,-10]:[10,17]),f===3&&s<0&&j===4?[[-14,-12.7]]:[]);
  }
  for(let i=0;i<6;i++){
    const index=i+(s>0?6:0),id=f*100+index+1,z=-7.5+i*3;
    const r=room(f,id,bedroomNames[f-2][index],13.5*s,z,7,3);
    r.layout=[0,1,2,3,4,5,1,4,0,3,2,5][index];
    line(f,"z",s*10,z-1.5,z+1.5,[[z-.66,z+.66]]);
    line(f,"z",outer,z-1.5,z+1.5,[[z-.84,z+.84]]);
    wall(f,outer,z,.14,1.68,id===312?"boards":"window");
    const door={x:s*10,z,floor:f,number:id,side:s,w:.12,d:1.32,v2:true};
    doors.push(door);plans[f].doors.push(door);
    const at=station(f,id,s*16.38,z,-s,0,id===312?"tape":"desk");
    drawer(at,-s*.42,-.32);drawer(at,-s*.42,.32);
    const bedX=[14.5,13.9,12.7,14.9,13.45,14.5][r.layout];
    const bedZ=z+([1,4].includes(r.layout)?-.96:.96);
    const bedKind=id===209?"bunk":id===307?"covered":[301,309].includes(id)?"burnt":"bed";
    const breach=id===304||id===305;
    const bed=prop(f,bedKind,bedX*s,breach?z+(id===304?-.96:.96):bedZ,2.15,.87,{room:id});
    if(index%2===0){bed.number=1000+id;hides.push(bed);plans[f].hides.push(bed);}
    hiding(f,"closet",s*(r.layout===2?15.45:11.05),z+(r.layout===2?-.99:1.04),1.36,.64,id);
    if(r.layout===1)prop(f,"bed",14.1*s,z+.96,2.05,.87);
    if(r.layout===3&&!breach)prop(f,"table",s*13.04,z-.76,1.04,.88);
    if(r.layout===5&&id!==206)prop(f,"files",s*13.4,z-1.14,1.5,.54);
    if(id===209)prop(f,"closet",13.6,z-1.03,1.32,.65);
    if(id===203||id===301||id===309)prop(f,"crate",s*(id===203?14.14:14.4),z-.9,1,.78);
  }
}
// Soft cover interrupts sight without blocking movement. The cart only
// rolls between two stops in the west service lane.
export const curtains=[202,204,307,"พยาบาล"].map(id=>{
  const r=rooms.get(id);
  return {id,x:typeof id==="number"?Math.sign(r.x)*12.24:13,z:r.z,w:.08,d:typeof id==="number"?1.46:3,floor:r.floor,v2:true};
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
prop(1,"toilet",13.9,-8.15,1.06,1.39);
prop(2,"toilet",-8.25,15,1.06,1.39);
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
  room(4,name,name,x,12,9,8);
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
for(const z of [-24,24])wall(1,0,z,60,.22,"fence");
for(const x of [-30,30])wall(1,x,0,.22,48,"fence");
for(const x of [-23,-19,-15,-11])prop(1,"car",x,20.2,2.25,4.3);
for(const x of [13,15,17,19])prop(1,"bike",x,20.7,.66,2);
for(const z of [-12,-9])prop(1,"bin",-26,z,1.5,1.5);
prop(1,"tank",-25.5,4,2.9,2.9);
prop(1,"panel",-10,-16.6,1.5,.75);
prop(1,"booth",7,20,3.2,3.5);
station(1,"รั้วหลัง",0,-23.45,0,1,"gate");
station(1,"ประตูหน้า",0,23.45,0,-1,"gate");
station(4,"หนีไฟ",26.8,4.05,0,1,"gate");
station(3,"312-lock",9.84,7.5,-1,0,"lock");

for(const f of [1,2,3,4])for(const x of [-18,18]){
  const at=prop(f,"crate",x,6,.8,.85);
  drawer(at,0,-.46);drawer(at,0,.46);
}
export const cameras = levels.flatMap(floor=>[
  ["ปีก A",-8,8,-8,-6],["ปีก B",8,-8,8,7],["ทางเหนือ",-8,-9.9,9,-9.9]
].map(([name,x,z,tx,tz])=>({name,x,z,floor,v2:true,y:2.7,yaw:Math.atan2(x-tx,z-tz),pitch:-.22})));
export const placeName = p => plans[p.floor]?.rooms.find(r=>Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2);
export const location = p => {
  const r=placeName(p);
  if(r)return typeof r.id==="number"?"ห้อง "+r.id+" · "+r.name:r.name;
  if(Math.abs(p.x)>23||Math.abs(p.z)>16)return p.floor===1?"ลานนอกหอ":"บันได C";
  if(Math.abs(p.x)<6&&Math.abs(p.z)<8)return "ลานกลาง";
  return (p.x<0?"ปีก A":"ปีก B")+(p.z<-8?" · เหนือ":p.z>8?" · ใต้":"");
};
