import test from "node:test";
import assert from "node:assert/strict";
import { Group, MeshBasicMaterial } from "three";
import { levels, plans, rooms, zoneAt } from "../src/dorm-plan.js";
import { bedroomFixture, buildDormLights, dormLightMap, fixtures } from "../src/dorm-lighting.js";
import { doorPlaque } from "../src/dorm-details.js";
import { dormClear } from "../src/dorm-path.js";

test("only battery modules light up without mains and each circuit restores its own tubes",()=>{
  for(const floor of levels){
    const detail=new Group(),neon=new MeshBasicMaterial();
    const update=buildDormLights(floor,{box(){}},detail,{neon});
    const lights=detail.children[0],rows=fixtures.filter(q=>q.floor===floor);
    const backup=rows.filter(q=>q.backup).length;
    assert(backup>0&&backup<rows.length);
    const game={dorm:{power:0,done:[]}};
    update(game);assert.equal(lights.count,backup);
    const version=lights.instanceMatrix.version;
    update(game);assert.equal(lights.instanceMatrix.version,version);
    for(let zone=0;zone<6;zone++){
      game.dorm.power=1<<zone;
      update(game);
      assert.equal(lights.count,rows.reduce((n,q)=>n+(zoneAt(q)===zone?2:Number(q.backup)),0));
    }
    game.dorm.power=63;update(game);assert.equal(lights.count,2*rows.length);
    game.dorm.done.push("unlock");update(game);
    assert.equal(lights.count,floor===3?backup:2*rows.length);
    lights.geometry.dispose();lights.dispose();neon.dispose();
  }
});

test("the light atlas matches installed fixtures and keeps backup and outdoor light out of bedrooms",()=>{
  const map=dormLightMap(),{data,width,height}=map.image;
  const sample=(floor,x,z)=>{
    const i=(floor-1)%2*width/2+Math.floor((x+32)*width/128);
    const j=Math.floor((floor-1)/2)*height/2+Math.floor((z+24)*height/96);
    const k=(j*width+i)*4;
    return data.subarray(k,k+4);
  };
  for(const q of fixtures){
    assert(sample(q.floor,q.x,q.z)[0]>245);
    if(q.backup)assert(sample(q.floor,q.x-(q.turn?0:.62),q.z+(q.turn?.62:0))[1]>245);
  }
  for(const r of rooms.values())if(r.bathroom){
    const {x,z}=bedroomFixture(r);
    assert(Math.abs(x-r.bathroom.x)>r.bathroom.w/2+.83);
    const [main,emergency,,sky]=sample(r.floor,x,z);
    assert(main>245);assert.equal(emergency,0);assert.equal(sky,0);
  }
  assert.equal(sample(2,8,0)[1],0,"a dark gap between emergency pools");
  assert.equal(sample(2,10.5,5)[1],0,"no leakage through a bedroom wall");
  assert.equal(sample(4,10,-9)[3],255,"exposed roof");
  assert.equal(sample(1,11.2,-3.4)[2],255,"basin contact shadow");
  map.dispose();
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
