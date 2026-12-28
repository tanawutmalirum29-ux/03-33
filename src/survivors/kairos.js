import * as T from "three";
import {loft,modelPart,pivot} from "./geometry.js";
import {detail} from "./elder-mesh.js";
import {jacket,cuffs} from "./jackets.js";
import {buildWatch} from "./kairos-watch.js";

const {sin,cos,PI}=Math;
const {smoothstep}=T.MathUtils;
const ink=0x112337,facing=0x34576a,teal=0x28747a,brass=0xd7a557,bronze=0x805737;
const ivory=0xe1d4b8,leather=0x523934;

// The coat is cut away above the kneecaps. Each half opens at the front
// and again at the centre back. All layers share the same drape pass.
function coatTails(r,mats){
  const {p}=r;
  const hem=r.hem=pivot(r.pelvis,"coat-hem");
  const b=modelPart(hem,mats),{panel,cord}=detail(b,p,p.hip);
  const rows=[[351,63,44,0],[365,70,48,0],[383,73,50,-1],[403,76,52,-2],
    [428,78,53,-4],[456,82,55,-7],[485,87,57,-10],[510,91,60,-13],[519,92,61,-14]];
  r.hemLength=(rows.at(-1)[0]-p.hip)*p.unit;
  const n=24,last=rows.length-1;
  for(const s of [-1,1]){
    function point(u,i,inset=0){
      const [y,w,d,z]=rows[i],drop=smoothstep(y,361,519);
      const start=.19+.78*drop,end=PI-.025-.115*drop;
      const a=start+(end-start)*u;
      const pleat=(2.4*sin(11*a+.5*drop)+1.2*sin(17*a))*drop;
      const cut=drop*(65*(1-u)**3+21*u**10);
      const shade=.94+.065*cos(11*a+.5*drop)-.09*(1-drop);
      return [s*(w+pleat-inset)*sin(a),y-cut,z+(d+pleat-inset)*cos(a),shade];
    }
    panel(n,last,(u,v,j,i)=>point(u,i),p.shirt,{flip:s<0});
    panel(n,last,(u,v,j,i)=>point(u,i,1.2),0x1d555d,{flip:s>0});
    // Satin return, piped vent and a narrow second stripe above the hem.
    for(const u of [0,1]){
      panel(2,last,(v,t,j,i)=>point(u,i,1.2*v),ink,{flip:(s<0)!==!!u});
      cord(rows.map((row,i)=>point(u,i).slice(0,3)),1.1,brass);
    }
    panel(n,1,(u,v)=>point(u,last-1+v,-.45),facing,{flip:s<0});
    for(const i of [last-1,last]){
      cord(Array.from({length:n+1},(_,j)=>point(j/n,i,-.65).slice(0,3)),i===last?1.2:.65,i===last?ink:brass);
    }
  }
  b.finish();
}

function standCollar(b,p){
  const {panel,cord}=detail(b,p,p.waist);
  // Open and lower both points under the chin, raise the back at the nape.
  const at=(u,v,inset=0)=>{
    const a=.62+(2*PI-1.24)*u;
    return [(36+10*v-inset)*sin(a),157+13*cos(a)+v*(34-7*cos(a)),
      (34+3*v-inset)*cos(a)-3,.94+.06*cos(8*a)];
  };
  panel(32,4,(u,v)=>at(u,v),ink);
  panel(32,4,(u,v)=>at(u,v,2),teal,{flip:true});
  cord(Array.from({length:33},(_,j)=>at(j/32,0,1).slice(0,3)),1.3,brass);
  for(const u of [0,1])cord([0,.5,1].map(v=>at(u,v,1).slice(0,3)),1.3,brass);
}

function fieldJournal(b,at){
  // Exposed page block, leather spine, crossed elastic and a ribbon marker.
  const [x,y,z]=at(32,296,9),angle=.55;
  function layer(dx,dy,dz,w,h,d,c){
    b.box(x+dx*cos(angle)+dz*sin(angle),y+dy,z-dx*sin(angle)+dz*cos(angle),w,h,d,c,angle);
  }
  layer(0,0,0,.081,.114,.019,leather);
  layer(0,.002,.005,.076,.106,.014,ivory);
  layer(0,.001,.014,.082,.114,.005,0x6b4236);
  layer(-.036,0,.012,.009,.116,.015,leather);
  layer(.025,0,.018,.007,.116,.005,ink);
  layer(-.009,-.061,.006,.009,.031,.003,0x9c4232);
  layer(0,-.022,.020,.087,.022,.006,leather);
  layer(0,-.022,.024,.013,.013,.004,brass);
}

function backYoke(r,mats,{b,at,panel,pair}){
  const back=(x,y,h=5)=>at(x,y,h,-1);
  panel([[180,-32,32],[190,-54,54],[205,-63,63],[221,-59,59],[240,-42,42],
    [261,-23,23],[279,-2,2]],ink,3,-1,20);
  pair([[187,31,43],[201,38,62],[219,29,57],[237,18,40],[261,6,20],[273,1,6]],facing,4,-1,9);
  for(const s of [-1,1]){
    const line=[[57,219],[40,237],[20,261],[2,276]];
    b.tube(line.map(([x,y])=>back(s*x,y)),.0028,.0016,brass);
    b.tube([[44,242],[32,275],[25,310],[26,336],[38,363]].map(([x,y])=>back(s*x,y,2)),.003,.002,ink);
    b.tube([[31,241],[27,253],[14,273],[2,287]].map(([x,y])=>back(s*x,y,4)),.0018,.001,bronze);
    b.ball(...back(s*39,217,6),.008,.008,.005,brass);
  }
  // Inlaid hourglass and broken chapter ring; the luminous hand counts
  // down on the wearer's back in third person while the anchor is alive.
  const [x,y,z]=back(0,229,5);
  b.ball(x,y,z,.068,.068,.009,0x122130);
  b.ring(x,y,z-.005,.065,.0034,bronze);
  b.ring(x,y,z-.009,.050,.0016,brass);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    b.box(x+.057*sin(a),y+.057*cos(a),z-.01,.004,i%3===0?.024:.009,.004,brass,0,-a);
  }
  for(const s of [-1,1]){
    b.tube([[s*.025,.034],[s*.019,.021],[0,0],[-s*.019,-.021],[-s*.025,-.034]]
      .map(([dx,dy])=>[x+dx,y+dy,z-.011]),.003,.002,ivory);
    b.box(x,y+s*.034,z-.011,.057,.005,.005,brass);
    b.part(new T.ConeGeometry(.016,.022,5),x,y+s*.016,z-.011,0x5bb6b5,0,s>0?PI:0);
  }
  const hand=pivot(r.spine,"kairos-remaining",x,y,z-.017,T.Group),h=modelPart(hand,mats);
  h.part(new T.TorusGeometry(.064,.0028,5,32,PI*1.53),0,0,0,0x54cbd9,0,0,0,"neon");
  h.box(0,.049,0,.005,.051,.004,0xa7fcfa,0,0,0,"neon");
  h.ball(0,0,0,.007,.007,.004,0x92e6eb,0,0,0,"neon");
  h.finish();
  return hand;
}

export function kairosGear(r,mats){
  const {p}=r,coat=jacket(r,mats),{b,at,panel,pair}=coat;
  standCollar(b,p);
  panel([[175,-15,15],[192,-23,23],[224,-22,22],[254,-17,17],[290,-10,10]],ivory,2,1,8);
  panel([[202,-19,19],[225,-20,20],[265,-19,19],[310,-18,18],[338,-14,14],[352,-1,1]],ink,3,1,10);
  // Pleated ascot, asymmetric overlap and a cut stone at the knot.
  pair([[176,1,16],[191,0,18],[207,2,13],[223,0,6]],0xc1b69f,4,1,5);
  panel([[180,-13,13],[192,-7,7],[219,-10,11],[235,-4,6],[247,2,3]],teal,6,1,6);
  b.ball(...at(0,193,7),.021,.017,.011,brass);
  b.part(new T.SphereGeometry(.014,4,2),...at(0,193,10),0x72ccd2);
  const lapel=[[175,19,29],[189,19,43],[197,20,36],[201,21,48],[217,17,36],[243,10,25],[271,2,10],[282,1,3]];
  pair(lapel,facing,5,1,8);
  for(const side of [-1,1]){
    b.tube(lapel.map(([y,x])=>at(side*x,y,6)),.0027,.0016,brass);
    b.tube(lapel.map(([y,,x])=>at(side*x,y,5)),.003,.0016,ink);
    for(const y of [286,303,320])b.ball(...at(side*10,y,5),.0056,.0056,.0044,brass);
    b.tube([[16,352],[21,360],[25,370]].map(([x,y])=>at(side*x,y,3)),.003,.003,bronze);
  }
  const remainingHand=backYoke(r,mats,coat);
  loft(b,p,[[326,54,39],[329,56,41],[340,60,44],[344,60,43]],p.waist,leather,{steps:24});
  for(const s of [-1,1]){
    b.box(s*.026,(p.waist-335)*p.unit,.122,.006,.043,.009,brass);
    b.box(0,(p.waist-335)*p.unit+s*.018,.122,.055,.006,.009,brass);
    b.ball(...at(s*19,335,5,-1),.007,.007,.005,brass);
  }
  panel([[328,-28,28],[336,-26,26],[342,-29,29]],0x674035,4,-1,12);
  fieldJournal(b,at);
  const clip=at(-39,302,6);
  b.ring(...clip,.009,.0026,brass,-.68);
  b.finish();
  r.timepiece=buildWatch(r,mats,at(-24,260,11),clip,remainingHand);
  coatTails(r,mats);
  cuffs(r,mats,ink,brass);
  for(const {elbow,knee,side} of r.limbs){
    const sleeve=modelPart(elbow,mats);
    loft(sleeve,p,[[353,14.7,16],[357,14.6,16],[365,14,15]],p.elbow,facing,{steps:14});
    for(const y of [358,375])sleeve.ball(side*.037,(p.elbow-y)*p.unit,0,.005,.006,.006,brass);
    sleeve.finish();
    // Tall gaiters taper below the knee into the existing articulated boot.
    const boot=modelPart(knee,mats);
    loft(boot,p,[[595,25,28,-3],[606,25,28,-3],[637,23,25,-2],[661,21,24,-1],[681,23,25],[690,21,23]],
      p.knee,0x382b2b,{steps:14,fold:.019});
    for(const y of [601,670]){
      const w=y===601?26:23;
      loft(boot,p,[[y-4,w,w+3,-2],[y+4,w,w+3,-2]],p.knee,leather,{steps:12});
      boot.box(side*w*p.unit,(p.knee-y)*p.unit,0,.008,.016,.023,brass);
    }
    boot.finish();
  }
}
