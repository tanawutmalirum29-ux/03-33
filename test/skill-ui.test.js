import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { jobs, ghosts } from "../src/abilities.js";
import { skillPresentation, syncSkillButton } from "../src/skill-ui.js";

test("seven unique skill icons retain labels and state/countdown without changing the ability",()=>{
  const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  for(const [id,ability] of Object.entries({...jobs,...ghosts})){
    const actor={...(jobs[id]?{job:id}:{type:id}),power:0,recharge:0};
    assert.match(html,new RegExp('id="i-skill-'+id+'"'));
    let r=skillPresentation(actor);assert.equal(r.id,id);if(ability.passive){assert.equal(r.state,"passive");assert(r.disabled);assert.equal(r.range,0);assert(r.label.includes(ability.skill));continue;}assert.equal(r.state,"ready");assert.equal(r.seconds,0);assert(!r.disabled);assert(r.label.includes(ability.skill));
    r=skillPresentation(actor,true);assert(r.disabled);assert.equal(r.state,"blocked");
    Object.assign(actor,{power:ability.duration,recharge:ability.cooldown});
    r=skillPresentation(actor);assert.equal(r.state,"active");assert.equal(r.seconds,Math.ceil(ability.duration));assert.equal(r.range,1);assert(r.disabled);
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
