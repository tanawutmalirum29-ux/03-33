import {pad} from "./hospital-plan.js";
// Fixed fasciae, trim, pipes and low-voltage cable runs share the floor's
// material batches and sign atlas. All crossings are flush or overhead.
import * as T from "three";
import {roofLanes,roofPower} from "./hospital-roof.js";
import {roofModel} from "./hospital-roof-models.js";
const PI=Math.PI,sides=[-1,1],ink=0x23353b,steel=0x91a5a5,white=0xd8dccd,
  iron=0x52656b,rust=0x995c37,red=0xc94336,gold=0xeeb750,mint=0x7eded1,blue=0x599dcd;
const find=(plan,m)=>plan.props.find(p=>p.model===m);
const paint=[gold,mint,blue];
const signColors=["#72451c","#125144","#224965"];

// The dispatch board is a scale diagram generated from the same rooms.
function diagram(b,plan,r){
  const x=r.x-2.85,z=r.z+r.d/2-.142;
  b.box(x,1.82,z,2.83,2.14,.08,"plain",ink);
  b.box(x,1.82,z-.05,2.69,2.01,.025,"plain",white);
  for(const q of plan.rooms)b.box(x-q.x*.026,1.82-q.z*.026,z-.072,q.w*.026,q.d*.026,.02,"plain",q.trim);
  for(const p of plan.props.filter(q=>q.kind==="mast"))b.box(x-p.x*.026,1.82-p.z*.026,z-.074,.057,.057,.02,"neon",red);
  const {x:px,z:pz}=pad;
  b.part(new T.TorusGeometry(.353,.022,4,20),x-px*.026,1.82-pz*.026,z-.077,"plain",rust);
}
// Short cable bends do not need the long hose tessellation used on F1.
function cable(b,points,r,c){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  b.part(new T.TubeGeometry(path,points.length+2,r,4,false),0,0,0,"plain",c);
}
function controls(b,r,p,plate,animate){
  const {box,part}=b,{dir,sign}=r,angle=dir>0?PI:0;
  for(const [type,{x,y,z}] of Object.entries(p.contacts)){
    const face=(u,h,v,w,a,d,c,material="plain")=>box(x+u,y+h,z+dir*v,w,a,d,material,c);
    const dial=(u,h,v,r,d,c)=>part(new T.CylinderGeometry(r,r,d,14),x+u,y+h,z+dir*v,"plain",c,0,0,PI/2);
    const label=(text,h,w,bg=sign,color="#f3f0d7")=>plate(text,x,y+h,z-dir*.014,w,.177,angle,bg,color);
    if(type==="valve"){
      dial(0,0,.304,.082,.587,steel);
      animate(r,type,"wheel",x,y,z,m=>{
        m.part(new T.TorusGeometry(.201,.033,6,20),0,0,0,"plain",red);
        for(let i=0;i<3;i++)m.box(0,0,0,.404,.032,.043,"plain",red,0,i*PI/3);
        m.box(0,0,-dir*.025,.076,.076,.056,"plain",white);
      });
    }else if(type==="radio"){
      face(0,0,.284,.548,.484,.55,iron);
      dial(0,0,.016,.124,.087,ink);dial(0,0,-.026,.092,.018,steel);
      face(.024,.046,-.039,.013,.071,.013,red);
      for(const k of sides)face(k*.193,-.02,0,.045,.059,.026,k>0?mint:gold,"neon");
      label("33.3",.165,.395,"#0d2e31","#91ffcc");
      if(r.id===0)label("พิกัด",.364,.517);
      cable(b,[[x+.19,y-.17,z],[x+.36,y-.31,z+dir*.035],[x+.5,y-.11,z+dir*.174],[x+.45,y+.28,z+dir*.61]],.018,ink);
    }else if(type==="computer"){
      face(0,0,.285,.572,.283,.55,ink);
      for(const k of sides)for(let i=-3;i<=3;i++)face(.065*i,k*.046,.009,.052,.045,.031,i===3?mint:white);
      face(0,.354,.08,.58,.376,.131,iron);
      label(r.id===0?"รายชื่อ":"ทิศลม",.412,.55,"#153742","#a8ffdf");
      for(let i=-3;i<=3;i++)face(.063*i,.268,.005,.042,.034+.063*Math.abs(Math.sin(2*i)),.027,mint,"neon");
    }else if(type==="safe"){
      face(0,0,.274,.53,.445,.531,red);
      face(0,-.086,0,.385,.053,.06,steel);
      for(let i=-1;i<=1;i++)for(let j=0;j<2;j++)face(.071*i,.045+.072*j,0,.053,.052,.03,white);
      label("พลุ",.274,.415,"#972b25");
    }else{
      face(0,0,.226,.531,.429,.439,ink);
      for(const k of sides){
        face(k*.159,.021,0,.076,.127,.049,white);
        cable(b,[[x+k*.159,y,z],[x+k*.149,y-.117,z],[x+k*.065,y-.128,z],[x+k*.062,y,z]],.015,k<0?red:blue);
      }
      face(0,.091,0,.109,.113,.057,type==="generator"?red:gold);
      if(r.id===4)label("ฉุกเฉิน",.279,.566);
    }
  }
}
export function roofRoom(b,r,plan,plate,animate){
  const {x,z,w,d,dir,trim,sign}=r,{box}=b;
  const p=plan.props.find(a=>a.roomName===r.name&&a.contacts);
  const angle=dir>0?PI:0,back=z+dir*d/2;
  const title=r.code+" · "+r.display;
  for(const [i,key] of r.doors.entries()){
    const q=plan.doors.find(d=>d.id===key),k=i?-dir:dir;
    const span=i?2.71:3.45;
    box(q.x,2.965,q.z,q.w+.04,1.07,.2,"wall");
    box(q.x,2.785,q.z,span,.688,.253,"plain",ink);
    plate(title,q.x,2.79,q.z-k*.138,span-.05,.632,k>0?PI:0,sign);
    for(const side of sides)box(q.x+side*(q.w/2+.105),1.26,q.z-k*.132,.053,2.35,.054,"plain",trim);
    box(q.x,2.415,q.z-k*.147,q.w+.26,.041,.043,"neon",trim);
    box(q.x,.022,q.z+k*.212,q.w,.018,.195,"plain",trim);
    plate(i?"ทางช่าง":"ทางออก",q.x,2.708,q.z+k*.142,1.69,.389,k<0?PI:0,sign);
  }
  box(x,.005,z,w-.2,.01,d-.2,"tile",r.id===6?0xa2bbc4:r.id===5?0xa1beb0:0xbfbfb2);
  // Ceiling rails, drip stains below clamps, wall dado and a clear aisle.
  for(const k of sides){
    const u=x+k*(w/2-.103);
    box(u,1.154,z,.037,2.09,d-.21,"plain",r.id===6?0x648798:0x788c88);
    box(u-k*.023,2.171,z,.038,.187,d-.22,"plain",trim);
    box(u-k*.023,.244,z,.045,.287,d-.22,"plain",iron);
    for(let i=0;i<8;i++){
      const v=z+(.18+i*.017)*d*dir,t=.28+.94*Math.sin(i*3.41+r.id)**2;
      b.part(new T.PlaneGeometry(.046+.05*(i%2),t),u-k*.027,2.08-t/2,v,"plaster",i%2?0x625e48:rust,-k*PI/2);
    }
    box(x+k*.996,.016,z-dir*.64,.062,.009,d-2.15,"plain",trim);
    const a=x+k*w*.286;
    box(a,3.27,z,.183,.257,d-.1,"plain",iron);
    box(a,3.08,z,.09,.146,d-.16,"plain",k>0?trim:steel);
    for(let i=-1;i<=1;i++)box(a,3.109,z+i*d*.33,.221,.242,.068,"plain",rust);
    box(x+k*.73,3.41,z,.046,.145,.12,"plain",steel);
  }
  box(x,3.104,p.z,w-.2,.122,.11,"plain",trim);
  // Fascia is fixed above the instrument, readable from the room and
  // near the work surface. It never spans a service opening.
  box(x,2.355,p.z,2.19,.5,.103,"plain",iron);
  for(const k of sides)box(x+.948*k,2.76,p.z,.04,.77,.039,"plain",steel);
  plate(r.caption,x,2.351,p.z-dir*.064,2.129,.453,angle,sign);
  controls(b,r,p,plate,animate);
  if(r.id===0){
    diagram(b,plan,r);
    plate("ผังดาดฟ้า",x-2.85,2.99,back-.2,1.8,.318,angle,sign);
    for(const k of sides)cable(b,[[x+.73*k,1.67,p.z+.286],[x+.83*k,2.118,back-.235],[x+1.156*k,3.042,back-.228],[x+w*.36*k,3.082,back-.228]],.031,ink);
  }
  if(r.id===1)for(const k of sides)cable(b,[[x+3.93*k,2.69,z],[x+2.8*k,2.64,z],[x+1.43*k,2.761,p.z],[x+.79*k,1.73,p.z]],.049,ink);
  if(r.id===2||r.id===6){
    const pumps=plan.props.find(q=>q.roomName===r.name&&q.model==="pumpPair");
    const v=pumps.x-Math.sign(pumps.x-x)*.72;
    box(x,2.795,z,w-.95,.195,.195,"plain",blue);
    box(v,2.786,(z+pumps.z)/2,.194,.194,Math.abs(z-pumps.z)+.09,"plain",blue);
    for(const k of sides)box(x+.85*k,2.73,(z+p.z)/2,.146,.133,Math.abs(z-p.z)+.097,"plain",k>0?blue:steel);
    const q=find(plan,r.id===2?"manifold":"returnBank");
    for(const k of sides)plate(k<0?(r.id===2?"น้ำเข้า":"น้ำกลับ"):(r.id===2?"น้ำจ่าย":"น้ำเย็น"),q.x+q.w/2+.03,2.26,q.z+k*q.d*.23,1.14,.298,PI/2,sign);
  }
  if(r.id===5){
    box(x,2.86,z-1.895,w-.37,.456,1.29,"plain",steel);
    for(let i=-3;i<=3;i++)box(x+1.86*i,2.86,z-1.895,.078,.497,1.36,"plain",iron);
    box(x+.84,2.83,(p.z+z-1.895)/2,.174,.211,Math.abs(p.z-z+1.895),"plain",trim);
  }
  if(r.id===4)for(let i=0;i<4;i++)plate("L"+(i+1),x+3.235,1.936,z+.25+(1.5-i)*1.215,.76,.285,-PI/2,sign);
}
function lanes(b,plan,plate){
  const {box}=b;
  const stripe=(x,y,z,w,d,material,c,a=0)=>b.part(new T.PlaneGeometry(w,d),x,y,z,material,c,a,0,-PI/2);
  for(const [,zone,path] of roofLanes)for(let j=1;j<path.length;j++){
    const [x,z]=path[j-1],[u,v]=path[j],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
    const a=-Math.atan2(dz,dx),color=paint[zone],y=.025+zone*.003;
    stripe((x+u)/2,y,(z+v)/2,len+.026,.084,"plain",color,a);
    if(len<1.25)continue;
    const n=Math.ceil(len/6);
    for(let i=0;i<n;i++){
      const t=(i+.62)/n;
      for(const k of sides)stripe(x+dx*t+k*.125*dz/len,y+.005,z+dz*t-k*.125*dx/len,.472,.081,"neon",color,a-k*.573);
    }
  }
  for(const [x,z,angle,text,zone] of [
    [-42,-4,0,"ลาน ฮ. →",0],[-40,-16,PI,"ลาน ฮ.",0],[42,-18.5,PI,"ลาน ฮ. →",0],
    [41,6.5,0,"← ลาน ฮ.",0],[-14,22.45,0,"ลาน ฮ.",0],[14,22.45,0,"ลาน ฮ.",0],
    [1,10.46,PI,"RF-001 วิทยุ",1],[28.3,-8.54,-PI/2,"RF-002 เสา",2],
    [21,-23.37,-PI/2,"RF-003 น้ำ",2],[34,8.06,PI,"RF-004 ไฟ",2],
    [-20,9.45,PI,"RF-005 ลิฟต์",2],[13,-2.4,0,"RF-006 ลม",2],
    [17,.783,PI,"RF-007 น้ำเย็น",2],[-31,23.12,PI,"RF-008 กู้ภัย",1],[31,23.06,PI,"RF-009 ไฟ",1]
  ])plate(text,x,.043,z,2.77,.767,angle,signColors[zone],"#fff6ce",-PI/2);
  // Stiffeners, horizontal louvres and warning stripes cap the existing
  // wind baffles. Their actual hiding and LOS rectangles are unchanged.
  for(const q of plan.walls.filter(q=>q.cover)){
    const {x,z,w,d}=q,side=d>w,span=Math.max(w,d),depth=Math.min(w,d);
    const bar=(a,y,len,h,t,c,mat="plain")=>box(x+(side?0:a),y,z+(side?a:0),side?t:len,h,side?len:t,mat,c);
    for(const k of sides){
      const face=k*(depth/2+.04);
      plate(q.purpose,x+(side?face:0),1.54,z+(side?0:face),2.32,.43,side?k*PI/2:k>0?0:PI,"#264044");
    }
    for(let i=0;i<6;i++)bar(0,1.09+i*.177,span,.068,depth+.031,iron);
    for(let i=-2;i<=2;i++)bar((span-.145)*i/4,1.077,.115,2.157,depth+.049,steel);
    bar(0,2.152,span,.059,depth+.045,ink);
    for(const k of sides)bar((span-.76)*.5*k,1.81,.633,.072,depth+.064,gold,"neon");
  }
}
// Each run ends on real equipment. No decorative ground pipe cuts across
// a walkable lane. Sleeves, hangers and drip edges use existing surfaces.
export function roofDeck(b,group,build,plan,plate,glow){
  const {box}=b;
  lanes(b,plan,plate);
  const tray=(x,z,u,v,y,w,h,c)=>box((x+u)/2,y,(z+v)/2,Math.hypot(x-u,z-v)+.035,h,w,"plain",c,-Math.atan2(v-z,u-x));
  const hut=plan.rooms[1],radio=plan.rooms[0],beacons=[];
  for(const mast of plan.props.filter(p=>p.kind==="mast")){
    roofModel(b,mast);
    const {x,z,feedSide:k}=mast,end=hut.x+k*hut.w/2;
    for(const j of sides){
      const v=z+.159*j;
      cable(b,[[x+k*.041,7.22,z],[x,5,v],[x,2.79,v],[x-k*.59,2.68,v],[(x+end)/2,2.56,v],[end,2.69,v]],.073,j>0?ink:gold);
      box(end+k*.136,2.688,v,.197,.357,.21,"plain",iron);
    }
    beacons.push(glow(group,x,12.078,z,1.7,1.7,0xff4b2a,.72));
  }
  // Flush, covered coax duct between the receiver and the antenna room.
  for(const k of sides){
    const x=radio.x+3.93+k*.052;
    tray(x,radio.z,x,-3.43,.011,.093,.011,iron);
    tray(x,-3.43+k*.052,hut.x-2.98+k*.052,-3.43+k*.052,.011,.093,.011,iron);
    tray(hut.x-2.98+k*.052,-3.43,hut.x-2.98+k*.052,hut.z,.011,.093,.011,iron);
  }
  const manifold=find(plan,"manifold"),tanks=plan.props.filter(p=>p.kind==="tank");
  const header=tanks[0].z+2.052;
  tray(tanks[0].x+.664,header,manifold.x,header,2.745,.27,.267,blue);
  tray(manifold.x,header,manifold.x,manifold.z,2.745,.27,.267,blue);
  for(const [i,t] of tanks.entries()){
    box(t.x+.664,2.764,t.z+1.877,.21,.229,.575,"plain",steel);
    box(t.x+.664,2.745,header,.312,.316,.294,"plain",rust);
    plate("น้ำใช้  0"+(i+1),t.x+.98,1.947,t.z+1.618,1.226,.437,.55,"#174a68");
  }
  // Recessed inspection grating along the tank faces.
  const a=tanks[0].x-2,end=manifold.x-.95;
  tray(a,-25.052,end,-25.052,.012,1.38,.018,iron);
  for(let u=a;u<end;u+=.313)b.part(new T.PlaneGeometry(.051,1.374),u,.024,-25.052,"plain",steel,0,0,-PI/2);
  for(const k of sides)tray(a,-25.052+k*.689,end,-25.052+k*.689,.021,.053,.01,gold);
  const lift=find(plan,"liftRelays"),lifts=plan.ports.filter(q=>q.kind==="lift");
  tray(lift.x,lift.z,lift.x,25.3,3.842,.45,.235,iron);
  box(lift.x,3.449,lift.z,.4,.83,.405,"plain",steel);
  tray(Math.min(...lifts.map(p=>p.x)),25.3,Math.max(...lifts.map(p=>p.x)),25.3,3.842,.45,.235,iron);
  for(const q of lifts){
    box(q.x,3.682,25.3,.412,.36,.362,"plain",steel);
  }
  for(const p of plan.props.filter(q=>q.model==="condenser")){
    const target=find(plan,p.x<0?"airHandler":"chiller");
    for(const k of sides){
      const z=19.31+.169*k;
      tray(p.x,p.z,p.x,z,.012,.144,.009,iron);
      tray(p.x,z,target.x,z,.012,.144,.009,iron);
      tray(target.x+.169*k,z,target.x+.169*k,target.z,.012,.144,.009,iron);
    }
  }
  const engine=find(plan,"diesel"),board=find(plan,"dieselPanel");
  const x=engine.x+.76,z=engine.z-.29;
  box(x,3.428,z,.357,1.46,.357,"plain",rust);
  box(x,4.246,z,.767,.13,.767,"plain",steel);
  box(engine.x,1.24,engine.z-2.318,1.09,1.14,.074,"plain",iron);
  const rotor=new T.Group(),wheel=build(rotor);
  for(let i=0;i<4;i++)wheel.box(0,0,0,.918,.115,.056,"plain",steel,0,i*PI/4);
  wheel.finish();rotor.position.set(engine.x,1.24,engine.z-2.392);group.add(rotor);
  const lamps=new T.Group(),lit=build(lamps);
  for(const q of plan.props.filter(p=>p.kind==="mast"))lit.box(q.x,12.07,q.z,.25,.29,.25,"neon",0xff5226);
  for(const p of [board,find(plan,"tuner")])for(const k of sides)
    lit.box(p.x+k*.368,1.449,p.z-p.dir*.42,.112,.086,.045,"neon",0x7effa1);
  for(const q of plan.props.filter(p=>p.kind==="mast"))lit.box(q.x,2.591,q.z+.656,.412,.122,.112,"neon",mint);
  lit.finish();group.add(lamps);
  return (h,t,viewer)=>{
    const on=roofPower(h);
    lamps.visible=on;
    rotor.visible=Math.hypot(viewer.x-x,viewer.z-z)<18;
    rotor.rotation.z=on?t*11:0;
    for(const [i,g] of beacons.entries()){
      g.visible=on;
      g.material.opacity=.39+.31*Math.sin(t*2.34+i);
    }
  };
}
