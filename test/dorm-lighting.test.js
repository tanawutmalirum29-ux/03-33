import test from "node:test";
import assert from "node:assert/strict";
import { Group, MeshBasicMaterial } from "three";
import { levels, plans, rooms, zoneAt } from "../src/dorm-plan.js";
import { bedroomFixture, buildDormLights, dormLightMap, dormVoltages, fixtures, mainsOn } from "../src/dorm-lighting.js";
import { complete } from "../src/dorm-quests.js";
import { ambientPool, FEAR_RULES, fearConditions } from "../src/fear.js";
import { newGame } from "../src/game.js";
import { doorPlaque } from "../src/dorm-details.js";
import { dormClear } from "../src/dorm-path.js";

test("battery modules survive a blackout and each circuit restores only its working tubes",()=>{
  for(const floor of levels){
    const detail=new Group(),neon=new MeshBasicMaterial();
    const update=buildDormLights(floor,{box(){}},detail,{neon});
    const lights=detail.children[0],rows=fixtures.filter(q=>q.floor===floor);
    const backup=rows.filter(q=>q.backup).length;
    const working=rows.filter(q=>!q.broken).length;
    assert(working>0&&working<rows.length);
    assert(backup>0&&backup<rows.length);
    const game={dorm:{power:0,done:[]}};
    update(game);assert.equal(lights.count,backup);
    const version=lights.instanceMatrix.version;
    update(game);assert.equal(lights.instanceMatrix.version,version);
    for(let zone=0;zone<6;zone++){
      game.dorm.power=1<<zone;
      update(game);
      assert.equal(lights.count,rows.reduce((n,q)=>n+(zoneAt(q)===zone&&!q.broken?2:Number(q.backup)),0));
    }
    game.dorm.power=63;update(game);assert.equal(lights.count,2*working);
    game.dorm.done.push("unlock");update(game);
    assert.equal(lights.count,floor===3?backup:2*working);
    lights.geometry.dispose();lights.dispose();neon.dispose();
  }
});

test("steady and variable light maps match their fixtures without leaking into bedrooms",()=>{
  const map=dormLightMap(),variable=dormLightMap({variable:true});
  const sample=(floor,x,z,layer=map)=>{
    const {data,width,height}=layer.image;
    const i=(floor-1)%2*width/2+Math.floor((x+32)*width/128);
    const j=Math.floor((floor-1)/2)*height/2+Math.floor((z+24)*height/96);
    const k=(j*width+i)*4;
    return data.subarray(k,k+4);
  };
  for(const q of fixtures){
    const fixed=sample(q.floor,q.x,q.z)[0],pulse=sample(q.floor,q.x,q.z,variable);
    if(q.broken)assert(Math.max(fixed,...pulse.slice(0,3))<10);
    else if(q.track>=0)assert(pulse[q.track]>245&&fixed<30);
    else assert(fixed>245);
    if(q.backup){
      const layer=q.track>=0?variable:map;
      assert(sample(q.floor,q.x-(q.turn?0:.62),q.z+(q.turn?.62:0),layer)[q.track>=0?3:1]>245);
    }
  }
  for(const r of rooms.values())if(r.bathroom){
    const {x,z}=bedroomFixture(r);
    assert(Math.abs(x-r.bathroom.x)>r.bathroom.w/2+.83);
    const [main,emergency,,sky]=sample(r.floor,x,z);
    assert(sample(r.floor,x,z,variable).every(c=>c===0));
    assert(main>245);assert.equal(emergency,0);assert.equal(sky,0);
  }
  assert.equal(sample(2,8,0)[1],0,"a dark gap between emergency pools");
  assert.equal(sample(2,10.5,5)[1],0,"no leakage through a bedroom wall");
  assert.equal(sample(4,10,-9)[3],255,"exposed roof");
  assert.equal(sample(1,11.2,-3.4)[2],255,"basin contact shadow");
  map.dispose();variable.dispose();
});

test("repairing all six breakers leaves failed fixtures dark and a working torch still lights the player",()=>{
  const g=newGame([0],{dormV2:true}),p=g.players[0];
  g.dorm.spares=6;
  assert.equal(fixtures.filter(q=>q.broken).length,23);
  assert.equal(fixtures.filter(q=>q.track>=0).length,9);
  for(let i=0;i<6;i++){
    assert(complete(g,"breaker",i,p));
    const rows=fixtures.filter(q=>zoneAt(q)===i);
    assert(rows.some(q=>q.broken)&&rows.some(q=>!q.broken));
    for(const q of fixtures)assert.equal(mainsOn(g,q),!q.broken&&zoneAt(q)<=i);
  }
  assert.equal(g.dorm.power,63);assert.equal(g.installed,6);assert.equal(g.dorm.spares,0);
  for(const q of fixtures)assert.equal(ambientPool(g,q)>=FEAR_RULES.litPool,!q.broken);
  Object.assign(p,{floor:2,x:8,z:0,light:false});
  assert(!fearConditions(g,0).lit);
  assert(fearConditions(g,0,{light:true}).lit);
  for(const [floor,x,z] of [[2,20,-8],[1,0,18],[4,0,0]])
    assert.equal(ambientPool(g,{floor,x,z}),.76,"independent stair and outdoor lighting");
  p.x=-8;g.team.time=2.2;
  assert(fearConditions(g,0).ambient,"brief flicker does not reset recovery");
});

test("shared dips modulate only failing tubes, keep battery light, and stop under reduced effects",()=>{
  const g={dorm:{power:2,done:[]},team:{time:1}};
  const detail=new Group(),neon=new MeshBasicMaterial();
  const update=buildDormLights(2,{box(){}},detail,{neon});
  const mesh=detail.children[0];
  update(g);
  const old=mesh.instanceColor.array.slice(),matrix=mesh.instanceMatrix.version;
  const normal=dormVoltages(g),reduced=dormVoltages(g,true);
  g.team.time=2.2;update(g);
  const dip=dormVoltages(g);
  assert(dip[0]<normal[0]*.2);
  assert.deepEqual(dip.slice(1),normal.slice(1));
  assert.deepEqual(dormVoltages({dorm:{elapsed:2.2}}),dip);
  assert.deepEqual(dormVoltages(g,true),reduced);
  const changes=mesh.instanceColor.array.filter((value,i)=>value!==old[i]);
  assert.equal(changes.length,6,"two RGB tubes, one fixture");
  assert.equal(mesh.instanceMatrix.version,matrix);
  g.team.time=3.8;update(g);
  const reserve=mesh.instanceColor.array.filter((value,i)=>value!==old[i]);
  assert.equal(reserve.length,3,"only the unpowered wing's amber module dips now");
  assert(reserve.every(value=>value>0));
  g.team.time=5.6;update(g);
  assert.deepEqual(mesh.instanceColor.array,old);
  update(g,reduced);
  const version=mesh.instanceColor.version;
  for(let i=0;i<400;i++){
    g.team.time=i*.1;
    const v=dormVoltages(g);
    assert(v[3]>=.5&&v.every(x=>x>=0&&x<=1));
    update(g,dormVoltages(g,true));
  }
  assert.equal(mesh.instanceColor.version,version);
  mesh.geometry.dispose();mesh.dispose();neon.dispose();
});

test("small identification plates fit solid wall on both sides, clear of the doorway",()=>{
  const labels=[];
  for(const r of rooms.values()){
    const {doors,walls}=plans[r.floor],door=doors.find(d=>d.number===r.id);
    doorPlaque(r,door,{box(){}},(text,x,y,z,width,angle)=>{
      labels.push(text);
      assert(width<=(door ? .45 : .7)&&y<1.8);
      for(const side of [-1,1]){
        const X=x+Math.cos(angle)*side*width/2,Z=z-Math.sin(angle)*side*width/2;
        assert(walls.some(w=>w.kind==="wall"&&Math.abs(X-w.x)<=w.w/2+.035&&Math.abs(Z-w.z)<=w.d/2+.035),text);
      }
    });
  }
  for(const floor of levels)for(const d of plans[floor].doors)assert(labels.includes(String(d.number)));
  assert(labels.includes("ห้องน้ำ")&&labels.includes("ห้องไฟฟ้า"));
  assert(!labels.includes("พื้นที่ไฟไหม้")&&!labels.includes("พิธีกรรม"));
});

test("the two public WC approaches, sinks and maintenance cabinet keep body clearance",()=>{
  const game={dorm:{cartZ:0,done:[]}};
  for(const x of [13.1,15.2]){
    for(let z=-6;z>=-7.84;z-=.04)assert(dormClear(game,x,z,1,.26));
    assert(!dormClear(game,x,-8.49,1));
  }
  for(const x of [11.2,12.23]){
    assert(dormClear(game,x,-4.27,1,.26));
    assert(!dormClear(game,x,-3.45,1,.26));
  }
  for(let x=9.5;x<=15.01;x+=.05)assert(dormClear(game,x,-6,1,.26));
});
