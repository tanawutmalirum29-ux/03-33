import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,RULES} from "../src/game.js";
import {plans,sites,doors,flights,stairFoot,storey} from "../src/dorm-plan.js";
import {dormClear,dormSight,dormRoute,nextTurn} from "../src/dorm-path.js";
import {height} from "../src/stairs.js";

const P=(x,z,floor=1)=>({x,z,floor,v2:true});
const dt=.025;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const fixture=(ghost=false)=>{
  const g=newGame(ghost?[0,1]:[0],{dormV2:true,ghostSlot:ghost?1:null,spawnRandom:()=>.38});
  // Geometry isolation, not a chase/balance benchmark: a human-controlled
  // ghost may move, but never attacks, while the ordinary fixture sleeps.
  g.ghost.wakeRemaining=ghost?0:5000;
  if(ghost)g.ghost.active=true;
  g.dorm.done.push("unlock","fireKey");
  return g;
};
const move=(g,actor,slot,to)=>{
  const yaw=Math.atan2(actor.x-to.x,actor.z-to.z);
  const speed=slot===g.ghost.slot?RULES.ghostSpeed:RULES.walk;
  const input={yaw,pitch:0,forward:Math.min(1,gap(actor,to)/(speed*dt)),right:0};
  const before=height(actor);
  step(g,{[slot]:input},dt);
  assert.ok(dormClear(g,actor.x,actor.z,actor.floor),"actor touched solid geometry");
  assert.ok(Math.abs(height(actor)-before)<.09,"discontinuous stair Y");
};
function follow(g,actor,slot,q,label,tolerance=.32){
  assert.ok(dormClear(g,q.x,q.z,q.floor),"fixture target intersects solid "+label);
  const reached=()=>actor.floor===q.floor&&gap(actor,q)<=tolerance;
  for(let i=0;i<3000&&!reached();i++){
    const at=nextTurn(g,actor,q);
    assert.ok(at,"route unavailable "+label);
    move(g,actor,slot,at);
  }
  assert.ok(reached(),"route stuck "+label+" at "+JSON.stringify(P(actor.x,actor.z,actor.floor)));
}
function cross(g,actor,slot,to,label,tolerance=.09){
  const reached=()=>actor.floor===to.floor&&gap(actor,to)<=tolerance;
  for(let i=0;i<300&&!reached();i++)move(g,actor,slot,to);
  assert.ok(reached(),"direct crossing stuck "+label);
}
function routeMetres(g,a,b){
  const path=dormRoute(g,a,b);
  assert.ok(path.length);
  return path.slice(1).reduce((sum,q,i)=>sum+gap(q,path[i]),0);
}

test("ordinary service rooms have complete partitions; each remains accessible through its corridor",()=>{
  const g=fixture();
  for(const side of [-1,1])for(const z of [-3,3]){
    const a=P(side*13,z-.5),b=P(side*13,z+.5);
    assert.equal(dormClear(g,side*13,z,1),false);
    assert.equal(dormSight(g,a,b),false);
    assert.ok(routeMetres(g,a,b)>10,"detour through corridor");
    for(let x=10.4;x<=16.6;x+=.2)assert.equal(dormClear(g,side*x,z,1),false,"no inter-room bypass");
  }
});

test("sole deliberate 304–305 shortcut is a real traversable opening usable by both teams",()=>{
  const cases=[];
  const aDoor=doors.find(d=>d.number===304),bDoor=doors.find(d=>d.number===305);
  cases.push({name:"304–305",a:P(-14,3.5,3),b:P(-14,4.5,3),via:[
    P(aDoor.x-aDoor.side*.52,aDoor.z,3),P(bDoor.x-bDoor.side*.52,bDoor.z,3)
  ]});
  for(const c of cases){
    const g=fixture(),human=g.players[0];
    const direct=routeMetres(g,c.a,c.b),detour=routeMetres(g,c.a,c.via[0])+routeMetres(g,c.via[0],c.via[1])+routeMetres(g,c.via[1],c.b);
    assert.equal(direct,1,c.name);
    assert.ok(detour>=14,c.name+" has a meaningful alternative");
    for(let i=0;i<=20;i++)assert.ok(dormClear(g,c.a.x+(c.b.x-c.a.x)*i/20,c.a.z+(c.b.z-c.a.z)*i/20,c.a.floor),c.name);
    follow(g,human,0,c.a,c.name,.04);cross(g,human,0,c.b,c.name);cross(g,human,0,c.a,c.name);
    const h=fixture(true),ghost=h.ghost;
    follow(h,ghost,1,c.a,c.name,.04);cross(h,ghost,1,c.b,c.name);cross(h,ghost,1,c.a,c.name);
  }
});

test("all three stair shafts can be reached from spawn and each of their nine flights walked both directions",()=>{
  for(const s of flights){
    const g=fixture(),actor=g.players[0];
    const low=stairFoot(s,1,true);
    follow(g,actor,0,low,s.id+" base",.045);
    for(let floor=1;floor<4;floor++){
      const from=stairFoot(s,floor,true),to=stairFoot(s,floor+1,false);
      follow(g,actor,0,from,s.id+" lower landing "+floor,.045);
      const before=height(actor);
      cross(g,actor,0,to,s.id+" up "+floor,.045);
      assert.ok(Math.abs(height(actor)-before-storey)<.001);
    }
    for(let floor=4;floor>1;floor--){
      const from=stairFoot(s,floor,false),to=stairFoot(s,floor-1,true);
      follow(g,actor,0,from,s.id+" upper landing "+floor,.045);
      const before=height(actor);
      cross(g,actor,0,to,s.id+" down "+floor,.045);
      assert.ok(Math.abs(height(actor)-before+storey)<.001);
    }
  }
});

test("all 50 station stands, front/rear/exterior yard circuits, and closed/open bedroom doors preserve collision",()=>{
  const g=fixture(),actor=g.players[0];
  assert.equal(Object.keys(sites).length,50);
  const stations=Object.values(sites).sort((a,b)=>a.floor-b.floor||a.x-b.x||a.z-b.z);
  for(const q of stations)follow(g,actor,0,q.stand,String(q.id));
  const yard=fixture();
  const outside=[P(0,19),P(-26,18.5),P(-26,-15),P(0,-19),P(26,-15),P(26,17),P(0,19)];
  for(const q of outside)follow(yard,yard.players[0],0,q,"yard "+q.x+"/"+q.z);
  for(const d of doors){
    const reset=d.number===303?g.roomDoor:(g.roomDoors[d.number]??={});
    reset.closed=true;
    const a=P(d.x-d.side*.52,d.z,d.floor),b=P(d.x+d.side*.52,d.z,d.floor);
    assert.equal(dormClear(g,d.x,d.z,d.floor),false,String(d.number));
    assert.equal(dormSight(g,a,b),false,String(d.number));
    reset.closed=false;
    assert.ok(dormClear(g,d.x,d.z,d.floor),String(d.number));
    assert.ok(dormSight(g,a,b),String(d.number));
  }
  for(const [f,p] of Object.entries(plans))for(const prop of p.props.filter(x=>!x.walkable)){
    assert.equal(dormClear(g,prop.x,prop.z,Number(f)),false,"solid furniture "+prop.kind);
  }
});

test("stair target with same X/Z but one flight lower is approached from its own landing",()=>{
 const g=fixture(true),ghost=g.ghost;
 Object.assign(ghost,P(19.98,-9.51,3));
 const q=P(19.98,-9.51,2);
 follow(g,ghost,1,q,"B midpoint one full flight lower",.045);
});
test("two opposite stair halves on the same logical floor require the legal landing route",()=>{
 const g=fixture(),p=g.players[0];
 Object.assign(p,P(20,-9.4,2));
 follow(g,p,0,P(20,-9.6,2),"B separate half-flights",.045);
});
