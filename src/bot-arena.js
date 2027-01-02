import {botView,stateFor} from "./game.js";
import {newTeamRound,advanceRound} from "./team-round.js";
import {characterName} from "./character-names.js";
import {hunterLevel,survivorLevel} from "./bot-level.js";
import {osmanState,cameraControl} from "./osman-world.js";
import {photoDimension} from "./world-dimension.js";
import {markArena} from "./map-scope.js";
import {arenaOptions,arenaMaps} from "./arena-config.js";
import {hunters} from "./hunters.js";
import {questView} from "./quest-work.js";
import {hospitalBotAssignmentSnapshot,hospitalSupportSnapshot} from "./hospital-bot.js";
import {hospitalCaseProgress} from "./hospital.js";
import {listenBot,takeBotInput} from "./bot-input.js";
import {evadeTactic} from "./arena-tactics.js";
import {pursuitTactic} from "./bot-pursuit.js";
import {skillOf} from "./abilities.js";
import {completedWork,dormTask} from "./dorm-quests.js";
import {observeDormBotAllocation} from "./dorm-ai.js";
import {actorAimAngles} from "./player-camera.js";

export function createBotArena(options={},spawnRandom=Math.random){
  if(typeof options==="function"){spawnRandom=options;options={};}
  const cfg=arenaOptions(options);
  const team=cfg.survivors.slice(0,cfg.survivorCount);
  const slots=team.map((_,i)=>i),roles=team.map(s=>s.role);
  const [first,second]=cfg.hunters;
  const game=newTeamRound(slots,{map:cfg.map,mapScope:cfg.mapScope,dormV2:true,spawnRandom,botSlots:slots,
    careers:roles,names:roles.map(characterName),humanPerks:team.map(s=>s.perk),humanMinorPerks:team.map(s=>s.minorPerks),selfRevive:options.selfRevive!==false,
    ghostType:first.role,difficulty:cfg.huntersLevel,survivorsLevel:cfg.survivorsLevel,ghostPerk:first.perk,ghostMinorPerks:first.minorPerks,
    secondGhost:cfg.hunterCount===2?{type:second.role,perk:second.perk,minorPerks:second.minorPerks}:null});
  markArena(game);
  return game;
}

const skillTips={
  raven:"อ่านจังหวะฟาดที่มองเห็นและหลบในทางที่เดินได้จริง",
  runner:"เร่งฝีเท้าและกลบเสียงเพื่อเปลี่ยนเส้นทาง",
  guard:"พุ่งชนเมื่อทางตรงโล่ง เก็บยันต์ไว้ใช้ครั้งถัดไป",
  novice:"วางวงให้ผู้ล่าเสียหัวใจและเคลื่อนที่ช้าลง",
  magician:"ส่งร่างลวงนำไปก่อน แล้วแยกทางขณะล่องหน",
  blind:"เคาะไม้เท้าเพื่อสำรวจเส้นทางรอบตัว",
  blackout:"พรางตัวในความมืดเพื่อเข้าประชิด",
  shadow:"เคลื่อนผ่านเงาเพื่อไล่ตัดทาง",
  cursedDoll:"สลับร่างกับตุ๊กตาเพื่อย่นระยะ",
  osman:"ใช้กล้องเปิดโลกภาพถ่าย",
  warden:"เล็งดักทางวิ่งแล้วพุ่งเข้าระยะฟาด",
};
const supportTips={
  watch:"คุมทางเดินใกล้เพื่อนที่กำลังทำภารกิจ",
  prepare:"ไปรอใกล้จุดทำภารกิจถัดไป",
  stageExit:"ไปรอเตรียมทางหนีขั้นถัดไป",
  switch:"เปิดไฟในห้องที่เพื่อนทำภารกิจ",
  door:"เปิดทางเข้าให้เพื่อนร่วมทีม",
  heal:"ค้นหาชุดปฐมพยาบาล",
  supply:"ค้นหายันต์สำรอง",
  pickup:"ไปเก็บของที่ตกอยู่",
  deliver:"นำของไปให้เพื่อน",
  receive:"รอรับของจากเพื่อน"
};
function tactic(game,p,slot){
  if(p.hearts===0)return "รอเกิดใหม่ "+Math.ceil(p.respawnRemaining)+" วิ";
  if(p.downed)return p.downed.helper!=null?"รอเพื่อนช่วยพยุง":p.downed.self?"กำลังชุบตัวเอง":"ล้มอยู่ · รอความช่วยเหลือ";
  if(p.transit)return "กำลังเดินทางระหว่างชั้น";
  if(p.hidden||p.hospitalHide)return "หลบในตู้ รอให้ผู้ล่าผ่านไป";
  if(p.stun||p.frozen)return "ถูกหยุดการเคลื่อนที่";
  if(p.animation?.kind==="pallet")return "พับไม้ดักจังหวะผู้ล่าวิ่งผ่าน";
  if(p.vault)return "ปีนข้ามสิ่งกีดขวาง";
  if(p.breakWall)return "ทุบไม้เพื่อเปิดเส้นทาง";
  if(p.firstAidPose)return p.firstAidPose.role==="patient"?"รอเพื่อนรักษา":"ใช้ชุดปฐมพยาบาล";
  if(p.photoAiming)return "เล็งกล้องเพื่อสตั้นผู้ล่าด้วยแฟลช";
  if(p.animation?.kind==="taskLink")return "เชื่อมจุดทำภารกิจเพื่อแบ่งความคืบหน้า";
  if(p.animation?.kind==="romanBuild")return "ตั้งกำแพงขวางทางไล่ล่า";
  if(p.rescuing!=null)return "ยืนนิ่งเพื่อช่วยเพื่อนลุก";
  if(p.exitPose)return "เปิดทางหนีให้ทีม";
  const escape=evadeTactic(game,p);
  if(escape)return escape;
  if(p.type&&(!p.attack||p.attack.phase==="windup")){
    const action=pursuitTactic(game,p);
    if(action)return action;
  }
  if(p.guardDash||p.power>0||p.dash||p.cursedSwapRemaining||p.shadowActive||p.osmanPhoto)
    return skillTips[p.job??p.type]??skillOf(p).skill;
  if(p.type){
    if(p.wakeRemaining>0)return "เริ่มล่าใน "+Math.ceil(p.wakeRemaining)+" วิ";
    if(p.attack)return p.attack.phase==="recovery"?"ตั้งหลักหลังฟาด":"ฟาดตามทิศที่ล็อกไว้";
    if(p.traceChannel)return "สะกดรอยตามเป้าหมาย";
    if(p.listenTime)return "ยืนนิ่งเพื่อฟังเสียง";
    if(p.goldTime)return "เปิดร่างทองเพื่อต้านสตั้น";
    if(p.wardrobeSearch)return "ค้นตู้ใกล้เบาะแสล่าสุด";
    return p.trail?"ตามเบาะแสล่าสุด":"ลาดตระเวนหาเบาะแส";
  }
  if(p.light)return p.motion>.1?"ถอยพร้อมส่องไฟเพื่อหยุดผู้ล่า":"ส่องไฟต่อเนื่องเพื่อหยุดผู้ล่า";
  if(p.crouch)return "ย่องเพื่อลดเสียงฝีเท้า";
  if(game.hospital){
    const work=questView(game,p);
    if(work)return "กำลังทำ · "+work.title;
    const goal=hospitalBotAssignmentSnapshot(game).get(String(slot));
    if(goal)return "มุ่งไป · "+(goal.title||goal.name||"จุดทำภารกิจ");
    const support=hospitalSupportSnapshot(game).get(String(slot));
    return supportTips[support?.kind]??"สำรวจพื้นที่และช่วยทีม";
  }
  const job=observeDormBotAllocation(game,p);
  if(job.kind==="rescue")return "ไปช่วยเพื่อนที่ล้ม";
  if(job.kind==="drawer")return "ค้นหายันต์สำรอง";
  if(job.objective&&job.key)return (p.work?"กำลังทำ · ":"มุ่งไป · ")+(dormTask(game,job.key)?.title??"จุดทำภารกิจ");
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
    if(i.use&&!this.use){
      const use=String(i.use);
      const action=use.startsWith("pallet:")?"พับไม้":use.startsWith("quest:")?"แก้แผงภารกิจ":
        p.rescuing!=null?"ช่วยลุก":p.hidden?"เข้าตู้":p.work||p.questPose?"เริ่มภารกิจ":"โต้ตอบ";
      press("E",action);
    }
    if(p.downed?.self&&!this.selfRescue)press("E","ชุบตัวเอง");
    this.selfRescue=!!p.downed?.self;
    if(p.firstAidPose&&p.firstAidPose.role!=="patient"&&!this.firstAid)press("E","ปฐมพยาบาล");
    this.firstAid=!!p.firstAidPose;
    if(i.button!=null)press(i.button<0?"Esc":String(i.button+1),i.button<0?"ออกจากแผง":i.symbol||"ปุ่มบนแผง");
    const power=!!(p.type&&(p.shadowActive||p.cursedSwapRemaining||p.osmanPhoto||p.type==="blackout"&&p.power>0));
    const build=p.animation?.kind==="taskLink"||p.animation?.kind==="romanBuild";
    if((i.skill&&!this.skill)||(p.dashSeq>0&&p.dashSeq!==this.dashSeq)||(power&&!this.power)||(build&&!this.build))
      press("R",skillOf(p).skill);
    if(p.photoAiming)press("R");
    if(p.shadowRush&&!this.rush)press("F","พุ่งตามเงา");
    this.build=build;this.rush=!!p.shadowRush;
    if(p.traceChannel&&!this.trace)press("Q","สะกดรอยอาถรรพ์");
    if(p.listenTime&&!this.listen)press("Q","เงี่ยหูฟัง");
    this.trace=!!p.traceChannel;this.listen=!!p.listenTime;this.power=power;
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
  constructor(options,spawnRandom){
    this.game=createBotArena(options,spawnRandom);
    this.mapName=arenaMaps[arenaOptions(options).map];
    this.tracks=Object.values(this.game.players).map((p,id)=>new InputTrack(p,id));
    this.survivors=this.tracks.length;
    for(const hunter of hunters(this.game))this.tracks.push(new InputTrack(hunter,null));
    this.index=0;this.speed=1;this.perspective=3;
  }
  get current(){return this.tracks[this.index];}
  get level(){return this.current.slot==null?hunterLevel(this.game):survivorLevel(this.game);}
  canFollow(index){
    const p=this.tracks[index]?.actor;
    return !!p&&!p.eliminated&&!p.escaped&&p.hearts!==0&&(!photoDimension(p)||p===osmanState(this.game)?.owner&&photoDimension(p)===osmanState(this.game)?.world?.id);
  }
  get waiting(){return !this.canFollow(this.index);}
  get technique(){
    if(this.waiting)return "รอบอทกลับสู่โลกจริง";
    const {actor,slot}=this.current;
    return (osmanState(this.game)?.world?(photoDimension(actor)?"โลกภาพถ่าย · ":"โลกจริง · "):"")+tactic(this.game,actor,slot);
  }
  get escaped(){return (this.game.hospital??this.game.dorm).escapedSlots.length+"/"+this.survivors;}
  get progress(){
    const g=this.game;
    const {done,total}=g.hospital?hospitalCaseProgress(g.hospital):{done:completedWork(g),total:g.dorm.requiredTasks};
    return "งาน "+done+"/"+total+" · หนีแล้ว "+this.escaped;
  }
  // Only a projected client frame reaches the renderer. Restore the host
  // map and hunter ordering before invoking audio, HUD or rendering code.
  withView(fn){
    // If even the last real-world bot enters a photo, stay outside at the
    // tripod. This is a local viewpoint, never an actor or an input source.
    if(this.waiting){
      const point=this.camera.watchPoint;
      if(point)return fn(stateFor(this.game,-1),point,-1);
      return;
    }
    const {actor,slot}=this.current;
    const frame=botView(this.game,actor,slot);
    return fn(frame,slot==null?frame.ghost:frame.players[slot],slot);
  }
  get camera(){
    if(this.waiting){
      const s=osmanState(this.game);
      const c=s?.cameras.find(c=>c.id===s.world?.cameraId);
      if(!c)return {};
      const yaw=c.yaw-Math.PI;
      return {watchPoint:{...cameraControl(c),yaw,pitch:0},yaw,pitch:0,light:false,perspective:1};
    }
    const p=this.current.actor;
    return {...actorAimAngles(p),light:!!p.light,perspective:this.perspective};
  }
  select(index){
    if(!this.canFollow(index))return;
    this.index=index;
  }
  cycle(dir){
    for(let n=1;n<=this.tracks.length;n++){
      const i=(this.index+dir*n+this.tracks.length)%this.tracks.length;
      if(this.canFollow(i)){this.select(i);return;}
    }
  }
  advance(dt){
    advanceRound(this.game,{},dt*this.speed,()=>{
      for(const t of this.tracks)t.sample(this.game.team.time);
      if(this.waiting)this.cycle(1);
    });
  }
}
