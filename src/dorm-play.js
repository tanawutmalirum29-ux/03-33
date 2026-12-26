import { distance, sight } from "./floor.js";
import { plans, sites } from "./dorm-plan.js";
import { available, complete, done, names, pages, target, tasks } from "./dorm-quests.js";
import { advanceBoard, boardFor, press, puzzleView } from "./dorm-puzzles.js";
import { animate } from "./actor-motion.js";
import { addItem, full, nearbyDrop, itemTypes } from "./inventory.js";
import { emitNoise, ghostCanSee } from "./hearing.js";
import { machineMultiplier } from "./ghost-perks.js";
import { repairSeconds } from "./survivor-perks.js";
import { recordListenActivity } from "./listen-perk.js";

const host=new WeakMap();
const near=(g,p,q,r=1.85)=>distance(p,q)<=r&&sight(p,q,g);
const aimed=(p,q)=>{
  const dx=q.x-p.x,dz=q.z-p.z;
  return -dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)>.52*Math.hypot(dx,dz);
};
export const atWork=(g,p,id)=>near(g,p,target(g,id),id==="unlock"?1.52:1.85);
export function workOwner(g,id){
  return Object.values(g.players).find(p=>!p.eliminated&&!p.downed&&p.work?.id===id);
}
const locked=text=>({kind:"locked",text});
export function dormAction(g,p){
  const d=g.dorm,plan=plans[p.floor];
  if(p.work)return {kind:"cancel",text:"พักงาน"};
  const drop=nearbyDrop(g,p);
  if(drop&&p.pitch<-.5&&!full(p))return {kind:"pickup",id:drop.item.id,text:"เก็บ"+itemTypes[drop.item.type].name};
  const jobs=names.filter(id=>!done(g,id)&&atWork(g,p,id));
  for(const id of jobs){
    if(!available(g,id))continue;
    const owner=workOwner(g,id);
    if(owner)return locked(owner.name+" กำลังทำอยู่");
    return {kind:"dormWork",idTask:id,text:tasks[id].title,verb:"ลงมือ"};
  }
  const page=pages.findIndex(([room],i)=>!g.notes[i]&&near(g,p,sites[room]));
  if(page>=0)return {kind:"note",i:page,text:"อ่านบันทึกของเมย์"};
  if(done(g,"footage")&&near(g,p,sites.CCTV))return {kind:"camera",text:"เปิดกล้องสด"};
  if(jobs.length){
    const id=jobs[0],t=tasks[id];
    if(id==="breaker")return locked(d.power===63?"จ่ายไฟครบทุกโซน":"หาฟิวส์ที่ห้องช่าง ซักรีด หรือ รปภ.");
    if(t.zone!=null&&!(d.power&(1<<t.zone)))return locked("วงจรนี้ยังไม่มีไฟ · ตู้ไฟชั้น 1");
    const missing=t.requires.find(k=>!done(g,k));
    return locked("ต้อง"+tasks[missing].title+"ก่อน");
  }
  const hide=plan.hides.find(q=>distance(p,q)<1.58&&aimed(p,q)&&sight(p,{...q,x:p.x+(q.x-p.x)*.35,z:p.z+(q.z-p.z)*.35},g));
  if(hide){
    if(Object.values(g.players).some(a=>a.hidden===hide.number))return locked("มีคนซ่อนอยู่");
    if(g.ghost.active&&distance(g.ghost,p)<2.5&&ghostCanSee(g.ghost,p,g))return locked("ผีอยู่ใกล้เกินไป");
    return {kind:"hide",number:hide.number,text:hide.number>=1000?"ซ่อนใต้เตียง":"ซ่อนในตู้"};
  }
  const box=plan.drawers.filter(q=>near(g,p,q,1.42)&&aimed(p,q)).sort((a,b)=>distance(a,p)-distance(b,p));
  const next=box.find(q=>!d.opened.includes(q.index));
  if(next){
    const supply=d.supplies.indexOf(next.index);
    return {kind:"searchDrawer",index:next.index,verb:"ค้น",text:supply>=0&&full(p)?"ของเต็ม · เว้นช่องก่อนค้น":"ค้นลิ้นชัก"};
  }
  if(box.length)return locked("ค้นแล้ว · ว่าง");
  const lure=["ซักรีด","รปภ.",205,303].map(k=>sites[k]).find(q=>near(g,p,q,2.2));
  if(lure)return d.lureUntil>g.team.time?locked("รอเครื่องหยุด"): {kind:"lure",text:"เปิดเสียงล่อผี",verb:"ล่อผี",site:lure.id};
  return null;
}
function begin(g,p,id){
  if(!available(g,id)||workOwner(g,id)||!atWork(g,p,id))return;
  let boards=host.get(g);
  if(!boards){boards=new Map();host.set(g,boards);}
  let b=boards.get(id);
  if(!b||b.type==="circuit")b=boardFor(g,id);
  if(b.type==="echo"){b.play=0;b.chosen=[];}
  boards.set(id,b);
  b.delay=0;
  p.work=puzzleView(g,b,++g.dorm.serial);
  animate(p,"clue");
}
export function dormUse(g,p,a){
  switch(a.kind){
    case "dormWork":begin(g,p,a.idTask);return true;
    case "cancel":delete p.work;return true;
    case "hide":Object.assign(p,{hidden:a.number,quiet:18,hideTime:0,light:false,running:false});return true;
    case "searchDrawer":{
      const index=g.dorm.supplies.indexOf(a.index);
      if(index>=0&&!addItem(g,index%3?"light":"ward",p))return true;
      g.dorm.opened.push(a.index);g.storageMoves++;animate(p,"toggle");
      emitNoise(g,p,"storage");return true;
    }
    case "lure":
      g.dorm.lureUntil=g.team.time+12;g.dorm.lureSite=a.site;
      emitNoise(g,sites[a.site],"device");return true;
    default:return false;
  }
}
export function tickWork(g,p,input,dt,slot){
  const packet=input?.work;
  if(input)delete input.work;
  if(!p.work)return;
  const {id,session,step}=p.work,b=host.get(g)?.get(id);
  if(!b||p.eliminated||p.downed||p.hidden||p.camera!=null||p.guardDash||g.result||!atWork(g,p,id)||
    !available(g,id)||Math.hypot(input?.forward||0,input?.right||0)>.12||input?.drop||input?.skill||input?.ward){
    delete p.work;return;
  }
  if(input)input.use=false;
  if(packet?.session===session&&packet.button===-1){delete p.work;return;}
  b.delay=Math.max(0,b.delay-dt);
  advanceBoard(b,dt);
  if(packet?.session===session&&packet.step===step&&!b.delay){
    const before=b.step,errors=b.errors;
    const solved=press(g,b,packet.button);
    if(b.step!==before){
      b.delay=b.type==="circuit"?repairSeconds(p,.32*machineMultiplier(g.ghost)):.12;
      recordListenActivity(g,p,"repair");
      animate(p,({circuit:"panel",echo:"bell",tune:"radio",pins:"key",balance:"water",splice:"case"})[b.type]||"clue");
      if(b.errors>errors){g.mistakes++;emitNoise(g,p,"bell",{slot});}
      if(solved){
        if(complete(g,id,b.zone))emitNoise(g,p,b.type==="echo"?"bell":"device",{slot});
        host.get(g).delete(id);delete p.work;return;
      }
    }
  }
  p.work=puzzleView(g,b,session);
  p.work.busy||=b.delay>0;
}

// Local environmental events. The team clock is simulation time, unaffected
// by time penalties. Never trigger a whole-floor phantom footstep.
const incidents=[
  [303,"phone","โทรศัพท์ห้อง 303 ดังขึ้นเอง"],[308,"bell","กริ่งห้อง 308"],[310,"bell","เสียงกริ่งขาดห้วง"],
  [311,"bell","กริ่งสุดท้าย"],[208,"drop","น้ำหยดอยู่ข้างเตียง"],[302,"switch","เข็มนาฬิกาค้างที่ 03:33"],
  [205,"radio","วิทยุรับเสียงแทรก"],[306,"doorOpen","กลอนประตูขยับเอง"],[207,"paper","รูปถ่ายหล่นจากโต๊ะ"],
  ["CCTV","switch","จอกล้องกะพริบ"],["ซักรีด","device","เครื่องซักผ้าเริ่มหมุน"],["รปภ.","radio","มีเสียงเรียกเวรยาม"],
  ["ล็อบบี้","phone","สายเรียกเข้าจาก 312"],["ห้องเครื่อง","locked","ลมตีบานประตู"],["ปั๊มน้ำ","drop","ท่อน้ำสั่น"],
  ["ห้องช่าง","drop","เครื่องมือตกจากชั้น"],["สำนักงาน","paper","หน้าสมุดพลิกเอง"]
];
export function tickDorm(g){
  const d=g.dorm,now=g.team.time;
  if(d.lureUntil>now&&!(d.nextLure>now)){
    d.nextLure=now+2;emitNoise(g,sites[d.lureSite],"device");
  }
  if(now<d.nextScare)return;
  const choices=incidents.filter(([id])=>id!==d.incident?.site&&Object.values(g.players).some(p=>
    !p.eliminated&&!p.downed&&!p.hidden&&distance(p,sites[id])<10&&distance(p,g.ghost)>6));
  d.nextScare=now+(choices.length?20+Math.random()*21:4);
  if(!choices.length)return;
  const [site,cue,text]=choices[Math.floor(Math.random()*choices.length)];
  d.incident={site,cue,text,time:now};
  if(site===306&&g.roomDoors[306]?.closed&&g.roomDoors[306].latch<=0)g.roomDoors[306].closed=false;
}
