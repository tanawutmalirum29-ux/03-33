// Staged opportunities, not matches. Position actors or prepare a task here,
// then let only the ordinary bot controllers and host decide what to do.
// Run node scripts/check-role-skills.mjs [role] [map] [variant] [level].
import assert from "node:assert/strict";
import {jobs,ghosts} from "../src/abilities.js";
import {createBotArena} from "../src/bot-arena.js";
import {step,RULES} from "../src/game.js";
import {clear,sight,distance} from "../src/floor.js";
import {scoreSnapshot} from "../src/score-system.js";
import {FIRST_AID,takeMedkitCache} from "../src/first-aid.js";
import {target} from "../src/dorm-quests.js";
import {hospitalEscapePlans,hospitalDependencyTasks,chapters} from "../src/hospital.js";
import {completeCaseFixture,completePrereqFixture} from "../test/hospital-case-fixture.js";
import {exitOpeningState,exitIsOpen} from "../src/exit-opening.js";
import {linkStation} from "../src/task-link-stations.js";
import {taskLinkView} from "../src/task-link.js";
import {kairosView} from "../src/kairos.js";
import {magicianDecoyEntries,magicianInvisible} from "../src/magician.js";
import {osmanState,cameraControl,resetOsmanCooldown} from "../src/osman-world.js";
import {cursedDollStatus,cursedDollsFor,tickCursedDolls} from "../src/cursed-doll.js";
import {isCloaked} from "../src/ghost-powers.js";

const dt=.025,roles=[...Object.keys(jobs),...Object.keys(ghosts)];
const [only,place,variant,difficulty]=process.argv.slice(2);
assert(!only||only==="all"||roles.includes(only),"Unknown role");
assert(!place||["dorm","hospital"].includes(place),"Unknown map");
assert(variant==null||/^[0-3]$/.test(variant),"Unknown variant");
assert(!difficulty||["expert","hard"].includes(difficulty),"Unknown level");
const park=(p,at)=>Object.assign(p,{x:at.x,z:at.z,floor:at.floor});
const poses={dorm:{floor:1,x:-5,z:-19},hospital:{floor:11,x:-6,z:0}};
const strips={dorm:{floor:1,x:-28,z:-23.5},hospital:{floor:11,x:-5,z:-19.9}};
function opportunity(map,role,k,level){
 const seed=72031+roles.indexOf(role)*10+k+(map==="hospital"?500:0);
 let s=seed;
 Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
 const hunter=Object.hasOwn(ghosts,role),support=["medic","engineer","psychologist","electrician"].includes(role);
 const job=hunter?["medic","runner","blind","electrician"][k]:role;
 const type=hunter?role:["warden","doll","blackout","shadow"][k];
 const needAlly=["medic","psychologist"].includes(job);
 const g=createBotArena({map,mapScope:"full",survivorCount:needAlly?2:1,hunterCount:1,
  survivorsLevel:hunter?"hard":level,huntersLevel:hunter?level:"hard",
  survivors:[{role:job,perk:"composure"},{role:"runner",perk:"composure"}],hunters:[{role:type,perk:"silent"}]});
 const p=g.players[0],q=g.players[1],h=g.ghost;
 const at=role==="shadow"?strips[map]:poses[map],gap=(role==="shadow"?[4,4.3,4.6,5]:[2.8,3.4,4,4.6])[k];
 Object.assign(h,at,{yaw:Math.PI/2,active:true,wakeRemaining:0,delay:0,skillLock:0});
 Object.assign(p,at,{x:at.x+gap,yaw:-Math.PI/2,shield:0});
 // Remove starting items for pure profession tests. Keep the ordinary
 // ward only for the passive stun-recovery trial.
 if(role!=="doll")p.items=[];
 let id,limit=5,marker,trigger=false,success=false,castAt,successAt,firstHit,stun,firstLink,activated=false;
 if(support||role==="osman"||role==="cursedDoll"){
   const far=map==="dorm"?{floor:2,x:0,z:12.8}:{floor:12,x:0,z:0};
   park(support?h:p,far);
 }
 if(q)Object.assign(q,{floor:p.floor,x:p.x-.4,z:p.z,yaw:0,shield:0,items:[]});
 if(role==="medic"){
   (k%2?q:p).lives=1;
   assert(takeMedkitCache(g,p,g.firstAid.points[0]));
   // Ordinary resumed treatment. Leave enough time for at least one
   // timing challenge and require the real box to be consumed.
   g.firstAid.progress[(k%2)+":"+p.items[0].id]=FIRST_AID.seconds-10;
   limit=16;
 }else if(role==="psychologist"){
   g.teamSanity[1]=[5,20,35,45][k];limit=2;
 }else if(role==="electrician"){
   if(g.dorm){
     id=["front","rear","fire","front"][k];
     g.dorm.done.push("report","frontKey","rearKey","fireKey");g.dorm.power=1;
     park(p,target(g,id).stand);
   }else{
     completeCaseFixture(g.hospital);g.installed=2;id=k;
     const plan=hospitalEscapePlans(g.hospital)[id];
     g.hospital.routeProgress[id]=plan.prep.length;park(p,plan.exit);
   }
   // Begin near a partially opened exit. Verify the actual 1.25 rate
   // while the bot works, as well as completion before the deadline.
   g.exitOpenings[id]={elapsed:47.5,open:false,owner:null,point:{x:p.x,z:p.z,floor:p.floor,...(g.dorm?{v2:true}:{})}};
   limit=4;
 }else if(role==="engineer"){
   if(g.dorm){
     g.dorm.power=63;id=["roll","footage"][k%2];park(p,target(g,id).stand);
   }else{
     const n=hospitalDependencyTasks(g.hospital).find(n=>n.task===chapters[4][0]);
     completePrereqFixture(g.hospital,n.requires);g.installed=2;id=n.id;park(p,linkStation(g,id));
   }
   limit=15;
 }else if(role==="roman"){
   Object.assign(p,map==="dorm"?{x:-14,z:-10,yaw:Math.PI/2,floor:1}:{x:-14,z:-14,yaw:0,floor:11});
   // Both authored corridors have a clear approach up to four metres.
   const approach=[2.8,3.4,4,3.7][k];
   Object.assign(h,{floor:p.floor,x:p.x-Math.sin(p.yaw)*approach,z:p.z-Math.cos(p.yaw)*approach,yaw:p.yaw});
 }else if(role==="journalist"){
   p.x=at.x+[4,5,6,7][k];limit=6;
 }else if(role==="osman"){
   const c=g.photoCameras[k%g.photoCameras.length];
   Object.assign(h,cameraControl(c));resetOsmanCooldown(g,h);
   if(p.floor===h.floor)park(p,poses[map]);
   limit=12;
 }else if(role==="cursedDoll"){
   tickCursedDolls(g,20);limit=9;
 }
 const hp=h.hearts,baseSanity=g.teamSanity[1];
 const valid=support||role==="osman"||role==="cursedDoll"||
    (clear(p.x,p.z,p.floor,true,true,g)&&clear(h.x,h.z,h.floor,true,true,g)&&sight(h,p,g));
 assert(valid,`Invalid fixture ${map} ${role} ${k}`);
 const row={map,role,level,k,seed,opponent:hunter?job:type};
 for(let tick=1;tick<=limit/dt&&!g.result;tick++){
  const before=role==="electrician"?exitOpeningState(g,id).elapsed:0;
  step(g,{},dt);
  const t=+(tick*dt).toFixed(3);
  if(p.hits||p.hitSeq||scoreSnapshot(g,h).heartsHit)firstHit??=t;
  switch(role){
   case "runner": trigger=!!p.power;success=trigger&&p.motion>RULES.walk+.05;break;
   case "medic": trigger=!!p.firstAidPose;success=(k%2?q:p).lives===2&&!p.items.some(i=>i.type==="medkit");break;
   case "blind": trigger=!!p.echo;success=!!scoreSnapshot(g,p).skill;break;
   case "guard": trigger=!!p.guardUses;success=h.hearts<hp&&h.stun>0;break;
   case "novice": trigger=!!p.noviceUses;success=h.hearts<hp;break;
   case "psychologist": trigger=!!p.therapyRemaining;success=!!q.therapyRemaining&&g.teamSanity[1]>baseSanity;break;
   case "magician": trigger=magicianInvisible(p);success=!!scoreSnapshot(g,p).skill||trigger&&magicianDecoyEntries(g).length>0&&t>=1&&!firstHit;break;
   case "journalist": trigger=!!p.photoProgress||!!p.photoUses;success=!!p.photoUses;break;
   case "roman": trigger=!!p.romanUses;success=trigger&&g.romanWalls?.length>0;break;
   case "kairos": {
    const own=kairosView(g,p)?.own;trigger=!!own?.remaining;success=own?.event==="rewound"||own?.event?.kind==="rewound";break;
   }
   case "engineer": {
    if(tick%4!==1)break;
    const link=taskLinkView(g,0)?.active;
    trigger=!!link;if(link)firstLink??=link.source.id;
    success=!!link&&link.earned>0||!!scoreSnapshot(g,p).skill;break;
   }
   case "electrician":{
    const elapsed=exitOpeningState(g,id).elapsed;
    trigger=!!p.exitPose;
    if(elapsed>before&&!exitIsOpen(g,id))row.rate=+((elapsed-before)/dt).toFixed(3);
    success=exitIsOpen(g,id)&&row.rate===1.25;break;
   }
   case "warden": trigger=!!h.dash;success=!!scoreSnapshot(g,h).skill&&!!scoreSnapshot(g,h).heartsHit;break;
   case "doll": trigger=h.stun>0;if(trigger)stun??=t;
    success=stun!=null&&!h.stun&&t-stun<=RULES.wardTime*.4+dt+.0001&&h.hearts<hp;break;
   case "blackout": trigger=isCloaked(h);success=!!scoreSnapshot(g,h).skill&&!!scoreSnapshot(g,h).heartsHit;break;
   case "shadow": trigger=!!h.shadowActive;success=!!scoreSnapshot(g,h).skill&&!!scoreSnapshot(g,h).heartsHit;break;
   case "osman": trigger=!!h.osmanPhoto;success=!!h.worldId&&!!osmanState(g).world;break;
   case "cursedDoll":{
     if(!marker&&cursedDollStatus(g,h)[0].placed){
       marker=cursedDollsFor(g,h)[0];
       // Present a signal at the hunter's own deployed marker without
       // revealing a live target or using the swap action on its behalf.
       park(p,{...poses[map],x:poses[map].x+1+k*.35});
       park(h,map==="dorm"?{floor:2,x:0,z:12.8}:{floor:12,x:0,z:0});
     }
     trigger=!!h.cursedSwapRemaining;success=!!marker&&activated&&!trigger&&h.floor===marker.floor&&distance(h,marker)<1;break;
   }
  }
  if(trigger){activated=true;castAt??=t;}
  if(success){successAt=t;break;}
 }
 return {...row,trigger:activated,success:!!success,castAt,successAt,firstHit,firstLink,
   score:scoreSnapshot(g,hunter?h:p),...(role==="kairos"?{event:kairosView(g,p)?.own?.event}:{}),
   ...(role==="cursedDoll"?{placed:!!marker}:{})};
}
const random=Math.random;
try{
 for(const map of place?[place]:["dorm","hospital"])
 for(const role of only&&only!=="all"?[only]:roles)
 for(const level of difficulty?[difficulty]:["expert","hard"])
 for(const k of variant!=null?[Number(variant)]:[0,1,2,3]){
   try{console.log(JSON.stringify(opportunity(map,role,k,level)));}
   catch(e){console.error(map,role,level,k,e.stack);process.exitCode=1;}
 }
}finally{Math.random=random;}
