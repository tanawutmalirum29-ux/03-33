import {silentNearMiss} from "./near-miss.js";
import {scoreQuestUnit,scoreQuestComplete} from "./score-system.js";
import {samePhotoDimension} from "./world-dimension.js";
import {practiceSandbox} from "./practice-authority.js";
import {taskLinkLocked,lockTaskLinkActor} from "./task-link-lock.js";
import {hasMedkitCache,takeMedkitCache} from "./medkit-cache.js";
import {questAlarm} from "./quest-alarm.js";
import { DORM_SOUND_LIMIT, DORM_SOUND_LIFETIME } from "./dorm-audio-events.js";
import { distance, sight } from "./floor.js";
import {dormPlan,dormAllowed} from "./dorm-scope.js";
import { plans, sites, curtains, cartPosition, floorSounds, drawers } from "./dorm-plan.js";
import { available, activeTask, dormTask,dormPowerMask, complete, done, names, dormPages, target, tasks, routes, finishDormEscape } from "./dorm-quests.js";
import { advanceBoard, boardFor, press, puzzleView,grantDormLinkPhase,practiceCommitDormPhase } from "./dorm-puzzles.js";
import { animate } from "./actor-motion.js";
import { addItem, full, nearbyDrop, itemTypes } from "./inventory.js";
import { emitNoise, ghostCanSee,pulseQuestWorkSound } from "./hearing.js";
import { recordListenActivity } from "./listen-perk.js";
import { hunters,asHunter } from "./hunters.js";
import {beginExitOpening,exitOpeningState,cancelExitOpening} from "./exit-opening.js";

const host=new WeakMap();
const completedEarned=new WeakMap();
const scoreId=(id,b)=>"dorm:"+id+(id==="breaker"?":"+b.zone:"");
const near=(g,p,q,r=1.85)=>distance(p,q)<=r&&sight(p,q,g);
const aimed=(p,q)=>{
  const dx=q.x-p.x,dz=q.z-p.z;
  return -dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)>.52*Math.hypot(dx,dz);
};
export const atWork=(g,p,id)=>!!target(g,id)&&near(g,p,target(g,id),id==="unlock"?1.52:1.85);
export function workOwner(g,id){
  if(routes.includes(id)){
    const owner=exitOpeningState(g,id).owner;
    return owner==null?undefined:g.players[owner];
  }
  return Object.values(g.players).find(p=>!p.eliminated&&!p.downed&&p.work?.id===id);
}
const locked=text=>({kind:"locked",text});
function drawerAction(g,p){
  const box=dormPlan(g.dorm,p.floor).drawers.filter(q=>near(g,p,q,1.42)&&aimed(p,q)).sort((a,b)=>distance(a,p)-distance(b,p));
  const next=box.find(q=>!g.dorm.opened.includes(q.index));
  if(next)return full(p)?locked("ของเต็ม · เว้นช่องก่อนค้น"):{kind:"searchDrawer",index:next.index,verb:"ค้น",text:"ค้นลิ้นชัก"};
  return box.length?locked("ค้นแล้ว · ว่าง"):null;
}
function localNoise(g,q,kind,slot=null){
  emitNoise(g,q,kind==="water"?"walk":kind==="bottle"?"drop":kind,{slot});
  const d=g.dorm,now=g.team.time;
  d.sound={x:q.x,z:q.z,floor:q.floor,v2:true,kind,seq:(d.sound?.seq||0)+1,time:now};
  // Keep a tiny recent queue: a second action before the next snapshot
  // must not erase the first survivor-facing cue. Host hearing is unchanged.
  d.sounds=[...(d.sounds||[]).filter(e=>now-e.time<=DORM_SOUND_LIFETIME),d.sound].slice(-DORM_SOUND_LIMIT);
}
export function floorNoise(g,p,slot){
  if(silentNearMiss(g,p))return;
  const surface=floorSounds.find(q=>dormAllowed(g.dorm,q)&&distance(q,p)<(q.kind==="water"?.92:.55));
  if(!surface||p.crouch||g.dorm.nextStepSound>g.team.time)return;
  localNoise(g,surface,surface.kind,slot);
  g.dorm.nextStepSound=g.team.time+.42;
}
export function dormPhysicalAction(g,p){
  const d=g.dorm,plan=dormPlan(g.dorm,p.floor);if(!plan)return null;
  const curtain=curtains.find(q=>dormAllowed(g.dorm,q)&&distance(p,q)<1.45&&aimed(p,q)&&
    sight(p,{...q,x:p.x+(q.x-p.x)*.75,z:p.z+(q.z-p.z)*.75},g));
  if(curtain)return {kind:"curtain",idCurtain:curtain.id,text:d.curtains.includes(curtain.id)?"เปิดม่าน":"รูดม่านบังสายตา",verb:"ม่าน"};
  const cart=cartPosition(d);
  if(near(g,p,cart,1.7)&&aimed(p,cart)){
    if(d.cartUntil>g.team?.time)return locked("รถเข็นกำลังไหล");
    if([...hunters(g),...Object.values(g.players)].some(a=>samePhotoDimension(p,a)&&a.hearts!==0&&!a.eliminated&&a.floor===1&&Math.abs(a.x-cart.x)<.95&&
      a.z>-.66&&a.z<3.66))return locked("มีคนขวางรถเข็น");
    return {kind:"cart",verb:"ผลัก",text:"ผลักรถเข็นล่อผี"};
  }
  const hide=plan.hides.find(q=>distance(p,q)<1.58&&aimed(p,q)&&sight(p,{...q,x:p.x+(q.x-p.x)*.35,z:p.z+(q.z-p.z)*.35},g));
  if(hide){
    if(Object.values(g.players).some(a=>samePhotoDimension(p,a)&&a.hidden===hide.number))return locked("มีคนซ่อนอยู่");
    if(hunters(g).some(h=>h.active&&distance(h,p)<2.5&&asHunter(g,h,()=>ghostCanSee(h,p,g))))return locked("ผีอยู่ใกล้เกินไป");
    return {kind:"hide",number:hide.number,text:hide.number>=1000?"ซ่อนใต้เตียง":"ซ่อนในตู้"};
  }
  return null;
}
export function dormAction(g,p){
  const d=g.dorm,plan=dormPlan(g.dorm,p.floor);
  if(p.adrenalinePending)return null;
  if(p.exitPose)return {kind:"exitCancel",idTask:p.exitPose.id,text:"ยกเลิกการเปิดทางหนี",verb:"ยกเลิก"};
  if(p.work)return {kind:"cancel",text:"พักงาน"};
  const drop=nearbyDrop(g,p);
  if(drop&&p.pitch<-.5&&!full(p))return {kind:"pickup",id:drop.item.id,text:"เก็บ"+itemTypes[drop.item.type].name};
  // Aiming down lets a player search the drawer underneath an active terminal.
  if(p.pitch<-.45){
    const box=drawerAction(g,p);
    if(box)return box;
  }
  // In a room with more than one physical terminal, the nearby aimed
  // station wins instead of whichever task happened to be declared first.
  const jobs=names.filter(id=>activeTask(g,id)&&(!done(g,id)||routes.includes(id))&&atWork(g,p,id))
    .sort((a,b)=>Number(aimed(p,target(g,b)))-Number(aimed(p,target(g,a)))||distance(p,target(g,a))-distance(p,target(g,b)));
  for(const id of jobs){
    if(!available(g,id))continue;
    if(routes.includes(id)&&done(g,id)){
      return {kind:"dormEscape",idTask:id,text:"หลบหนีทางนี้",verb:"ออก"};
    }
    const owner=workOwner(g,id);
    if(owner)continue;
    if(routes.includes(id)){
      const progress=exitOpeningState(g,id);
      return {kind:"dormOpen",idTask:id,text:dormTask(g,id).title+" · "+Math.floor(progress.elapsed||0)+"/50 วิ",verb:"เปิด"};
    }
    return {kind:"dormWork",idTask:id,text:dormTask(g,id).title,verb:"ลงมือ"};
  }
  const page=dormPages(g.dorm).findIndex(([room],i)=>!g.notes[i]&&near(g,p,sites[room]));
  if(page>=0)return {kind:"note",i:page,text:"อ่านบันทึกของเมย์"};
  if(done(g,"footage")&&near(g,p,sites.CCTV))return {kind:"camera",text:"เปิดกล้องสด"};
  if(jobs.length){
    const id=jobs[0],t=dormTask(g,id);
    const owner=workOwner(g,id);
    if(owner)return {...locked(owner.name+" กำลังทำอยู่"),...(routes.includes(id)?{idTask:id}:{})};
    if(id==="breaker")return locked(d.power===dormPowerMask(d)?"จ่ายไฟครบทุกโซน":"หาฟิวส์ที่ห้องช่าง ซักรีด หรือ รปภ.");
    if(t.zone!=null&&!(d.power&(1<<t.zone)))return locked("วงจรนี้ยังไม่มีไฟ · ตู้ไฟชั้น 1");
    const missing=t.requires.find(k=>!done(g,k));
    return locked(missing?"ต้อง"+dormTask(g,missing).title+"ก่อน":"ยังไม่พร้อม · ตรวจภารกิจที่แผนที่");
  }
  const physical=dormPhysicalAction(g,p);
  if(physical)return physical;
  const box=drawerAction(g,p);
  if(box?.kind==="searchDrawer")return box;
  const lure=["ซักรีด","รปภ.",205,303].map(k=>sites[k]).find(q=>near(g,p,q,2.2));
  if(lure)return d.lureUntil>g.team?.time?locked("รอเครื่องหยุด"): {kind:"lure",text:"เปิดเสียงล่อผี",verb:"ล่อผี",site:lure.id};
  return box;
}
const workCue=type=>({combination:"dormTurn",vent:"dormTurn",circuit:"dormCable",tune:"dormTurn",pins:"dormTurn",balance:"dormTurn",pairs:"dormArrange",frames:"dormArrange",splice:"dormArrange"})[type]||"dormScan";
function begin(g,p,id){
  if(taskLinkLocked(g,p)||routes.includes(id)||p.exitPose||!available(g,id)||done(g,id)||workOwner(g,id)||!atWork(g,p,id)||p.eliminated||p.downed||p.adrenalinePending||p.hidden||p.camera!=null)return;
  let boards=host.get(g);
  if(!boards){boards=new Map();host.set(g,boards);}
  let b=boards.get(id);
  // Resume the original board with its committed steps, fuse choice and
  // phase intact. A circuit may only be replaced after a completed job.
  if(!b)b=boardFor(g,id);
  if(b.type==="echo"){b.play=0;b.chosen=[];}
  boards.set(id,b);delete b.linkOnly;
  b.delay??=0;
  p.work=puzzleView(g,b,++g.dorm.serial);
  p.work.busy||=b.delay>0;
  animate(p,workCue(b.type));
}
export function dormUse(g,p,a){
  if(p.adrenalinePending)return false;
  switch(a.kind){
    case "dormWork":begin(g,p,a.idTask);return true;
    case "dormOpen":
      if(routes.includes(a.idTask)&&available(g,a.idTask)&&!done(g,a.idTask)&&atWork(g,p,a.idTask)&&!p.work)
        beginExitOpening(g,p,a.idTask,target(g,a.idTask));
      return true;
    case "exitCancel":cancelExitOpening(g,p);return true;
    case "dormEscape":
      if(atWork(g,p,a.idTask))finishDormEscape(g,p,a.idTask);
      return true;
    case "cancel":delete p.work;return true;
    case "hide":{
      const spot=dormPlan(g.dorm,p.floor).hides.find(q=>q.number===a.number);
      const hideYaw=Math.atan2(spot.x-p.x,spot.z-p.z);
      Object.assign(p,{hidden:a.number,hideYaw,quiet:18,hideTime:0,light:false,running:false});
      return true;
    }
    case "searchDrawer":{
      // Only the original finite ward cache remains; former light caches are empty.
      if(hasMedkitCache(g,"dorm:"+a.index)){if(!takeMedkitCache(g,p,"dorm:"+a.index))return true;}
      else if(g.dorm.wardCaches.includes(a.index)&&!addItem(g,"ward",p))return true;
      g.dorm.opened.push(a.index);g.storageMoves++;animate(p,"toggle");
      localNoise(g,drawers[a.index],"storage");return true;
    }
    case "curtain":{
      const ids=g.dorm.curtains;
      if(ids.includes(a.idCurtain))ids.splice(ids.indexOf(a.idCurtain),1);
      else ids.push(a.idCurtain);
      animate(p,"dormArrange");localNoise(g,p,"paper");return true;
    }
    case "cart":
      g.dorm.cartMoved=!g.dorm.cartMoved;g.dorm.cartUntil=g.team.time+2;
      animate(p,"pump");localNoise(g,cartPosition(g.dorm),"storage");return true;
    case "lure":
      g.dorm.lureUntil=g.team.time+12;g.dorm.lureSite=a.site;
      g.dorm.nextLure=g.team.time+2;localNoise(g,sites[a.site],"device");return true;
    default:return false;
  }
}
export function tickWork(g,p,input,dt,slot){
  const packet=input?.work;
  if(input)delete input.work;
  if(!p.work)return;
  const {id,session,step}=p.work,b=host.get(g)?.get(id);
  if(taskLinkLocked(g,p)||!b||p.eliminated||p.downed||p.adrenalinePending||p.hidden||p.camera!=null||p.guardDash||g.result||!atWork(g,p,id)||
    !available(g,id)||Math.hypot(input?.forward||0,input?.right||0)>.12||input?.drop||input?.skill||input?.ward){
    delete p.work;return;
  }
  if(input)input.use=false;
  if(packet?.session===session&&packet.button===-1){delete p.work;return;}
  b.delay=Math.max(0,b.delay-dt);
  advanceBoard(b,dt);
  if(packet?.session===session&&packet.step===step&&!b.delay){
    const before=b.step,errors=b.errors,phase=b.phaseIndex,earned=b.earnedBy?.[slot]||0;
    const solved=press(g,b,packet.button,packet.gesture,slot);
    if((b.earnedBy?.[slot]||0)>earned)scoreQuestUnit(g,p,scoreId(id,b),phase,b.plan.length);
    if(b.step!==before){
      pulseQuestWorkSound(g,p,slot);
      b.delay=b.type==="circuit"?.32:.12;
      recordListenActivity(g,p,"repair");
      animate(p,workCue(b.type));
      if(b.errors>errors){g.mistakes++;questAlarm(g,target(g,id),slot);}
      if(solved){
        if(!finishDormBoard(g,id,b,p,slot)){host.get(g).delete(id);delete p.work;}return;
      }
    }
  }
  p.work=puzzleView(g,b,session);
  p.work.busy||=b.delay>0;
}

// Local environmental events. The team clock is simulation time, unaffected
// by time penalties. Never trigger a whole-floor phantom footstep.
const incidents=[
  [202,"hauntGlass","มีเงาในกระจก"],[307,"hauntBreath","เสียงหายใจหลังม่าน"],[303,"phone","โทรศัพท์ห้อง 303 ดังขึ้นเอง"],[308,"bell","กริ่งห้อง 308"],[310,"bell","เสียงกริ่งขาดห้วง"],
  [311,"bell","กริ่งสุดท้าย"],[208,"drop","น้ำหยดอยู่ข้างเตียง"],[302,"switch","เข็มนาฬิกาค้างที่ 03:33"],
  [205,"radio","วิทยุรับเสียงแทรก"],[306,"doorOpen","กลอนประตูขยับเอง"],[207,"paper","รูปถ่ายหล่นจากโต๊ะ"],
  ["CCTV","switch","จอกล้องกะพริบ"],["ซักรีด","hauntScrape","เครื่องซักผ้าเริ่มหมุน"],["รปภ.","radio","มีเสียงเรียกเวรยาม"],
  ["ล็อบบี้","phone","สายเรียกเข้าจาก 312"],["ห้องเครื่อง","locked","ลมตีบานประตู"],["ปั๊มน้ำ","drop","ท่อน้ำสั่น"],
  ["ห้องช่าง","drop","เครื่องมือตกจากชั้น"],["สำนักงาน","paper","หน้าสมุดพลิกเอง"]
];
export function tickDorm(g,dt){
  const d=g.dorm,now=g.team.time;
  d.elapsed=now;
  if(d.sounds?.length&&now-d.sounds[0].time>DORM_SOUND_LIFETIME)d.sounds=d.sounds.filter(e=>now-e.time<=DORM_SOUND_LIFETIME);
  const end=d.cartMoved?3:0;
  if(d.cartZ!==end){
    // Stop short of anyone entering the lane. Collision, noise and the
    // model all use the same authoritative coordinate.
    const pos=cartPosition(d);
    const z=d.cartZ+Math.sign(end-d.cartZ)*Math.min(4*dt,Math.abs(end-d.cartZ));
    if(![...hunters(g),...Object.values(g.players)].some(p=>p.hearts!==0&&!p.eliminated&&p.floor===1&&
      Math.abs(p.x-pos.x)<.93&&Math.abs(p.z-z)<.66)){
      d.cartZ=z;
      if(z===end)localNoise(g,cartPosition(d),"device");
    }
  }
  if(d.lureUntil>now&&!(d.nextLure>now)){
    d.nextLure=now+2;localNoise(g,sites[d.lureSite],"device");
  }
  if(now<d.nextScare)return;
  const choices=incidents.filter(([id])=>dormAllowed(g.dorm,sites[id])&&id!==d.incident?.site&&Object.values(g.players).some(p=>
    !p.eliminated&&!p.downed&&!p.hidden&&distance(p,sites[id])<10&&hunters(g).every(h=>h.hearts===0||distance(p,h)>6)));
  d.nextScare=now+(choices.length?20+Math.random()*21:4);
  if(!choices.length)return;
  const [site,cue,text]=choices[Math.floor(Math.random()*choices.length)];
  d.incident={site,cue,text,time:now};
  if(site===306){
    const door=g.roomDoors[306],leaf=plans[3].doors.find(q=>q.number===306);
    const obstructed=!leaf||[...hunters(g),...Object.values(g.players)].some(p=>p.hearts!==0&&!p.eliminated&&p.floor===leaf.floor&&
      Math.abs(p.x-leaf.x)<1.1&&Math.abs(p.z-leaf.z)<leaf.d/2+.45);
    if(door?.closed&&!door.latch&&!obstructed){door.closed=false;door.event="open";door.seq++;}
  }
}


export function dormLinkRecord(g,id){
  const b=host.get(g)?.get(id),earned=completedEarned.get(g)?.get(id);
  if(b)return {started:!b.linkOnly||b.phaseIndex>0||!!b.linkGrants?.length,stage:b.phaseIndex+(b.linkGrants||[]).filter(i=>i>=b.phaseIndex).length,earned:b.earned??b.phaseIndex,earnedBy:{...b.earnedBy},steps:b.plan.length,done:!!b.finished};
  return earned==null?null:{started:true,done:true,...earned};
}
function finishDormBoard(g,id,b,p,slot){
  if(!complete(g,id,b.zone,p))return false;
  scoreQuestComplete(g,scoreId(id,b));
  let list=completedEarned.get(g);if(!list){list=new Map();completedEarned.set(g,list);}
  list.set(id,{earned:b.earned??b.plan.length,earnedBy:{...b.earnedBy}});
  emitNoise(g,p??target(g,id),b.type==="echo"?"bell":"device",{slot});
  host.get(g).delete(id);if(p)delete p.work;
  return true;
}
export function grantDormLinkCheckpoint(game,id,owner){
  if(!available(game,id)||done(game,id)||routes.includes(id))return false;
  const t=tasks[id];
  if(!t||t.supply||id==="breaker"||["fireKey","rearKey","frontKey"].includes(id)||
    !["vent","pins","timing","balance","tune","match","pairs","register","frames","echo","keypad","splice"].includes(t.type))return false;
  const allowFinal=id==="roofRelay"||id.startsWith("audit");
  let boards=host.get(game),b=boards?.get(id);
  if(!b){
    b=boardFor(game,id);b.delay=0;b.linkOnly=true;
    if(!grantDormLinkPhase(b,false,allowFinal))return false;
    if(!boards){boards=new Map();host.set(game,boards);}
    boards.set(id,b);if(owner)scoreQuestUnit(game,owner,scoreId(id,b),b.linkGrants.at(-1),b.plan.length);return true;
  }
  const oldGrants=b.linkGrants?.slice()??[],oldFinished=b.finished;
  if(!grantDormLinkPhase(b,!!workOwner(game,id),allowFinal))return false;
  if(b.finished){
    if(!available(game,id)||done(game,id)){b.linkGrants=oldGrants;b.finished=oldFinished;return false;}
    if(owner)scoreQuestUnit(game,owner,scoreId(id,b),b.linkGrants.at(-1),b.plan.length);
    if(!finishDormBoard(game,id,b,null,null)){b.linkGrants=oldGrants;b.finished=oldFinished;return false;}
  }else if(owner)scoreQuestUnit(game,owner,scoreId(id,b),b.linkGrants.at(-1),b.plan.length);
  return true;
}
export function shockDormLink(game,id,slot){
  const p=game.players?.[slot],b=host.get(game)?.get(id);
  if(!p||!b||p.work?.id!==id||p.eliminated||p.downed||!atWork(game,p,id)||!available(game,id)||game.result)return false;
  // One failed normal action, preserving all previously completed phases.
  b.errors++;game.mistakes++;b.wait=.7;b.feedback="สัญญาณขัดข้อง · ลองใหม่";
  questAlarm(game,p,slot,5);
  delete p.work;lockTaskLinkActor(game,p);return true;
}


export function practiceAdvanceDormLink(game,p,id,slot){
  if(!practiceSandbox(game)||!available(game,id)||!atWork(game,p,id)||taskLinkLocked(game,p)||p.eliminated||p.downed||p.hidden||p.transit)return false;
  if(!p.work)begin(game,p,id);
  if(p.work?.id!==id)return false;
  const board=host.get(game)?.get(id);if(!board)return false;
  if(practiceCommitDormPhase(game,board,slot)){
    if(!finishDormBoard(game,id,board,p,slot))return false;
  }else p.work=puzzleView(game,board,p.work.session);
  return true;
}
export function practiceResetDormLink(game,id){
  if(!practiceSandbox(game)||done(game,id))return false;
  const boards=host.get(game);if(!boards?.has(id))return false;
  for(const p of Object.values(game.players))if(p.work?.id===id)delete p.work;
  return boards.delete(id);
}

export function practiceBeginDormLink(game,p,id){
  if(!practiceSandbox(game))return false;
  if(!p.work)begin(game,p,id);
  return p.work?.id===id;
}
