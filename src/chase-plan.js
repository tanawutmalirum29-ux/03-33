// One placement file per map feeds the published plans, host and renderer.
// Six-digit interaction IDs are disjoint from the round's Roman skill IDs.
import dorm from "../docs/design/dorm-chase/placements.json" with {type:"json"};
import hospital from "../docs/design/hospital-chase/placements.json" with {type:"json"};
import {ARENA,scopeName} from "./map-scope.js";

export const DROP_SECONDS=dorm.rules.survivorPalletDropSeconds;
const layouts=new Map();
const empty={windows:[],pallets:[]};
export const bedShifts=new Map(dorm.windows.filter(w=>w.bedMove).map(w=>[w.bedMove.room,w.bedMove.toZ]));

function obstacle(q,plan,pallet){
 const {x,z,axis,floor,hinge}=q;
 const width=pallet?q.width:1.25,dx=axis==="x"?width/2:0,dz=axis==="z"?width/2:0;
 const id=(plan===hospital?800000:700000)+(pallet?100:0)+Number(q.id.slice(-2));
 return Object.freeze({id,code:q.id,floor,x,z,axis,width,ax:x-dx,az:z-dz,bx:x+dx,bz:z+dz,
   landing:plan.rules.landingOffset,...(pallet?{pallet:true,hinge}:{window:true,sill:q.kind==="broken"?.65:.85})});
}
for(const plan of [dorm,hospital]){
 for(const [key,pallet] of [["windows",false],["pallets",true]]){
  for(const q of plan[key]){
   const w=obstacle(q,plan,pallet);
   for(const profile of q.profiles){
    const k=profile+":"+q.floor;
    if(!layouts.has(k))layouts.set(k,{windows:[],pallets:[]});
    layouts.get(k)[key].push(w);
   }
  }
 }
}
export const chaseFloor=(scope,floor)=>layouts.get((scope?.profileId===ARENA?"compact":scopeName(scope))+":"+floor)??empty;
export const chaseAt=(game,floor)=>(floor>=10?game?.hospital:game?.dorm)?chaseFloor(game.hospital??game.dorm,floor):empty;

// Replace only the authored span with a low sill. Body collision still sees
// the entire wall. A validated vault can ignore just its own sill.
export function chaseShell(walls,scope,floor){
 let parts=walls;
 for(const q of chaseFloor(scope,floor).windows){
  const u=q.axis,v=u==="x"?"z":"x",span=u==="x"?"w":"d";
  const start=q[u]-q.width/2,end=q[u]+q.width/2;
  parts=parts.flatMap(w=>{
   if(w.cos!=null||w.shutter||w.edge||w.cover||w.window||w.chase||Math.abs(w[v]-q[v])>.005)return [w];
   const a=w[u]-w[span]/2,b=w[u]+w[span]/2;
   if(a>start+.002||b<end-.002)return [w];
   const pieces=[{...w,[u]:q[u],[span]:q.width,chase:q}];
   if(start-a>.002)pieces.push({...w,[u]:(a+start)/2,[span]:start-a});
   if(b-end>.002)pieces.push({...w,[u]:(b+end)/2,[span]:b-end});
   return pieces;
  });
 }
 return parts;
}
