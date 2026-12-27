import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { jobs } from "../src/abilities.js";
import { HUMAN_PERKS } from "../src/survivor-perks.js";
import { syncUseButton, perkStatus } from "../src/survivor-ui.js";
import { skillPresentation } from "../src/skill-ui.js";

const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
test("each survivor perk and job resolves to its own icon in the shared sprite",()=>{
  const artwork=new Set();
  for(const [prefix,items] of [["perk",HUMAN_PERKS],["skill",jobs]]){
    for(const id of Object.keys(items)){
      const ref="i-"+prefix+"-"+id;
      const icons=[...html.matchAll(new RegExp('<g id="'+ref+'"[^>]*>(.*?)</g>',"gs"))];
      assert.equal(icons.length,1,ref);
      assert(!artwork.has(icons[0][1]),ref);
      artwork.add(icons[0][1]);
    }
  }
});

test("passive status is local, clears without a perk and distinguishes active effects from cooldowns",()=>{
  assert.equal(perkStatus({}),null);
  for(const [perk,def] of Object.entries(HUMAN_PERKS)){
    assert.deepEqual(perkStatus({perk}),{name:def.name,detail:def.detail,state:"passive",seconds:0});
  }
  const p={perk:"adrenaline",adrenalineTime:2.1,adrenalineWait:58.1,adrenalinePending:true};
  assert.equal(perkStatus(p).state,"active");assert.equal(perkStatus(p).seconds,3);
  p.adrenalinePending=false;
  assert.equal(perkStatus(p).state,"cooldown");assert.equal(perkStatus(p).seconds,59);
  assert.equal(perkStatus({perk:"instinct",instinctTime:1}).state,"active");
  assert.equal(perkStatus({perk:"hope",hopeActive:true}).state,"active");
  const actor={job:"runner",recharge:jobs.runner.cooldown*.85/2,perk:"mastery"};
  assert.equal(skillPresentation(actor).range,.5);
});

function actionFixture(){
  const style=new Map(),icon={},caption={};
  const button={dataset:{},classList:{toggle(){}},querySelector:k=>k==="use"?icon:caption,
    style:{getPropertyValue:k=>style.get(k),setProperty:(k,v)=>style.set(k,v)},
    getAttribute(k){return this[k];},setAttribute(k,v){this[k]=v;}};
  icon.getAttribute=button.getAttribute;icon.setAttribute=button.setAttribute;
  return {button,icon,caption,style};
}

test("context changes update glyph, label and availability without replacing the button",()=>{
  const {button,icon,caption}=actionFixture();
  for(const [kind,label,ready,image,text=label] of [
    ["pickup","หยิบ",true,"play-pickup"],["busy","ไม่ว่าง",false,"play-wait"],
    ["rescue","ช่วย",true,"perk-solidarity"],["lift","เลือกชั้น",true,"hunt-lift","ลิฟต์"],
    ["useWard","ใช้ยันต์",true,"perk-devotion"],["locked","ใช้ไม่ได้",false,"hunt-lock","ล็อก"],
    ["timing","จับจังหวะ",true,"play-timing"],[null,"ใช้",false,"play-hand"]
  ]){
    syncUseButton(button,kind,label,ready);
    assert.equal(button.disabled,!ready);assert.equal(button.dataset.state,ready?"ready":"blocked");
    assert.equal(icon.href,"#i-"+image);assert(html.includes('id="i-'+image+'"'));
    assert.equal(caption.textContent,text);assert(button["aria-label"].startsWith(label+" · E"));
  }
});

test("opening uses the existing action button for host progress and restores the interaction after cancellation",()=>{
  const {button,caption,style}=actionFixture();
  for(const label of ["0%","48%","99%"]){
    syncUseButton(button,"opening",label,true,label+" · เดินออกเพื่อหยุด");
    assert.equal(button.dataset.state,"opening");assert.equal(caption.textContent,label);
    assert.equal(style.get("--exit-fill"),label);assert.equal(button.disabled,false);
    assert.match(button["aria-label"],/เดินออก/);
  }
  syncUseButton(button,"repair","ทำต่อ",true);
  assert.equal(button.dataset.state,"ready");assert.equal(caption.textContent,"ทำต่อ");
});

test("SOS cooldown counts down on the same disabled action button then restores its label",async()=>{
 const {syncRescueCallButton}=await import("../src/survivor-ui.js");
 const {button,caption,icon}=actionFixture();
 for(const n of [5,4.1,3,2,1,.01,0]){
   syncRescueCallButton(button,n);
   assert.equal(button.disabled,n>0);
   assert.equal(caption.textContent,n>0?Math.ceil(n)+" วิ":"ขอความช่วยเหลือ");
   assert.equal(button.dataset.rescueCooldown,n>0?"true":"false");
   assert.equal(icon.href,"#i-perk-solidarity");
 }
});
