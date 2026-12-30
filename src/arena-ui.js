import {osmanPublicStatus} from "./osman-world.js";
import {createPlayerRoster} from "./team-ui.js";
import {photoDimension} from "./world-dimension.js";
import {ROLE_PORTRAITS} from "./role-portrait-assets.js";
import {skillOf} from "./abilities.js";
import {HUMAN_PERKS} from "./survivor-perks.js";
import {PERKS} from "./ghost-perks.js";
import {levelName as hospitalLevel} from "./hospital-plan.js";
import {levelName as dormLevel} from "./dorm-plan.js";

const set=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const keys=["W","A","S","D","X","E","R","Q","F","Space","B"];
export function arenaHUD(arena,$,clock,pause,leave){
  const roster=$("arenaRoster"),board=$("arenaKeys"),log=$("arenaLog");
  const {renderRoster}=createPlayerRoster($("arenaStatus"));
  const count=arena.tracks.length;
  set($("arenaMapName"),arena.mapName);
  set($("arenaShortcuts"),"เลือกสิงบอท · A / D หรือ "+(count===10?"1–9, 0":"1–"+count));
  roster.classList.toggle("twoRows",count>5);
  roster.style.setProperty("--cols",Math.ceil(count/2));
  const seats=arena.tracks.map(({actor},index)=>{
    const button=document.createElement("button"),portrait=new Image(),name=document.createElement("span");
    portrait.src=ROLE_PORTRAITS[actor.job??actor.type];portrait.alt="";
    name.textContent=skillOf(actor).name;
    button.title="สิง "+name.textContent+" · "+(index+1);
    button.classList.toggle("foe",!!actor.type);
    const hotkey=document.createElement("em");
    hotkey.textContent=(index+1)%10;
    button.setAttribute("aria-label",button.title);
    button.append(portrait,hotkey,name);
    button.onclick=()=>arena.select(index);
    return button;
  });
  roster.replaceChildren(...seats);
  const caps=keys.map(key=>{
    const k=document.createElement("kbd");
    k.textContent=key;return k;
  });
  board.replaceChildren(...caps);
  const rows=Array.from({length:4},()=>{
    const li=document.createElement("li");
    li.append(document.createElement("time"),document.createElement("kbd"),document.createElement("span"));
    return li;
  });
  log.replaceChildren(...rows);
  const camera=()=>arena.perspective=arena.perspective===3?1:3;
  const speed=()=>arena.speed=arena.speed===1 ? .5 : arena.speed===.5 ? 2 : 1;
  $("arenaPause").onclick=pause;
  $("arenaSpeed").onclick=speed;
  $("arenaCamera").onclick=camera;
  $("arenaLeave").onclick=leave;
  $("arenaWatch").hidden=false;
  let lastEntry,lastTrack;
  return {
    destroy(){
      $("arenaWatch").hidden=true;
      roster.replaceChildren();$("arenaStatus").replaceChildren();
      for(const id of ["arenaPause","arenaSpeed","arenaCamera","arenaLeave"])$(id).onclick=null;
    },
    key(e){
      if(e.ctrlKey||e.metaKey||e.altKey||e.code==="Tab"||e.code==="Enter")return;
      e.preventDefault();
      if(e.repeat)return;
      if(e.code==="KeyA"||e.code==="ArrowLeft")arena.cycle(-1);
      if(e.code==="KeyD"||e.code==="ArrowRight")arena.cycle(1);
      if(/^(Digit|Numpad)\d$/.test(e.code))arena.select((Number(e.code.at(-1))||10)-1);
      if(e.code==="KeyC")camera();
      if(e.code==="KeyV")speed();
      if(["KeyP","Space","Escape"].includes(e.code))pause();
    },
    update(paused){
      const t=arena.waiting?null:arena.current,p=t?.actor,g=arena.game;
      // Always show the live vitals, including while Osman has a photo open.
      renderRoster(g,t?.slot??-1,false,performance.now(),osmanPublicStatus(g,null));
      set($("arenaTime"),clock(Math.ceil(g.seconds)));
      set($("arenaProgress"),arena.progress);
      set($("arenaCamera"),"กล้อง "+arena.perspective);
      set($("arenaSpeed"),arena.speed+"×");
      set($("arenaPause"),paused?"ดูต่อ":"พัก");
      if(p){
        const floor=g.hospital?hospitalLevel(p.floor):dormLevel(p.floor);
        const role=skillOf(p),perk=(p.type?PERKS:HUMAN_PERKS)[p.perk];
        set($("arenaIdentity"),(arena.index+1)+" · "+role.name+" · "+(p.type?"ผี":"คน")+" "+arena.level.name+" · "+floor+" · ♥ "+(p.hearts??p.lives)+(photoDimension(p)?" · โลกภาพถ่าย":""));
        set($("arenaSkill"),role.skill+(p.recharge>0?" "+Math.ceil(p.recharge)+" วิ":"")+" / "+perk.name);
      }else{
        set($("arenaIdentity"),"กล้องโลกจริง");
        set($("arenaSkill"),"");
      }
      set($("arenaTechnique"),arena.technique);
      seats.forEach((button,i)=>{
        const actor=arena.tracks[i].actor;
        const disabled=!arena.canFollow(i);
        if(button.disabled!==disabled)button.disabled=disabled;
        if(lastTrack!==t)button.setAttribute("aria-pressed",String(!!t&&i===arena.index));
        button.classList.toggle("down",!!actor.downed||actor.hearts===0);
        set(button.lastChild,actor.escaped?"หนีแล้ว":actor.eliminated?"หมดชีวิต":photoDimension(actor)?actor.type==="osman"?"ออสมัน · โลกภาพ":"อยู่ในรูป":actor.hearts===0?"รอเกิด":skillOf(actor).name);
      });
      caps.forEach((cap,i)=>{
        if(lastTrack!==t)cap.hidden=!p||(p.type?keys[i]==="X"||keys[i]==="F"&&p.type!=="shadow":["Space","B"].includes(keys[i]));
        cap.classList.toggle("lit",!!t?.keys.has(keys[i]));
      });
      if(!t){
        for(const row of rows)row.hidden=true;
        $("arenaEmpty").hidden=false;lastTrack=null;lastEntry=null;return;
      }
      if(lastEntry===t.history[0]&&lastTrack===t)return;
      lastEntry=t.history[0];lastTrack=t;
      rows.forEach((row,i)=>{
        const event=t.history[i];row.hidden=!event;
        if(!event)return;
        set(row.children[0],clock(Math.floor(event.at)));
        set(row.children[1],event.key);
        set(row.children[2],event.label);
      });
      $("arenaEmpty").hidden=t.history.length>0;
    }
  };
}
