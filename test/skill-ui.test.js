import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { jobs, ghosts } from "../src/abilities.js";
import { skillPresentation, syncSkillButton } from "../src/skill-ui.js";

test("all unique skill icons retain labels and state/countdown without changing the ability",()=>{
  const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  for(const [id,ability] of Object.entries({...jobs,...ghosts})){
    const actor={...(jobs[id]?{job:id}:{type:id}),power:0,recharge:0};
    assert.match(html,new RegExp('id="i-skill-'+id+'"'));
    let r=skillPresentation(actor);assert.equal(r.id,id);if(ability.passive){assert.equal(r.state,"passive");assert(r.disabled);assert.equal(r.range,0);assert(r.label.includes(ability.skill));continue;}assert.equal(r.state,"ready");assert.equal(r.seconds,0);assert(!r.disabled);assert(r.label.includes(ability.skill));
    r=skillPresentation(actor,true);assert(r.disabled);assert.equal(r.state,"blocked");
    if(ability.custom){assert.match(html,/id="cursedDollControls"/);continue;}
    if(id==="medic"){
      assert.equal(ability.cooldown,0);assert.equal(ability.duration,0);continue;
    }else if(id==="roman"){
      actor.romanAiming=true;r=skillPresentation(actor);assert.equal(r.state,"active");assert.equal(r.seconds,0);assert.equal(r.remaining,3);assert(!r.disabled);delete actor.romanAiming;
      actor.romanUses=3;r=skillPresentation(actor);assert.equal(r.remaining,0);assert(r.disabled);delete actor.romanUses;
    }else if(id==="engineer"){
      actor.taskLinkActive=true;r=skillPresentation(actor);assert.equal(r.state,"active");assert.equal(r.seconds,0);assert(!r.disabled);delete actor.taskLinkActive;
    }else if(id==="shadow"){
      actor.shadowActive=true;r=skillPresentation(actor);assert.equal(r.state,"active");assert.equal(r.seconds,0);assert(!r.disabled);actor.shadowActive=false;
    }else if(id==="journalist"){
      Object.assign(actor,{photoAiming:true,photoProgress:1});
      r=skillPresentation(actor);assert.equal(r.state,"active");assert.equal(r.seconds,3);assert.equal(r.remaining,2);assert(!r.disabled);
      delete actor.photoAiming;delete actor.photoProgress;
    }else{
      Object.assign(actor,{power:ability.duration,recharge:ability.cooldown});
      r=skillPresentation(actor);assert.equal(r.state,"active");assert.equal(r.seconds,Math.ceil(ability.duration));assert.equal(r.range,1);assert(r.disabled);
    }
    Object.assign(actor,{power:0,recharge:9.2});r=skillPresentation(actor);assert.equal(r.state,"cooldown");assert.equal(r.seconds,10);assert.equal(r.range,9.2/ability.cooldown);
    actor.recharge=.3;r=skillPresentation(actor);assert.equal(r.seconds,1);assert(r.disabled);
    actor.recharge=0;r=skillPresentation(actor);assert.equal(r.state,"ready");assert(!r.disabled);
  }
});
test("button uses absolute icon/countdown layers and no note-specific rules for skill",()=>{
 const css=readFileSync(new URL("../public/style.css",import.meta.url),"utf8");
 assert.doesNotMatch(css,/#hud\.reading[^\n{]*#skill/);
 assert.match(css,/#skill\s*\{[\s\S]*?width:var\(--skill-size\); height:var\(--skill-size\)/);
 const attrs=new Map(),iconAttrs=new Map(),style=new Map(),count={textContent:""};
 const btn={dataset:{},style:{getPropertyValue:k=>style.get(k),setProperty:(k,v)=>style.set(k,v)},getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),querySelector:s=>s==="use"?{getAttribute:k=>iconAttrs.get(k),setAttribute:(k,v)=>iconAttrs.set(k,v)}:count,disabled:false,title:""};
 const p={job:"runner",recharge:24,power:0};syncSkillButton(btn,p);
 assert.equal(count.textContent,"24");assert.equal(iconAttrs.get("href"),"#i-skill-runner");assert.equal(style.get("--cooldown"),"360deg");assert(btn.disabled);
 p.recharge=0;syncSkillButton(btn,p);assert.equal(count.textContent,"");assert.equal(style.get("--cooldown"),"0deg");assert(!btn.disabled);
});

test("limited skill badge is distinct from cooldown and remains at zero",()=>{
 const attrs=new Map(),iconAttrs=new Map(),style=new Map(),count={textContent:""},uses={hidden:true,textContent:""};
 const btn={dataset:{},style:{getPropertyValue:k=>style.get(k),setProperty:(k,v)=>style.set(k,v)},getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),querySelector:s=>s==="use"?{getAttribute:k=>iconAttrs.get(k),setAttribute:(k,v)=>iconAttrs.set(k,v)}:s===".skillUses"?uses:count,disabled:false,title:""};
 for(const p of [{job:"novice",noviceCharges:5,noviceUses:1},{job:"guard",guardUses:1}]){
  Object.assign(p,{power:0,recharge:0});
  const start=syncSkillButton(btn,p);assert.equal(uses.hidden,false);assert.equal(uses.textContent,start.remaining);assert.equal(count.textContent,"");
  p.power=8;p.recharge=30;syncSkillButton(btn,p);assert.equal(count.textContent,"8");assert.equal(uses.textContent,start.remaining);
  p.power=0;p.recharge=19.25;syncSkillButton(btn,p);assert.equal(count.textContent,"20");assert.equal(uses.textContent,start.remaining);
  p.guardUses=3;p.noviceUses=5;p.recharge=0;syncSkillButton(btn,p);assert.equal(uses.textContent,0);assert.equal(uses.hidden,false);assert.equal(count.textContent,"");assert.equal(btn.disabled,true);
 }
 syncSkillButton(btn,{job:"runner"});assert.equal(uses.hidden,true);
 const css=readFileSync(new URL("../public/style.css",import.meta.url),"utf8");
 assert.match(css,/#skill\s*\{[^}]*overflow:visible/);
 assert.match(css,/#skill \.skillUses\s*\{[^}]*right:-3px;top:-3px/);
 assert.match(css,/#skill \.skillUses\s*\{[^}]*border-radius:50%/);
});

test("role descriptions are concise and omit charge counts; actual skill badges retain counts",async()=>{
 const {PERKS}=await import("../src/ghost-perks.js");
 assert.equal(jobs.blind.detail,"มองเห็นระยะสั้น เคาะไม้เท้าเพื่อหาตำแหน่ง เห็นผี 9 วิ เพื่อนเห็น4 วิ ผีในระยะอาจได้ยิน · คูลดาวน์ 30 วิ");
 assert.equal(jobs.guard.detail,"พุ่งตรง5 เมตร ชนผีจะทำให้สตั้น 2.2 วิ ไม่ทะลุสิ่งกีดขวาง · คูลดาวน์ 28 วิ");
 for(const i of [...Object.values(jobs),...Object.values(ghosts),...Object.values(PERKS)])assert.doesNotMatch(i.detail,/(?:ใช้(?:ได้)?\s*\d+\s*ครั้ง|\d+\s*ครั้ง\/รอบ)/);
 assert.equal(skillPresentation({job:"guard"}).remaining,3);
 assert.equal(skillPresentation({job:"journalist"}).remaining,2);
 assert.equal(skillPresentation({job:"novice",noviceCharges:5}).remaining,5);
});

 test("every timed ability ends in its real base cooldown, including shared doll cooldown",async()=>{
 const {PERKS}=await import("../src/ghost-perks.js"),{HUMAN_PERKS}=await import("../src/survivor-perks.js");
 for(const a of [...Object.values(jobs),...Object.values(ghosts)])if(a.cooldown>0)assert(a.detail.endsWith(`คูลดาวน์${a.custom?"ร่วม":""} ${a.cooldown} วิ`),a.name);
 for(const [key,seconds] of Object.entries({golden:45,revenge:20,trace:150,listen:35}))assert(PERKS[key].detail.endsWith(`คูลดาวน์ ${seconds} วิ`));
 assert(HUMAN_PERKS.adrenaline.detail.endsWith("คูลดาวน์ 60 วิ"));
 assert(!jobs.electrician.detail.includes("คูลดาวน์"));assert(!ghosts.doll.detail.includes("คูลดาวน์"));
 });
