import * as T from "three";
import {boxBatch} from "./box-batch.js";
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

// Three offset rails swing about separate pins. Upright, they nest
// against the jamb. Lowered, they form one rigid, waist-high barricade.
export function foldingPallet(w,materials){
 const root=new T.Group(),mount=boxBatch(root,materials),arms=[];
 const side=w.hinge==="positive"?-1:1,span=w.width-.10,anchor=-side*span/2;
 const clinic=w.floor>=10,paint=clinic?0x417875:0x864a32;
 root.name="pallet:"+w.code;
 for(const x of [anchor,-anchor]){
  mount.box(x,.55,0,.079,1.10,.174,"plain",iron);
  mount.box(x,.055,0,.122,.11,.204,"plain",ink);
  for(const y of [.24,.60,.96]){
   mount.box(x,y,0,.126,.147,.196,"plain",paint);
   mount.box(x,y,0,.066,.066,.214,"plain",bolt,0,Math.PI/4);
   mount.box(x,y,0,.035,.035,.222,"plain",ink);
  }
  mount.box(x,1.067,0,.105,.048,.2,"plain",ochre);
 }
 mount.finish();
 for(let i=0;i<3;i++){
  const rail=new T.Group(),{box,finish}=boxBatch(rail,materials);
  rail.position.set(anchor,.24+.36*i,(i-1)*.061);
  const mid=side*span/2;
  box(mid,0,0,.18,span,.041,"wood",[0xaf8053,0xc59462,0xe6b978][i],0,Math.PI/2);
  for(const k of [-1,1]){
   const band=mid+k*(span/2-.15);
   box(band,0,0,.084,.187,.048,"plain",iron);
   for(const y of [-.056,.056])box(band,y,0,.027,.027,.058,"plain",bolt,0,.785);
   box(mid+k*span*.26,.05,0,.124,.04,.044,"plain",paint);
  }
  box(mid,0,0,.45,.136,.045,"plain",ochre);
  for(let j=-2;j<=2;j++)box(mid+j*.085,0,0,.039,.129,.05,"plain",ink,0,-.45);
  finish();arms.push(rail);root.add(rail);
 }
 const debris=new T.Group(),pieces=boxBatch(debris,materials);
 for(let i=0;i<9;i++){
  const x=span*(i/9-.46);
  pieces.box(x,.024+i%3*.019,.18*Math.cos(i*5),.23+i%3*.062,.038,.092,"wood",i%2?0x886443:0xbd945f,i*.78);
 }
 pieces.finish();root.add(debris);
 root.userData.sync=state=>{
  const progress=state?1-(state.remaining||0)/DROP_SECONDS:0;
  debris.visible=!!state?.broken;
  for(const rail of arms){
   rail.visible=!debris.visible;
   rail.rotation.z=side*Math.PI/2*(1-progress*progress);
  }
 };
 return root;
}
