import * as T from "three";
import {KAIROS} from "../kairos.js";
import {modelPart,pivot} from "./geometry.js";

const {PI,sin,cos}=Math;
const gold=0xe3b66b,bronze=0x966438,enamel=0x102835,ice=0x80e1eb;
const segments=32,sides=5;
const axis=new T.Vector3(0,1,0),rotate=new T.Quaternion(),normal=new T.Vector3();
const end=new T.Vector3(),arc=new T.Vector3(),delta=new T.Vector3(),tangent=new T.Vector3(),point=new T.Vector3();

// One dynamic mesh for the whole fob. Retain the ring indices and
// alternate link colours while the upper end travels with the crown.
function buildChain(spine,mats,clip){
  const group=pivot(spine,"watch-chain",...clip,T.Group);
  const b=modelPart(group,mats);
  const g=new T.CylinderGeometry(1,1,1,sides,segments,true);
  const tint=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
  for(let i=0;i<=segments;i++){
    const color=new T.Color(i%2?gold:bronze).convertLinearToSRGB();
    for(let j=0;j<=sides;j++)tint.setXYZ(i*(sides+1)+j,color.r,color.g,color.b);
  }
  g.setAttribute("tint",tint);
  b.part(g,0,0,0,gold);b.finish();
  const geo=group.children[0].geometry;
  geo.boundingSphere=new T.Sphere(new T.Vector3(),.55);
  const {position,normal}=geo.attributes;
  position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
  return {group,position,normals:normal,ringSize:sides+1};
}

function drapeChain({group,position,normals},clock,lean,sway){
  // Parameter zero is the crown. The low point moves toward the belt
  // as the chain is pulled free, and lags the chest on each stride.
  end.set(0,.052,0).applyQuaternion(clock.quaternion).add(clock.position).sub(group.position);
  delta.copy(end).negate();
  const sag=.43*Math.sqrt(Math.max(0,.41**2-end.lengthSq()));
  arc.set(-.027+sway,-sag,.046+lean);
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    point.copy(end).addScaledVector(delta,t).addScaledVector(arc,4*t*(1-t));
    tangent.copy(delta).addScaledVector(arc,4-8*t).normalize().negate();
    rotate.setFromUnitVectors(axis,tangent);
    for(let j=0;j<=sides;j++){
      const a=j*2*PI/sides,k=i*(sides+1)+j,radius=i%2?.0028:.0018;
      normal.set(sin(a),0,cos(a)).applyQuaternion(rotate);
      normals.setXYZ(k,normal.x,normal.y,normal.z);
      position.setXYZ(k,point.x+radius*normal.x,point.y+radius*normal.y,point.z+radius*normal.z);
    }
  }
  position.needsUpdate=normals.needsUpdate=true;
}

export function buildWatch(r,mats,mount,clip,remainingHand){
  const clock=pivot(r.spine,"temporal-pocket-watch",...mount,T.Group);
  const b=modelPart(clock,mats);
  function disc(radius,depth,z,color){
    b.part(new T.CylinderGeometry(radius,radius,depth,32),0,0,z,color,0,0,PI/2);
  }
  disc(.039,.014,0,bronze);
  disc(.037,.016,0,gold);
  disc(.034,.018,0,enamel);
  for(const side of [-1,1]){
    b.ring(0,0,side*.009,.035,.0024,gold);
    b.ring(0,0,side*.009,.023,.001,bronze);
  }
  // The reverse is visible to other players when Kairos reads the face.
  for(let i=0;i<12;i++){
    const a=i*PI/6,major=i%3===0;
    b.box(.028*sin(a),.028*cos(a),.010,major?.003:.002,major?.009:.005,.002,gold,0,-a);
    b.box(.018*sin(a),.018*cos(a),-.010,.0025,major?.026:.012,.002,bronze,0,-a);
  }
  b.part(new T.SphereGeometry(.009,4,2),0,0,-.012,ice,0,0,0,"neon");
  b.ball(0,.04,0,.007,.005,.006,gold);
  b.ring(0,.048,0,.007,.0019,gold);
  b.ball(0,0,.014,.004,.004,.002,gold);
  b.finish();
  function needle(name,len,width,z,tone,material){
    const joint=pivot(clock,name,0,0,z,T.Group),h=modelPart(joint,mats);
    h.box(0,len*.38,0,width,len*1.24,.0015,tone,0,0,0,material);
    h.finish();return joint;
  }
  return {clock,home:clock.position.clone(),chain:buildChain(r.spine,mats,clip),remainingHand,
    minute:needle("kairos-minute",.025,.0024,.012,ice,"neon"),
    hour:needle("kairos-hour",.016,.0038,.011,gold,"plain")};
}

export function poseWatch(r,m,time,lift,remaining,rewind,portrait){
  const {clock,home,chain,remainingHand,minute,hour}=r.timepiece;
  const cycle=m.phase*2*PI,sway=.012*m.weight*sin(cycle-.8)-m.look*.05;
  const lean=.03*m.sneak+.028*m.run+.07*m.down;
  const raised=(r.p.waist-r.p.shoulder)*r.p.unit+.03;
  clock.position.set(home.x-.018*lift-.025*sin(PI*lift),home.y+(raised-home.y)*lift,
    home.z+(.35-home.z)*lift+.047*sin(PI*lift));
  clock.rotation.set(.48*lift,PI*lift,.05*sway*(1-lift));
  if(portrait){
    clock.position.set(-.179,raised-.106,.266);
    clock.rotation.set(-.11,.32,-.18);
  }
  const winding=2*PI*(remaining>0?1-remaining/KAIROS.duration:0);
  const spin=2*PI*(lift+rewind*2);
  // Park at 03:33 and count backwards as soon as the anchor opens.
  minute.rotation.z=-2*PI*33/60+winding+spin;
  hour.rotation.z=-2*PI*3.55/12+.3*sin(winding)+PI*2*rewind;
  remainingHand.visible=remaining>0||rewind>0;
  remainingHand.rotation.z=-winding-4*PI*rewind;
  clock.visible=chain.group.visible=!r.firstPersonWork||lift>.01;
  if(clock.visible)drapeChain(chain,clock,lean,sway+.003*sin(time*2.6));
}
