import test from "node:test";
import assert from "node:assert/strict";
import { finishDown } from "../src/rescue.js";
import { newGame, step, RULES, removePlayer } from "../src/game.js";
import {
  LIGHT_BATTERY_SECONDS, activeLight, addItem, issueInitialLight, dropItem, pickUpDrop, nearbyDrop,
  lightCharge, lightPercent, usableLight, canIlluminate, lightRange,
} from "../src/inventory.js";

const input=(light=true,more={})=>({yaw:0,pitch:0,forward:0,right:0,run:false,light,...more});
const approx=(actual,expected)=>assert(Math.abs(actual-expected)<1e-7,`expected ${expected}, got ${actual}`);

test("only host elapsed gameplay with an actually lit torch drains the 180-unit battery at 0.25 units/second",()=>{
  const g=newGame(),p=g.players[0],item=activeLight(p);
  assert.equal(item.battery,LIGHT_BATTERY_SECONDS);
  assert.equal(lightPercent(item),100);
  assert(usableLight(p));
  step(g,{0:input()},12);
  approx(lightCharge(item),177);
  // With no new packet, the host's last on state is still illuminating.
  step(g,{},3);
  approx(lightCharge(item),176.25);
  step(g,{0:input(false)},40);
  step(g,{},10);
  approx(lightCharge(item),176.25);
  assert(!p.light);
  // Hidden, monitoring, eliminated, or ended scenes are not illumination.
  Object.assign(p,{hidden:301,hideTime:0,quiet:30,light:true});
  step(g,{0:input()},1);
  approx(lightCharge(item),176.25);
  Object.assign(p,{hidden:0,camera:0,light:true});
  step(g,{0:input()},1);
  approx(lightCharge(item),176.25);
  Object.assign(p,{camera:null,eliminated:true,light:false,lives:0});
  step(g,{0:input()},1);
  approx(lightCharge(item),176.25);
  p.eliminated=false;
  g.result="lost";
  step(g,{0:input()},1);
  approx(lightCharge(item),176.25);
  assert.equal(lightCharge({type:"ward",battery:100}),0);
  assert.equal(lightCharge({type:"light",battery:Infinity}),0);
  assert.equal(lightCharge({type:"light",battery:999}),LIGHT_BATTERY_SECONDS);
  assert.equal(lightCharge({type:"light",battery:-1}),0);
});

test("cloaked Blackout leaves torch usable at normal drain and cannot be frozen",()=>{
  const g=newGame([0,1],{ghostSlot:1,ghostType:"blackout"}),p=g.players[0],item=activeLight(p);
  Object.assign(p,{x:0,z:-8,floor:3,yaw:0,light:true,shield:RULES.shield});
  Object.assign(g.ghost,{x:0,z:-12,floor:3,type:"blackout",power:2,active:true,delay:0,stun:0});
  assert(p.light);
  step(g,{0:input()},.5);
  approx(lightCharge(item),179.875);assert(!g.ghost.frozen);
  for(let i=0;i<60;i++)step(g,{0:input()},.025);
  approx(lightCharge(item),179.5);
  // Cross the floating-point expiry on the next host tick.
  step(g,{0:input()},.025);
  assert(!g.ghost.frozen);
  approx(lightCharge(item),179.49375);
  for(let i=0;i<78;i++)step(g,{0:input()},.025);
  assert(!g.ghost.frozen);
  step(g,{0:input()},.025);assert(g.ghost.frozen);
  approx(lightCharge(item),179.49375-79*.025*RULES.flashlightGhostDrain);
  step(g,{0:input()},.5);
  approx(lightCharge(item),179.49375-(79*.025+.5)*RULES.flashlightGhostDrain);
});

test("the sole torch switches to emergency at zero and never freezes a ghost with forged replacement input",()=>{
  const g=newGame([0,1],{ghostSlot:1}),p=g.players[0],first=activeLight(p);
  assert.equal(addItem(g,"light",p),null);
  first.battery=.3;
  const malicious=input(true,{battery:180,items:[{id:first.id,type:"light",battery:180}],recharge:true,lightCharge:999});
  step(g,{0:malicious},1.2);
  approx(lightCharge(first),0);
  assert.equal(activeLight(p).id,first.id);
  assert(p.light&&!usableLight(p)&&canIlluminate(p));assert.equal(lightRange(p),3);
  assert.equal(lightPercent(activeLight(p)),0);
  step(g,{0:malicious},1);
  assert(p.light);
  assert.equal(lightCharge(first),0);
  // An empty battery only illuminates three metres no matter what a guest claims;
  // all ghost types continue moving under gaze with an empty light.
  Object.assign(p,{x:0,z:-8,yaw:0,pitch:0,light:true,shield:8});
  for(const type of ["warden","blackout","doll"]){
    Object.assign(g.ghost,{x:0,z:-12,floor:3,type,active:true,delay:0,stun:0});
    step(g,{0:malicious,1:input(false,{forward:1,yaw:Math.PI})},.05);
    assert(p.light&&!g.ghost.frozen);
    assert(g.ghost.z>-12);
  }
});

test("destroy permanently invalidates the light epoch, ground pickup and reissue; another survivor retains their own torch",()=>{
  const g=newGame([0,1,2],{ghostSlot:2}),a=g.players[0],b=g.players[1],item=activeLight(a),own=activeLight(b);
  item.battery=37.125;own.battery=51.5;
  step(g,{0:input(true,{lightLife:0})},.025);assert(a.light);
  step(g,{0:input(true,{drop:item.id,lightLife:0})},.025);
  assert(!a.light&&!usableLight(a));assert.equal(a.lightEpoch,1);
  assert(!g.drops.some(d=>d.item.id===item.id));assert.equal(activeLight(a),null);
  assert.equal(addItem(g,"light",a),null);assert.equal(issueInitialLight(g,a),null);
  // Even a host fixture with a malformed legacy ground item may neither
  // advertise nor pick up that item. No guest packet can resurrect it.
  g.drops.push({x:a.x,z:a.z,floor:a.floor,item});
  assert.equal(nearbyDrop(g,a),null);assert(!pickUpDrop(g,a,item.id));
  step(g,{0:input(true,{use:item.id,lightLife:0,battery:180}),1:input(false)},.1);
  assert(!a.light);assert.equal(activeLight(a),null);assert.equal(activeLight(b),own);
  approx(lightCharge(own),51.5);
  Object.assign(b,{x:0,z:-9,floor:3,yaw:0,light:false,shield:0});
  Object.assign(g.ghost,{x:0,z:-9.4,floor:3,type:"warden",active:true,delay:0,stun:0});
  step(g,{0:input(false),1:input(false),2:input(false,{yaw:Math.PI,attack:true})},RULES.windup+.1);
  assert.equal(b.hits,1);assert.equal(b.lives,1);
  assert.equal(activeLight(b),own);approx(lightCharge(own),51.5);
  removePlayer(g,1);assert(!g.drops.some(d=>d.item.id===own.id));
});
test("the final partial timeout tick cannot spend more illumination than remaining gameplay time",()=>{
  const g=newGame(),item=activeLight(g.players[0]);
  g.seconds=.375;
  step(g,{0:input()},1);
  approx(lightCharge(item),179.90625);
  assert.equal(g.result,"lost");
  step(g,{0:input()},10);
  approx(lightCharge(item),179.90625);
});

test("a survivor bot conserves charge between threats and never seeks or recovers replacement flashlights",()=>{
  const g=newGame([0,1,2],{ghostSlot:0,botSlots:[1],difficulty:"hard"});
  const p=g.players[1],battery=activeLight(p),teammate=g.players[2];
  for(let n=0;n<50;n++)step(g,{2:input(false)},.02);
  approx(lightCharge(battery),180);
  assert(!p.light,"host-owned survivor switches its torch off during safe navigation");
  // Introduce a nearby actual ghost, not a synthetic bot input packet.
  Object.assign(p,{x:0,z:-8,floor:3,yaw:0});
  Object.assign(g.ghost,{x:0,z:-11,floor:3,active:true,delay:0,stun:0});
  for(let n=0;n<12&&!p.light;n++)step(g,{2:input(false)},.02);
  assert(p.light);
  assert(lightCharge(battery)<180);
  battery.battery=0;
  g.ghost.active=false;
  Object.assign(teammate,{x:0,z:-6,floor:3,yaw:0});
  const spare=activeLight(teammate);spare.battery=42;
  assert(dropItem(g,teammate,spare.id));
  assert(!g.drops.some(d=>d.item.id===spare.id));
  g.drops.push({x:p.x,z:p.z,floor:p.floor,item:spare});
  for(let n=0;n<150;n++)step(g,{1:input(true,{battery:180}),2:input(false)},.05);
  assert.equal(lightCharge(battery),0);
  assert(!p.items.some(i=>i.id===spare.id));assert(!p.light);

});

test("a powered beam freezes each ghost, drains only the aiming torch at the reduced ghost-beam rate, and releases on exhaustion",()=>{
  for(const type of ["warden","doll","blackout"]){
    const game=newGame([0,1,2],{ghostSlot:2,ghostType:type});
    const a=game.players[0],b=game.players[1],g=game.ghost;
    Object.assign(a,{x:0,z:-7,floor:3});Object.assign(b,{x:.5,z:-7,floor:3});
    Object.assign(g,{x:0,z:-10,floor:3,active:true,delay:0});
    const move=input(false,{forward:1,yaw:Math.PI});
    for(let i=0;i<79;i++)step(game,{0:input(),1:input(true,{yaw:Math.PI}),2:input(false,{yaw:Math.PI})},.025);
    assert(!g.frozen);
    step(game,{0:input(),1:input(true,{yaw:Math.PI}),2:move},.025);
    assert(g.frozen);assert.equal(g.z,-10);
    approx(lightCharge(activeLight(a)),180-2*RULES.flashlightGhostDrain);approx(lightCharge(activeLight(b)),179.5);
    activeLight(a).battery=.5;
    step(game,{0:input(),1:input(false),2:move},.2);
    assert(!g.frozen&&a.light&&g.z>-10);approx(lightCharge(activeLight(a)),0);
  }
});

test("ordinary drops retain their exact item identity, destroying the active torch selects no spare",()=>{
  const g=newGame(),p=g.players[0],a=activeLight(p),ward=p.items.find(i=>i.type==="ward");
  a.battery=25;
  step(g,{0:input()},1);assert.equal(activeLight(p),a);approx(a.battery,24.75);
  assert(dropItem(g,p,ward.id));assert(g.drops.some(d=>d.item===ward));
  assert.equal(activeLight(p),a);assert(p.light);
  assert(dropItem(g,p,a.id));assert(!p.light&&!usableLight(p));assert.equal(activeLight(p),null);
  assert(!g.drops.some(d=>d.item.id===a.id));assert(!dropItem(g,p,a.id));
  assert.equal(addItem(g,"light",p),null);
});

test("all survivors start with the torch switched off and retain full charge before input",()=>{
  for(const options of [{},{ghostSlot:3,botSlots:[2],careers:{0:"runner",1:"medic",2:"blind"}},{careers:{0:"guard"}}]){
    const game=newGame([0,1,2,3],options);
    for(const p of Object.values(game.players)){
      assert.equal(p.light,false);
      assert.equal(lightCharge(activeLight(p)),180);assert.equal(p.items.filter(i=>i.type==="light").length,1);
    }
    step(game,{},.5);
    for(const p of Object.values(game.players)){
      assert.equal(p.light,false);
      assert.equal(lightCharge(activeLight(p)),180);assert.equal(p.items.filter(i=>i.type==="light").length,1);
    }
  }
});

test("final-heart down switches off without recharging, rejects old-life input and permits a fresh toggle after rescue",()=>{
  const game=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=game.players[0],item=activeLight(p);
  Object.assign(p,{x:0,z:-6,floor:3,yaw:Math.PI,hits:1,lives:1,lightEpoch:0});
  Object.assign(game.players[1],{x:14.2,z:-10,floor:2});
  Object.assign(game.ghost,{x:0,z:-6.4,floor:3,active:true,delay:0});
  const old={...input(true,{yaw:Math.PI}),lightLife:0};
  step(game,{0:old,2:input(false,{yaw:Math.PI,attack:true})},RULES.windup+.1);
  assert.equal(p.hits,1);assert(p.downed);finishDown(game,p);
  assert.equal(p.light,false);
  const remaining=item.battery;
  for(let i=0;i<5;i++)step(game,{0:old},.1);
  assert.equal(p.light,false);
  approx(item.battery,remaining);
  step(game,{0:{...old,light:false,lightLife:1}},.1);
  assert.equal(p.light,false);
  step(game,{0:{...old,lightLife:1}},.1);
  assert.equal(p.light,true);
  approx(item.battery,remaining-.025);
});

// The new balance changes only the special aiming drain, not the ordinary
// battery capacity, beam timing, or existing perk multipliers.
test("ghost beam lasts 1.5 times its previous continuous duration while ordinary torch lasts 720 seconds",()=>{
 approx(LIGHT_BATTERY_SECONDS/RULES.flashlightDrain,720);
 approx(LIGHT_BATTERY_SECONDS/RULES.flashlightGhostDrain,21.6);
 approx(RULES.flashlightGhostDrain*1.5,12.5);
});
