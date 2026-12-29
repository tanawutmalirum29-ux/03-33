import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {BLOOD_TRAIL,bloodMarksFor,tickBloodTrails} from "../src/blood-trail.js";
import {clear,sight} from "../src/floor.js";
import {HUMAN_WALK} from "../src/movement-speeds.js";
const dt=.025,idle={yaw:0,pitch:0,forward:0,right:0,light:false,run:false};
const tick=(g,n,control={})=>{for(let i=0;i<n;i++)step(g,Object.fromEntries(Object.entries(control).map(([k,v])=>[k,{...idle,...v}])),dt);};
function fixture(dual=false){
 const g=newGame(dual?[0,1,2,3]:[0,1,2],{dormV2:dual,ghostSlot:2,secondGhost:dual?{slot:3,type:"blackout"}:null,rescuePilot:true});
 const p=g.players[0],q=g.players[1];
 Object.assign(p,{x:dual?8:0,z:-4,floor:dual?2:3,lives:1,hits:1,shield:0});
 Object.assign(q,{x:p.x,z:p.z+1,floor:p.floor});
 Object.assign(g.ghost,{x:p.x,z:p.z+2,floor:p.floor,wakeRemaining:500});
 if(g.partner)Object.assign(g.partner,{x:p.x,z:p.z+2,floor:3,wakeRemaining:500});
 return {g,p,q};
}
test("actual wounded movement paints a distance-limited fading 10m trail, healthy movement paints none",()=>{
 const {g,p,q}=fixture();
 p.lives=2;p.hits=0;tick(g,15,{0:{forward:1}});assert.equal(bloodMarksFor(g,p).length,0);
 p.lives=1;p.hits=1;const startZ=p.z;tick(g,Math.ceil(10.6/(HUMAN_WALK*dt)),{0:{forward:1,run:true}});
 assert(Math.abs(p.z-startZ)>10,"walk long enough to measure the actual 10m limit");
 const marks=bloodMarksFor(g,p);
 assert(marks.length>=10&&marks.length<=BLOOD_TRAIL.limit);
 assert(marks.every(m=>m.floor===p.floor&&Math.hypot(m.x-p.x,m.z-p.z)<=BLOOD_TRAIL.path+.02));
 const ordered=marks.slice().sort((a,b)=>a.z-b.z);
 assert(ordered[0].alpha>ordered.at(-1).alpha);
 assert(Object.keys(ordered[0]).sort().join(",")==="alpha,floor,id,size,x,z");
 assert.equal(g.bloodMarks,undefined,"no owner list or public state on host");
 assert(BLOOD_TRAIL.path===10);
 const oldestDistance=Math.max(...marks.map(m=>Math.hypot(m.x-p.x,m.z-p.z)));
 assert(oldestDistance>=9.3&&oldestDistance<=10.02,"actual oldest mark distance "+oldestDistance);
 assert.equal(BLOOD_TRAIL.limit,16);
 // Actual turn and return: cumulative travelled path, not a 10m radius
 // retaining old blood after a player walks back over it.
 const old=new Set(marks.map(m=>m.id));
 tick(g,90,{0:{forward:-1,run:true}});
 const recent=bloodMarksFor(g,p);assert(recent.length<=BLOOD_TRAIL.limit);
 assert(recent.filter(m=>old.has(m.id)).length<marks.length/2);
});
test("standing wounded actor refreshes one small pool; hiding/escape/death never generate new marks",()=>{
 const {g,p,q}=fixture();
 tick(g,1);const first=bloodMarksFor(g,q)[0];assert(first);
 tick(g,Math.ceil(30/dt));const pool=bloodMarksFor(g,q);
 assert.equal(pool.length,1);assert.equal(pool[0].id,first.id);assert(pool[0].size<=BLOOD_TRAIL.maxSize);
 // Fixture sets hidden state and distant legal point to verify no hidden
 // actor coordinate can produce evidence. Old physical stain fades.
 p.hidden=303;p.z=-10;tick(g,20);
 assert(bloodMarksFor(g,q).every(m=>m.id===first.id));
 p.hidden=0;p.escaped=true;tick(g,50);
 assert(bloodMarksFor(g,q).every(m=>m.id===first.id));
 p.escaped=false;p.eliminated=true;tick(g,Math.ceil(13/dt));
 assert.equal(bloodMarksFor(g,q).length,0);
});
test("downed crawl uses the host movement path, a stationary helper stays healthy and makes no blood",()=>{
 const {g,p,q}=fixture();
 p.downed={remaining:12,at:{x:p.x,z:p.z,floor:p.floor},helper:null,progress:0};
 const old=p.z;
 tick(g,80,{0:{forward:1}});
 assert(p.z<old-BLOOD_TRAIL.spacing);const marks=bloodMarksFor(g,q);assert(marks.length>=2);
 assert(marks.every(m=>m.floor===p.floor&&m.z<q.z));
});
test("both hunter recipients receive only visible same-floor anonymous marks, not a hidden current owner",()=>{
 const {g,p,q}=fixture(true);
 tick(g,10,{0:{forward:1}});
 let first=stateFor(g,2),second=stateFor(g,3);
 assert(first.bloodMarks?.length>0);assert.equal(second.bloodMarks,undefined);
 assert.deepEqual(first.bloodMarks,bloodMarksFor(g,g.ghost));
 Object.assign(g.partner,{x:g.ghost.x,z:g.ghost.z,floor:g.ghost.floor});
 second=stateFor(g,3);assert.deepEqual(second.bloodMarks,first.bloodMarks);
 assert.equal(second.ghost.slot,3);
 // Hidden actor moves elsewhere in the fixture; old mark remains
 // visible independently, but no owner identity/position appears.
 const oldIds=first.bloodMarks.map(m=>m.id);
 p.hidden=203;p.x=-8;p.z=8;
 tick(g,20);first=stateFor(g,2);
 assert.deepEqual(first.players[0],{hidden:true});
 assert(first.bloodMarks.every(m=>oldIds.includes(m.id)));
 // Geometrically valid but wall-separated viewer (actual V2 wall).
 const h=g.ghost;
 Object.assign(p,{hidden:0,x:-12,z:-6.75,floor:2});Object.assign(h,{x:-13.25,z:-6.75,floor:2});
 assert(clear(p.x,p.z,2,true,true,g));assert(clear(h.x,h.z,2,true,true,g));assert(!sight(h,p,g));
 tick(g,1);
 assert.deepEqual(stateFor(g,2).players[0],{obscured:true});
 assert(!stateFor(g,2).bloodMarks?.some(m=>Math.hypot(m.x-p.x,m.z-p.z)<.2));
 // A disconnect retains existing physical stains only until expiry.
 removePlayer(g,0);tick(g,Math.ceil(13/dt));assert.equal(stateFor(g,2).bloodMarks,undefined);
});
test("large jumps and floor changes never paint a connecting line; clock and state stay host local",()=>{
 const {g,p,q}=fixture(true);
 tickBloodTrails(g,.025);
 p.z=-10;tickBloodTrails(g,.025);
 const m=bloodMarksFor(g,p);assert(m.some(mark=>Math.abs(mark.z+10)<.02));
 // Older physical endpoint can persist with the now-longer range,
 // but a discontinuous move must never paint intervening blood.
 assert(m.every(mark=>Math.abs(mark.z+10)<.02||Math.abs(mark.z+4)<.02));
 p.floor=3;tickBloodTrails(g,.025);
 assert(bloodMarksFor(g,p).every(mark=>mark.floor===3));
 const other=newGame([0,1],{ghostSlot:1,dormV2:true});
 assert.equal(bloodMarksFor(other,other.players[0]).length,0);
});
test("heartbeat snapshots expose only self or same-floor visible teammate, hunter unseen actor stays obscured",()=>{
 const {g,p,q}=fixture(true);
 Object.assign(g.ghost,{active:true,wakeRemaining:0,x:p.x,z:p.z+2,floor:p.floor});
 tick(g,5);
 assert(p.heartbeat>0);assert(Number.isFinite(stateFor(g,0).players[0].heartbeatPhase));
 assert(Number.isFinite(stateFor(g,1).players[0].heartbeat));
 q.floor=3;
 assert.equal(stateFor(g,1).players[0].heartbeat,undefined);
 assert.deepEqual(stateFor(g,3).players[0],{obscured:true});
});
test("bloodhound extends only actual visible blood age and never its path or owner information",async()=>{
 const {bloodTrailTTL}=await import("../src/blood-trail.js");
 const {bloodTrailChoice}=await import("../src/bot-patrol.js");
 const g=newGame([0,1],{map:"hospital",ghostSlot:1,ghostMinorPerks:["bloodhound"],spawnRandom:()=>.5});
 const p=g.players[0],h=g.ghost;
 Object.assign(p,{x:-3,z:0,floor:11,lives:1,hits:1,hidden:0});
 Object.assign(h,{x:-6,z:0,floor:11,active:true,delay:0,stun:0,hidden:0});
 assert(sight(p,h,g));
 tickBloodTrails(g,.1);assert(Math.abs(bloodTrailTTL(h)-14.4)<1e-9);
 const marks=bloodMarksFor(g,h);assert.equal(marks.length,1);assert.equal(marks[0].x,-3);
 // Move the wounded actor elsewhere unseen; the prior mark is independent.
 Object.assign(p,{x:15,z:35,hidden:1});tickBloodTrails(g,12.2);
 assert.equal(bloodMarksFor(g,h).length,1);
 const mark=bloodMarksFor(g,h)[0];assert.equal(mark.x,-3);assert.equal(mark.z,0);
 assert.deepEqual(Object.keys(mark).sort(),["alpha","floor","id","size","x","z"]);
 const choice=bloodTrailChoice(g,h,()=>true);assert.deepEqual(choice,{x:-3,z:0,floor:11});
 assert.equal(bloodTrailChoice(g,h),null,"same physical mark is not selected repeatedly");
 h.worldId=1;assert.equal(bloodTrailChoice(g,h),null);h.worldId=0;
 h.minorPerks=[];assert.equal(bloodTrailTTL(h),12);assert.equal(bloodMarksFor(g,h).length,0);
 h.minorPerks=["bloodhound"];tickBloodTrails(g,2.3);assert.equal(bloodMarksFor(g,h).length,0);
 assert.equal(BLOOD_TRAIL.path,10);assert.equal(BLOOD_TRAIL.limit,16);
});
