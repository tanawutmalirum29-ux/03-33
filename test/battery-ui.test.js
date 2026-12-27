import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { batteryPercent, updateBatteryMeter, syncTorchButton } from "../src/belt.js";
import { LIGHT_BATTERY_SECONDS, itemTypes } from "../src/inventory.js";

test("battery meters show the same rounded remaining charge and threshold colours",()=>{
  const number={textContent:""},style=new Map(),bar={dataset:{},style:{setProperty:(k,v)=>style.set(k,v)}};
  const meter={querySelector:s=>s.includes("Number")?number:bar};
  const cases=[[180,100,"good"],[90,50,"good"],[70,39,"low"],[15.2,9,"critical"],[.001,1,"critical"],[0,0,"empty"]];
  assert.equal(LIGHT_BATTERY_SECONDS,180);
  for(const [seconds,percent,level] of cases){
    assert.equal(batteryPercent({type:"light",battery:seconds}),percent);
    updateBatteryMeter(meter,percent);
    assert.equal(number.textContent,percent+"%");
    assert.equal(style.get("--battery"),percent+"%");
    assert.equal(bar.dataset.level,level);
  }
  assert.equal(batteryPercent(null),0);
});

test("all seven visual slot thumbnails are valid local WebP assets and offline bundle includes them",()=>{
  const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  assert.match(html,/class="itemPortrait"/);
  assert.match(html,/class="chargeNumber"/);
  assert.match(html,/id="torchCharge"/);
  assert.match(html,/id="torchBar"/);
  const build=readFileSync(new URL("../build.js",import.meta.url),"utf8");
  assert.match(build,/items\/.*webp/);
  for(const type of Object.keys(itemTypes)){
    const bytes=readFileSync(new URL("../public/items/"+type+".webp",import.meta.url));
    assert.equal(bytes.subarray(0,4).toString(),"RIFF");
    assert.equal(bytes.subarray(8,12).toString(),"WEBP");
    assert(bytes.length>500&&bytes.length<80000,"bounded portrait "+type);
  }
});

test("inventory slot uses only the sculpted portrait and battery, never the old vector icon",()=>{
  const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  const slot=html.match(/<template id="slot">([\s\S]*?)<\/template>/)[1];
  assert.match(slot,/<img class="itemPortrait"/);
  assert.doesNotMatch(slot,/<svg|<use|itemFallback|itemLabel/);
  assert.match(slot,/chargeNumber/);
  assert.match(slot,/chargeBar/);
  const belt=readFileSync(new URL("../src/belt.js",import.meta.url),"utf8");
  assert.doesNotMatch(belt,/itemFallback|querySelector\("use"\)|itemLabel/);
});

test("torch control permits emergency light at zero and disables only without a torch, never switches to an illicit second torch",()=>{
  const number={textContent:""},quota={textContent:""},bar={dataset:{},style:{setProperty(){}}},attrs={};
  const button={dataset:{},setAttribute:(k,v)=>attrs[k]=v,querySelector:s=>s.includes("chargeBar")?bar:s==="#torchStuns"?quota:number};
  const empty={type:"light",battery:0},full={type:"light",battery:90},p={items:[],lightStunsTotal:3,lightStunsLeft:2};
  assert(!syncTorchButton(button,p,true));assert(button.disabled);assert.equal(button.dataset.state,"missing");assert.equal(number.textContent,"–");
  p.items=[empty];assert(syncTorchButton(button,p,true));assert(!button.disabled);assert.equal(button.dataset.state,"emergency-on");assert.equal(number.textContent,"0%");assert.equal(quota.textContent,"ฉุกเฉิน 3 ม.");
  p.items.push(full);assert(syncTorchButton(button,p,true));assert.equal(button.dataset.state,"emergency-on");
  p.items=[full];assert(syncTorchButton(button,p,true));assert(!button.disabled);assert.equal(button.dataset.state,"on");assert.equal(number.textContent,"50%");assert.equal(attrs["aria-pressed"],"true");assert.equal(quota.textContent,"หยุด 2/3");
  assert(!syncTorchButton(button,p,false));assert(!button.disabled);assert.equal(button.dataset.state,"off");
  assert(!syncTorchButton(button,p,true,true));assert(!button.disabled);assert.equal(button.dataset.state,"suppressed");
  p.items=[empty];assert(syncTorchButton(button,p,true));assert(!button.disabled);assert.equal(number.textContent,"0%");
  p.items=[];assert(!syncTorchButton(button,p,true));assert(button.disabled);assert.equal(number.textContent,"–");
});
