import {newGame,step} from "./game.js";
import {characterName} from "./character-names.js";
import {ARENA} from "./map-scope.js";
import {listenBot,takeBotInput} from "./bot-input.js";
import {skillOf} from "./abilities.js";
import {dormTask} from "./dorm-quests.js";
import {observeDormBotAllocation} from "./dorm-ai.js";
import {actorAimAngles} from "./player-camera.js";

const roles=["runner","guard","novice","magician"];
const perks=["solidarity","mastery","economy","mastery"];
export function createBotArena(spawnRandom=Math.random){
  const slots=roles.map((_,i)=>i);
  return newGame(slots,{map:ARENA,dormV2:true,spawnRandom,botSlots:slots,careers:roles,
    names:roles.map(characterName),humanPerks:perks,rescuePilot:true,
    ghostType:"warden",difficulty:"hard",ghostPerk:"golden"});
}

const skillTips={
  runner:"เร่งฝีเท้าและกลบเสียงเพื่อเปลี่ยนเส้นทาง",
  guard:"พุ่งชนเมื่อทางตรงโล่ง เก็บยันต์ไว้ใช้ครั้งถัดไป",
  novice:"วางวงให้ผู้ล่าเสียหัวใจและเคลื่อนที่ช้าลง",
  magician:"ส่งร่างลวงนำไปก่อน แล้วแยกทางขณะล่องหน",
  warden:"เล็งดักทางวิ่งแล้วพุ่งเข้าระยะฟาด",
};
function tactic(game,p){
  if(p.hearts===0)return "รอเกิดใหม่ "+Math.ceil(p.respawnRemaining)+" วิ";
  if(p.downed)return p.downed.helper!=null?"รอเพื่อนช่วยพยุง":"ล้มอยู่ · รอความช่วยเหลือ";
  if(p.hidden)return "หลบในตู้ รอให้ผู้ล่าผ่านไป";
  if(p.stun||p.frozen)return "ถูกหยุดการเคลื่อนที่";
  if(p.animation?.kind==="pallet")return "พับไม้ดักจังหวะผู้ล่าวิ่งผ่าน";
  if(p.vault)return "ปีนข้ามสิ่งกีดขวาง";
  if(p.breakWall)return "ทุบไม้เพื่อเปิดเส้นทาง";
  if(p.rescuing!=null)return "ยืนนิ่งเพื่อช่วยเพื่อนลุก";
  if(p.exitPose)return "เปิดทางหนีให้ทีม";
  if(p.guardDash||p.power>0||p.dash)return skillTips[p.job??p.type];
  if(p.type){
    if(p.wakeRemaining>0)return "เริ่มล่าใน "+Math.ceil(p.wakeRemaining)+" วิ";
    if(p.attack)return p.attack.phase==="recovery"?"ตั้งหลักหลังฟาด":"ฟาดตามทิศที่ล็อกไว้";
    if(p.goldTime)return "เปิดร่างทองเพื่อต้านสตั้น";
    if(p.wardrobeSearch)return "ค้นตู้ใกล้เบาะแสล่าสุด";
    return p.trail?"ตามเบาะแสล่าสุด":"ลาดตระเวนหาเบาะแส";
  }
  if(p.light)return p.motion>.1?"ถอยพร้อมส่องไฟเพื่อหยุดผู้ล่า":"ส่องไฟต่อเนื่องเพื่อหยุดผู้ล่า";
  if(p.crouch)return "ย่องเพื่อลดเสียงฝีเท้า";
  const job=observeDormBotAllocation(game,p);
  if(job.kind==="rescue")return "ไปช่วยเพื่อนที่ล้ม";
  if(job.kind==="drawer")return "ค้นหายันต์สำรอง";
  if(job.objective&&job.key)return (p.work?"กำลังทำ · ":"มุ่งไป · ")+dormTask(game,job.key).title;
  return job.kind==="standby"?"กระจายกำลังรอภารกิจ":"เปลี่ยนเส้นทาง";
}

// Survivor buttons come from their actual input packets. The hunter AI
// calls actions directly, so report only edges confirmed by the simulation.
class InputTrack {
  constructor(actor,slot){
    this.actor=actor;this.slot=slot;this.light=!!actor.light;this.history=[];this.keys=new Map();
    listenBot(actor);
  }
  sample(now){
    const p=this.actor,i=takeBotInput(p)??{};
    const press=(key,label)=>{
      this.keys.set(key,now+.22);
      if(label){
        this.history.unshift({key,label,at:now});
        this.history.length=Math.min(4,this.history.length);
      }
    };
    for(const [key,end] of this.keys)if(end<now)this.keys.delete(key);
    if(i.forward>.05)press("W");
    if(i.forward<-.05)press("S");
    if(i.right>.05)press("D");
    if(i.right<-.05)press("A");
    if(i.crouch)press("X");
    if(!!p.light!==this.light&&!p.type&&i.light!=null)press("F",p.light?"เปิดไฟฉาย":"ปิดไฟฉาย");
    if(i.ward)press("Q","ใช้ยันต์");
    if(i.use&&!this.use)press("E",String(i.use).startsWith("pallet:")?"พับไม้":p.rescuing!=null?"ช่วยลุก":p.hidden?"เข้าตู้":p.work?"เริ่มภารกิจ":"โต้ตอบ");
    if(i.button!=null)press(i.button<0?"Esc":String(i.button+1),i.button<0?"ออกจากแผง":i.symbol||"ปุ่มบนแผง");
    if((i.skill&&!this.skill)||(p.dashSeq>0&&p.dashSeq!==this.dashSeq))press("R",skillOf(p).skill);
    if(p.goldTime>0&&!this.gold)press("Q","ร่างทอง");
    if(p.attackSeq>0&&p.attackSeq!==this.attackSeq&&!p.attack?.fromDash)press("Space","ฟาด");
    if(p.vault&&!this.vault)press("E","ปีนข้าม");
    if(p.breakWall&&!this.breakWall)press("B","ทุบไม้");
    if(p.wardrobeSearch&&!this.search)press("E","ค้นตู้");
    this.use=i.use;this.skill=i.skill;this.light=!!p.light;this.gold=p.goldTime>0;
    this.dashSeq=p.dashSeq;this.attackSeq=p.attackSeq;this.vault=!!p.vault;
    this.breakWall=!!p.breakWall;this.search=!!p.wardrobeSearch;
  }
}
export class BotArena {
  constructor(spawnRandom){
    this.game=createBotArena(spawnRandom);
    this.tracks=Object.values(this.game.players).map((p,id)=>new InputTrack(p,id));
    this.tracks.push(new InputTrack(this.game.ghost,null));
    this.index=0;this.speed=1;this.remaining=0;this.perspective=3;
  }
  get current(){return this.tracks[this.index];}
  get technique(){return tactic(this.game,this.current.actor);}
  get camera(){
    const p=this.current.actor;
    return {...actorAimAngles(p),light:!!p.light,perspective:this.perspective};
  }
  select(index){
    if(!this.tracks[index]||this.tracks[index].actor.eliminated)return;
    this.index=index;
  }
  cycle(dir){
    for(let n=1;n<=this.tracks.length;n++){
      const i=(this.index+dir*n+this.tracks.length)%this.tracks.length;
      if(!this.tracks[i].actor.eliminated){this.select(i);return;}
    }
  }
  advance(dt){
    this.remaining+=dt*this.speed;
    while(this.remaining>=.025-1e-9&&!this.game.result){
      step(this.game,{},.025);
      this.remaining-=.025;
      for(const t of this.tracks)t.sample(this.game.team.time);
      if(this.current.actor.eliminated)this.cycle(1);
    }
  }
}
