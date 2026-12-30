import * as T from "three";
import {breakBeat} from "./break-pose.js";
import {boxBatch} from "./box-batch.js";
import {PALLET,ROMAN_WALL as R,palletSideTilt} from "./roman-wall-geometry.js";
import {DROP_SECONDS} from "./chase-plan.js";

const iron=0x35403d,bolt=0xb9b7a6,ochre=0xefad44,ink=0x292d2d,cyan=0x77ddd3;

// Build the plaster returns and hardware in the floor's existing batches.
// Local X follows the opening; both approaches get the same grip marks.
export function buildOpening(box,w,height,hospital){
 const q=w.chase,side=q.axis==="z",thick=side?w.w:w.d,half=q.width/2;
 const {sill}=q,lintel=2.55,broken=sill<.8;
 const trim=broken?0x605752:hospital?0x397575:0x805643;
 const plaster=hospital?0xc6d5cc:broken?0x9a8780:0xdad2b8;
 const put=(u,y,v,a,h,d,color,tilt=0,mat="plain")=>
  box(w.x+(side?-v:u),y,w.z+(side?u:v),a,h,d,mat,color,side?-Math.PI/2:0,tilt);
 put(0,sill/2,0,q.width,sill,thick,plaster,0,"wall");
 put(0,(lintel+height)/2,0,q.width,height-lintel,thick,plaster,0,"wall");
 put(0,sill-.035,0,q.width+.065,.07,thick+.132,trim);
 put(0,lintel+.035,0,q.width+.075,.07,thick+.042,trim);
 for(const k of [-1,1]){
  if(broken){
   // Chipped concrete, jagged masonry and exposed short rebar ends.
   for(let i=0;i<8;i++){
    const span=.046+.052*Math.sin(i*7.1+k)**2;
    put(k*(half-.012),sill+.1+i*.238,0,span,.145,thick+.014,i%3?0x827669:0x975c44,k*.17*(i%3-1));
   }
   for(const i of [0,1])put(k*(half-.069),lintel-.11-i*.12,0,.17,.022,.024,0x763d2a,k*.62);
  }else{
   put(k*half,(sill+lintel)/2,0,.069,lintel-sill,thick+.05,trim);
   put(k*(half-.033),(sill+lintel)/2,0,.022,lintel-sill,thick-.02,iron);
  }
  for(const face of [-1,1]){
   const rim=face*(thick/2+.07);
   put(k*.35,sill-.028,rim,.23,.056,.014,cyan);
   for(const dx of [-.074,.074])put(k*.35+dx,sill-.028,rim*1.035,.018,.049,.014,iron,.32);
   // Painted upward chevron below the handhold.
   put(k*.068,sill-.213,face*(thick/2+.005),.173,.036,.01,cyan,-k*.62);
   put(k*.46,sill-.126,face*(thick/2+.018),.045,.13,.05,iron);
   put(k*.46,sill-.163,face*(thick/2+.048),.019,.019,.014,bolt,.785);
  }
 }
}

// The upright panel pivots out from its jamb onto one low edge.
// Its outer corners project to the same depth used for impact and collision.
export function foldingPallet(w,materials){
 const root=new T.Group(),mount=boxBatch(root,materials);
 const side=w.hinge==="positive"?-1:1;
 const clinic=w.floor>=10,paint=clinic?0x417875:0x864a32;
 // The fallen deck is a broad walkable TOP surface (local XZ).
 // Roll around the forward axis to slope the long left/right edge, never
 // pitch the face forward/back. Keep the physical 90cm depth and
 // maximum 1.05m vault obstacle height exactly as before.
 const {depth,thickness}=PALLET,tilt=palletSideTilt(w.width),cos=Math.cos(tilt),sin=Math.sin(tilt);
 const width=w.width-.10,span=(width-thickness*sin)/cos,breadth=depth,anchor=-side*width/2;
 const rise=span*sin+thickness*cos,center=R.height-rise/2,low=R.height-rise,high=R.height-thickness*cos;
 root.name="pallet:"+w.code;
 // Low steel shoes keep the lane clear before release and after a break.
 for(const x of [anchor,-anchor]){
  mount.box(x,.04,0,.104,.08,depth,"plain",iron);
  for(const sign of [-1,1]){
   mount.box(x,.056,sign*(depth/2-.0575),.121,.11,.115,"plain",paint);
   mount.box(x,.11,sign*(depth/2-.0575),.041,.01,.045,"plain",bolt,Math.PI/4);
  }
 }
 mount.finish();
 const hinge=new T.Group(),deck=new T.Group(),{box,finish}=boxBatch(deck,materials);
 hinge.name="pallet-hinge";deck.name="pallet-deck";
 hinge.position.set(anchor,center,0);deck.position.x=-anchor/cos;
 root.add(hinge);hinge.add(deck);
 const half=thickness/2,pitch=breadth/6;
 const colors=[0xa66b3e,0xd8a86f,0xbc8352,0xe2b982,0xbc8855,0x9b633e];
 for(let i=0;i<6;i++){
  const z=(i-2.5)*pitch;
  box(0,.009,z,span,.066,pitch-.008,"wood",colors[i]);
  for(const sign of [-1,1]){
   const x=sign*(span/2-.13);
   box(x,half-.004,z,.026,.008,.026,"plain",bolt,Math.PI/4);
   box(sign*(span/2-.26),.043,z,.085,.003,pitch-.008,"plain",paint);
  }
 }
 for(const sign of [-1,1]){
  const x=sign*(span/2-.13);
  box(x,.045,0,.086,.006,breadth,"plain",iron);
  box(x,-.037,0,.10,.026,breadth,"wood",0x805330);
  box(0,0,sign*(breadth/2-.016),span,.1,.032,"plain",iron);
 }
 const brace=span-.42;
 box(0,-.037,0,Math.hypot(brace,breadth-.14),.026,.10,"wood",0x815635,Math.atan2(breadth-.14,brace));
 box(0,.044,0,.60,.004,.18,"plain",ochre);
 for(let j=-2;j<=2;j++)box(j*.105,.048,0,.046,.004,.167,"plain",ink,-.5);
 finish();
 // Split along the grain on confirmation. Instance the fragments once
 // and reuse them for the fall, bounce and settled remains.
 const debris=new T.Group(),pieces=boxBatch(debris,materials),shards=[];
 for(let i=0;i<12;i++){
  const strip=i%3,j=Math.floor(i/3),x=span*((j+.5)/4-.5);
  const start=strip===2?R.height-.035:strip===1?center:.16;
  const end=.024+strip*.018;
  const speed=.42+.52*Math.sin(i*3.76)**2;
  const flight=(speed+Math.sqrt(speed*speed+19.62*(start-end)))/9.81;
  const width=(w.width-.10)*(.20+.027*Math.sin(i*7));
  shards.push({x,start,end,speed,flight,width,spin:i*4.71,z:(1-strip)*.035,depth:.39*Math.cos(i*5)});
  pieces.box(0,0,0,width,.038,.092,"wood",i%2?0x886443:0xbd945f);
 }
 pieces.finish();root.add(debris);
 const batch=debris.children[0],piece=new T.Object3D();
 batch.frustumCulled=false;
 function scatter(elapsed){
  for(const [i,s] of shards.entries()){
   const t=Math.min(elapsed,s.flight),u=t/s.flight;
   const bounce=T.MathUtils.clamp((elapsed-s.flight)/.18,0,1);
   const lift=4*bounce*(1-bounce);
   const y=Math.max(s.end,s.start+s.speed*t-4.905*t*t)+.049*lift;
   piece.position.set(s.x+.054*Math.sin(i)*u,y,s.z*(1-u)+s.depth*u+.066*Math.sin(Math.PI*u+i)*u*(1-u));
   piece.rotation.set((1-u)*tilt+lift*.19,s.spin*.12*u,.38*Math.sin(i*5)*Math.sin(u*Math.PI));
   // setMatrixAt replaces the dimensions supplied to boxBatch too.
   piece.scale.set(s.width,.038,.092);
   piece.updateMatrix();batch.setMatrixAt(i,piece.matrix);
  }
  batch.instanceMatrix.needsUpdate=true;
 }
 // Chips appear at the local point of impact, independent of the final
 // collapse. An interrupted swing cannot leave a broken pallet behind.
 const chips=new T.Group(),splinters=boxBatch(chips,materials);
 const chipLength=i=>.035+.023*(i%3);
 for(let i=0;i<7;i++)splinters.box(0,0,0,.008,chipLength(i),.009,"wood",i%2?0xd7a873:0xffdb9b);
 splinters.finish();root.add(chips);
 const flecks=chips.children[0];flecks.frustumCulled=false;
 // Fold-out supports sit at the two outer ends of the deck, and rise
 // under it as the top surface comes down. They stay within 90cm depth.
 const supports=new T.Group(),feet=boxBatch(supports,materials);
 for(const direction of [side]){
  const height=high;
  const x=direction*(width/2-.075);
  for(const z of [-depth*.34,depth*.34]){
   feet.box(x,height/2,z,.105,height,.105,"plain",iron);
   feet.box(x,height-.012,z,.16,.024,.14,"plain",paint);
  }
 }
 feet.finish();root.add(supports);
 function chipBurst(hunter,beat,face){
  chips.visible=!!beat&&beat.age>=0&&beat.age<.12;
  if(!chips.visible)return;
  const u=beat.age/.12;
  const along=w.axis==="x"?hunter.x-w.x:hunter.z-w.z;
  const x=T.MathUtils.clamp(along,-span*.45,span*.45);
  const height=center-face*breadth*sin*.46;
  for(let i=0;i<flecks.count;i++){
   const a=2.38*i+beat.index;
   piece.position.set(x+.32*u*Math.cos(a),height+u*(.20+.22*Math.sin(a))-.44*u*u,
     face*(depth/2+(.21+.11*Math.cos(i*5))*u));
   piece.rotation.set(4*u+a,a+u*3,a-u*5);
   piece.scale.set(.008,chipLength(i),.009).multiplyScalar(1-u*u);
   piece.updateMatrix();flecks.setMatrixAt(i,piece.matrix);
  }
  flecks.instanceMatrix.needsUpdate=true;
 }
 let wasDown=false,clock=1,dimension=null;
 scatter(1);
 root.userData.sync=(state,hunter,dt=0,worldId=0)=>{
  const progress=state?1-(state.remaining||0)/DROP_SECONDS:0;
  const broken=!!state?.broken,down=!!state&&!broken&&!state.remaining;
  const beat=down&&hunter?breakBeat(hunter):null,shock=beat?.shock||0;
  const face=hunter&&(w.axis==="x"?hunter.z-w.z:w.x-hunter.x)>0?-1:1;
  chipBurst(hunter,beat,face);
  if(broken){
   // Do not replay a break on a late join or photo-world transition.
   if(dimension!==worldId||!debris.visible)clock=dimension===worldId&&wasDown?0:1;
   if(clock<1||!debris.visible||dimension!==worldId){
    clock=Math.min(1,clock+dt);scatter(clock);
   }
  }
  dimension=worldId;wasDown=down;debris.visible=broken;
  hinge.visible=!broken;
  const fallen=progress*progress;
  // Keep the low corner on its shoe during the swing, including when
  // replaying a partially dropped board from a network snapshot.
  hinge.rotation.z=side*((Math.PI/2-.045)*(1-fallen)+tilt*fallen)-side*shock*.026;
  hinge.rotation.y=-side*face*shock*.031;
  // Flat top in local XZ, rotated sideways by the hinge. The player
  // sees the wooden walking surface, not a vertical panel.
  deck.rotation.x=0;
  const angle=hinge.rotation.z,halfRise=(span*Math.abs(Math.sin(angle))+thickness*Math.abs(Math.cos(angle)))/2;
  const bottom=.035+(low-.035)*fallen;
  hinge.position.y=bottom+halfRise-Math.sin(angle)*deck.position.x;
  supports.visible=!broken&&progress>.72;
  supports.scale.y=T.MathUtils.clamp((progress-.72)/.28,0,1);
 };
 root.userData.sync(null);
 return root;
}
