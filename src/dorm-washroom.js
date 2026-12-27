import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const half=Math.PI/2,steel=0x788985,brass=0xc19c63,drain=0x233231,porcelain=0xe0e2d6;
const rounded=(w,h,d,r)=>mergeVertices(new RoundedBoxGeometry(w,h,d,1,r));

// All fittings are laid out in local coordinates. +V faces the user. The
// lathed profiles include the inside of the bowl down to the waste outlet.
export function sanitary(p,b,art){
  if(!["toilet","bathroom-sink","shower"].includes(p.kind))return false;
  const {x,z,w,d}=p,angle=Math.atan2(p.dx??0,p.dz??1);
  const W=p.dx?d:w,D=p.dx?w:d,cos=Math.cos(angle),sin=Math.sin(angle);
  function box(u,y,v,a,h,c,mat,color){
    b.box(x+u*cos+v*sin,y,z-u*sin+v*cos,a,h,c,mat,color,angle);
  }
  function part(geo,u,y,v,color,rx=0,rz=0){
    art.part(geo,x+u*cos+v*sin,y,z-u*sin+v*cos,"plain",color,angle,rz,rx);
  }
  function bowl(profile,v,width,depth){
    const points=profile.map(([r,y])=>new T.Vector2(r,y));
    part(new T.LatheGeometry(points,20).scale(width,1,depth),0,0,v,porcelain);
  }
  if(p.kind==="toilet"){
    bowl([[.69,.006],[.71,.05],[.55,.09],[.48,.20],[.87,.26],[1,.35],
      [1,.395],[.94,.408],[.77,.408],[.72,.38],[.61,.3],[.38,.24],[.24,.23]],.075,.216,.267);
    part(new T.CylinderGeometry(.115,.095,.013,16).scale(1,1,1.32),0,.275,.075,0x526969);
    part(new T.TorusGeometry(.18,.028,7,24).scale(1,1.24,.78),0,.431,.078,0xf4f1e2,half);
    part(rounded(.435,.42,.182,.034),0,.625,-.255,porcelain);
    part(rounded(.455,.048,.204,.018),0,.852,-.255,0xf2eee1);
    part(new T.CylinderGeometry(.032,.032,.012,10),.106,.883,-.255,steel);
    box(0,.281,-.192,.218,.338,.22,"plain",porcelain);
    for(const k of [-1,1]){
      box(k*.088,.43,-.144,.063,.034,.079,"plain",steel);
      box(k*.128,.056,.051,.027,.026,.045,"plain",steel);
    }
    box(-.19,.259,-.314,.024,.34,.024,"plain",steel);
    box(-.19,.214,-.31,.083,.041,.048,"plain",brass);
  }else if(p.kind==="bathroom-sink"){
    // Wall hung basin with a trap, splash lip and supported tap. The mirror
    // sits against the tile behind the basin, clear of the water outlet.
    const R=Math.min(W*.48,.365),V=D*.39,back=-D*.45;
    bowl([[.12,.62],[.68,.68],[.97,.775],[1,.84],[.97,.872],[.84,.876],
      [.75,.837],[.63,.753],[.17,.715],[.09,.716]],.037,R,V);
    part(new T.CylinderGeometry(.032,.029,.013,12),0,.719,.037,drain);
    part(new T.CylinderGeometry(.027,.027,.38,10),0,.47,.037,steel);
    box(0,.29,back*.45,.055,.06,-back+.08,"plain",steel);
    for(const k of [-1,1]){
      box(k*R*.62,.682,back*.72,.049,.23,.084,"plain",steel);
      box(k*R*.62,.745,back*.42,.043,.057,D*.54,"plain",steel);
    }
    box(0,.819,back+.05,W*.92,.116,.155,"plain",porcelain);
    part(new T.CylinderGeometry(.025,.035,.159,12),0,.944,back+.094,steel);
    box(0,1.006,back+.168,.045,.04,.183,"plain",0xc3ccc6);
    box(0,.988,back+.247,.045,.047,.042,"plain",steel);
    box(0,1.05,back+.096,.037,.018,.096,"plain",brass);
    box(0,1.576,back-.014,W*.93,.837,.052,"plain",0x435956);
    box(0,1.576,back+.017,W*.86,.774,.019,"mirror",0xe8f3ef);
    box(0,1.147,back+.049,W*.95,.041,.147,"enamel",porcelain);
    box(W*.28,1.197,back+.066,.103,.052,.067,"plain",0xc3a081);
    if(!p.room){
      box(0,2.06,back+.016,W*.95,.087,.125,"plain",steel);
      box(0,2.044,back+.083,W*.81,.047,.031,"plain",porcelain);
      box(-W*.31,1.266,back+.06,.115,.19,.108,"enamel",0x91bab3);
      box(-W*.31,1.375,back+.06,.067,.042,.064,"plain",drain);
    }
  }else{
    box(0,.033,0,W,.065,D,"ceramic",0xaab8b2);
    for(const k of [-1,1]){
      box(k*(W*.48),.071,0,.033,.083,D,"enamel",porcelain);
      box(0,.071,k*D*.48,W,.083,.033,"enamel",porcelain);
    }
    part(new T.CylinderGeometry(.021,.021,1.92,8),0,1.29,-D*.427,steel);
    for(const y of [.371,2.101])box(0,y,-D*.482,.065,.059,.113,"plain",steel);
    box(0,2.24,-D*.28,.042,.045,.27,"plain",steel);
    part(new T.CylinderGeometry(.107,.118,.046,14),0,2.204,-D*.12,steel);
    part(new T.CylinderGeometry(.087,.094,.008,14),0,2.18,-D*.12,drain);
    box(0,1.094,-D*.406,.315,.06,.065,"plain",steel);
    for(const k of [-1,1])part(new T.CylinderGeometry(.041,.041,.06,10),k*.105,1.095,-D*.346,k<0?0x497883:0x96534c,half);
    box(0,.069,0,.15,.009,.15,"plain",drain);
    for(let i=-2;i<=2;i++)box(i*.028,.076,0,.014,.007,.142,"plain",steel);
    box(.223,1.466,-D*.412,.196,.029,.176,"enamel",porcelain);
    box(.228,1.561,-D*.353,.071,.164,.066,"plain",0x608d87);
  }
  return true;
}

// Thin metal cubicles have a visible gap at the feet, an open transom
// and a fixed, inward parked leaf. All vertical pieces use the plan walls.
export function stall(w,b){
  const {x,z,w:width,d}=w;
  if(w.kind==="stall-door"){
    b.box(x,1.104,z,width,1.92,d,"painted",0x54857d);
    for(const k of [-1,1]){
      b.box(x,1.104,z+k*(d/2-.025),width+.012,1.92,.045,"plain",steel);
      b.box(x,1.103+k*.926,z,width+.014,.054,d,"plain",steel);
      b.box(x+k*.055,1.06,z-d*.36,.042,.171,.078,"plain",brass);
      b.box(x+k*.082,1.06,z-d*.312,.037,.038,.159,"plain",steel);
      for(let j=0;j<5;j++)b.box(x+k*.041,.353+j*.054,z,.025,.031,.594,"plain",drain);
      b.box(x,1.12+k*.676,z+d*.465,width+.034,.13,.098,"plain",steel);
    }
    return;
  }
  b.box(x,1.136,z,width,2,d,"painted",0x729b94);
  b.box(x,2.151,z,width+.02,.064,d+.02,"plain",steel);
  b.box(x,.165,z,width+.012,.058,d+.012,"plain",0x475653);
  if(d<width)return;
  const postZ=z+(w.floor===1?1:-1)*(d/2-.054);
  b.box(x,.084,postZ,.086,.169,.086,"plain",steel);
  b.box(x,.021,postZ,.14,.037,.14,"plain",drain);
  b.box(x,1.136,postZ,width+.015,2.01,.115,"plain",0x485855);
}

export function washroom(r,b,art){
  const {x,z,w,d,portal}=r;
  const ground=r.floor===1;
  const box=b.box;
  box(x,.004,z,w-.17,.008,d-.17,"ceramic",0x919f99);
  const liner=(X,Z,width,depth)=>{
    box(X,1.055,Z,width,2.093,depth,"ceramic",0xd4ded6);
    box(X,2.102,Z,width+.007,.056,depth+.007,"plain",0x405953);
    box(X,1.84,Z,width+.01,.089,depth+.01,"ceramic",0x40837e);
    box(X,.075,Z,width+.01,.135,depth+.01,"plain",0x314e4c);
  };
  // The two short runs stop at the actual doorway jambs.
  liner(x,z+(d/2-.097),w-.16,.026);
  liner(x+(w/2-.097),z,.026,d-.16);
  if(ground){
    liner(x,z-(d/2-.097),w-.16,.026);
    for(const k of [-1,1]){
      const span=(d-portal.width)/2-.083;
      liner(x-w/2+.097,z+k*(portal.width+span)/2,.026,span);
    }
    box(14.15,2.155,-7.104,4.348,.075,.122,"plain",steel);
    for(const [i,cx] of [13.1,15.2].entries()){
      box(cx,2.59,-8.878,.769,.445,.064,"enamel",0xadb7b1);
      for(let j=-3;j<=3;j++)box(cx,2.59+.049*j,-8.84,.664,.023,.04,"plain",0x344841);
      const side=i?1:-1;
      box(cx+side*.44,.751,-8.867,.235,.208,.089,"plain",steel);
      art.part(new T.CylinderGeometry(.082,.082,.148,12),cx+side*.44,.716,-8.764,"plain",0xd3cbbb,0,half);
      box(cx+side*.44,.626,-8.696,.126,.103,.01,"plain",0xd3cbbb);
    }
    // Towel dispenser, waste pipe and an inspection board over the existing
    // searchable maintenance cabinet, away from the circulation space.
    box(13.34,1.51,-3.203,.363,.492,.18,"enamel",0xd6d4bf);
    box(13.34,1.33,-3.296,.246,.043,.035,"plain",drain);
    box(13.34,1.267,-3.296,.174,.102,.021,"plain",0xddd6c1);
    box(16.789,.528,-6,.308,1.05,1.22,"enamel",0x939e91);
    box(16.871,1.598,-6,.072,.946,1.214,"painted",0x42625a);
    for(const k of [-1,1]){
      box(16.821,1.594,-6+k*.239,.038,.403,.298,"plain",0xcebfa1);
      for(let j=0;j<5;j++)box(16.794,1.479+j*.054,-6+k*.239,.018,.012,.196,"plain",steel);
    }
    box(16.82,1.79,-6.781,.083,3.491,.083,"plain",steel);
    for(const y of [.37,1.702,2.763])box(16.829,y,-6.781,.157,.061,.133,"plain",brass);
  }else{
    liner(x-w/2+.097,z,.026,d-.16);
    const left=x-w/2+.08,right=x+w/2-.08;
    for(const [a,c] of [[left,portal.x-portal.width/2],[portal.x+portal.width/2,right]])
      liner((a+c)/2,z-d/2+.097,c-a,.026);
  }
  const X=ground?12.89:-12.68,Z=ground?-5.686:14.625;
  box(X,.013,Z,.283,.008,.283,"plain",drain);
  for(let i=-4;i<=4;i++)box(X+i*.029,.019,Z,.014,.005,.261,"plain",steel);
}
