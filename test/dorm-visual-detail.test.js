import assert from "node:assert/strict";
import test from "node:test";
import {rooms,plans,levels} from "../src/dorm-plan.js";
import {deskDetails,roomDetails,roomPalette,sanitary} from "../src/dorm-details.js";

function recorder(){
  const boxes=[],parts=[],wires=[],plates=[];
  return {
    boxes,parts,wires,plates,
    b:{box:(...a)=>boxes.push(a)},
    art:{part:(...a)=>parts.push(a),ball:(...a)=>parts.push(a),wire:(...a)=>wires.push(a)},
    plate:(...a)=>plates.push(a)
  };
}
test("24 private bathrooms have visibly matching sanitary fixtures and finite geometry",()=>{
  const bedrooms=[...rooms.values()].filter(r=>typeof r.id==="number");
  assert.equal(bedrooms.length,24);
  for(const room of bedrooms){
    const kinds=plans[room.floor].props.filter(p=>p.room===room.id&&["toilet","bathroom-sink","shower"].includes(p.kind));
    assert.deepEqual(kinds.map(p=>p.kind).sort(),["bathroom-sink","shower","toilet"]);
    for(const p of kinds){
      const {b,art,boxes,parts}=recorder();
      assert.equal(sanitary(p,b,art),true);
      assert.ok(boxes.length>=5 && parts.length>=1,p.kind);
      for(const [x,y,z,w,h,d] of boxes){
        assert.ok([x,y,z,w,h,d].every(Number.isFinite),p.kind);
        assert.ok(w>0&&h>0&&d>0,p.kind);
        // All rendered solids are flush or within the authored fixture
        // envelope, allowing trim/handle protrusion up to 10 cm.
        assert.ok(Math.abs(x-p.x)<p.w/2+.1&&Math.abs(z-p.z)<p.d/2+.1,p.kind);
      }
      for(const [geo,x,y,z] of parts){
        assert.ok(geo.attributes.position.count>0&&[x,y,z].every(Number.isFinite));
        geo.dispose();
      }
    }
  }
});

test("room identity palette is unique and every bedroom emits finite decor",()=>{
  const bedrooms=[...rooms.values()].filter(r=>typeof r.id==="number");
  assert.equal(new Set(bedrooms.map(r=>roomPalette(r.id).join("/"))).size,24);
  for(const r of bedrooms){
    const {b,art,plate,boxes,parts,wires}=recorder();
    roomDetails(r,b,art,plate);
    assert.ok(boxes.length>=24,r.id);
    assert.ok(parts.length>=2,r.id);
    assert.ok(wires.length>=1,r.id);
    for(const [x,y,z,w,h,d] of boxes){
      assert.ok([x,y,z,w,h,d].every(Number.isFinite),r.id);
      assert.ok(w>0&&h>0&&d>0,r.id);
    }
    for(const [geom] of parts)geom.dispose();
  }
});

test("all authored desk details construct without undefined colors or coordinates",()=>{
  for(const f of levels)for(const p of plans[f].props){
    if(!["desk","tape","radio","monitor","table"].includes(p.kind))continue;
    const {b,art,plate,boxes,parts}=recorder();
    deskDetails(p,b,art,plate);
    for(const a of boxes){
      assert.ok(a.slice(0,6).every(Number.isFinite),p.id);
      assert.ok(typeof a[7]==="number"&&Number.isFinite(a[7]),p.id);
    }
    for(const [geo] of parts)if(geo?.dispose)geo.dispose();
  }
});

test("equipment motion observes synchronized work id only and hides on interrupt or hunter view",async()=>{
  const {newGame}=await import("../src/game.js");
  const {sites}=await import("../src/dorm-plan.js");
  const {equipmentWorkVisible:visible}=await import("../src/dorm-scene.js");
  const {dormClear,dormSight}=await import("../src/dorm-path.js");
  const g=newGame([0,1],{dormV2:true,spawnRandom:()=>.3});
  g.dorm.done.push("unlock","fireKey");
  for(const [id,site] of [
    ["tools","ห้องช่าง"],["spare","ซักรีด"],["extra","รปภ."],
    ["breaker","ไฟฟ้า"],["frontKey","แผงฉุกเฉินนอกหอ"],["roofRelay","ห้องเครื่อง"],
    ["tape",312],["report","ล็อบบี้"],["footage","CCTV"]
  ]){
    const at=sites[site],worker=g.players[0],viewer=g.players[1];
    Object.assign(worker,at.stand,{work:{id}});
    Object.assign(viewer,at.stand);
    assert.equal(visible(g,viewer,false,false,id,at),true,id);
    assert.equal(visible(g,worker,false,false,id,at),true,id);
    assert.equal(visible(g,viewer,true,false,id,at),false,id+" hunter");
    assert.equal(visible(g,viewer,false,true,id,at),false,id+" scene");
    assert.equal(visible(g,{...viewer,camera:0},false,false,id,at),false,id+" camera");
    assert.equal(visible(g,{...viewer,floor:at.floor===1?2:1},false,false,id,at),false,id+" floor");
    assert.equal(visible(g,{...viewer,x:viewer.x+9},false,false,id,at),false,id+" distant");
    if(id==="CCTV"||id==="tape"){
      let blocked;
      for(let dx=-4;dx<=4&&!blocked;dx+=.5)for(let dz=-4;dz<=4&&!blocked;dz+=.5){
        const q={...viewer,x:viewer.x+dx,z:viewer.z+dz};
        if(Math.hypot(dx,dz)<=6&&dormClear(g,q.x,q.z,q.floor)&&!dormSight(g,q,at.stand))blocked=q;
      }
      assert.ok(blocked,id+" authored wall sample");
      assert.equal(visible(g,blocked,false,false,id,at),false,id+" behind wall");
    }
    worker.downed=true;
    assert.equal(visible(g,viewer,false,false,id,at),false,id+" downed");
    delete worker.downed;delete worker.work;
    assert.equal(visible(g,viewer,false,false,id,at),false,id+" canceled");
  }
});

test("every drawer has an authored furniture parent and only survivor-visible opened state moves it",async()=>{
  const {drawers}=await import("../src/dorm-plan.js");
  const {newGame,stateFor}=await import("../src/game.js");
  const {drawerParentFor,drawerOpenedForView,exitVisualReady}=await import("../src/dorm-scene.js");
  const g=newGame([0,1],{dormV2:true,ghostSlot:2,spawnRandom:()=>.3});
  assert.equal(drawers.length,84);
  for(const q of drawers){
    const p=drawerParentFor(q);
    assert.ok(p,"drawer "+q.index);assert.equal(p.floor,q.floor);
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<=.8);
    assert.equal(drawerOpenedForView(g,q.index,false,false),false);
  }
  g.dorm.opened.push(17);
  assert.equal(drawerOpenedForView(stateFor(g,0),17,false,false),true);
  assert.equal(drawerOpenedForView(g,17,true,false),false);
  assert.equal(drawerOpenedForView(g,17,false,true),false);
  assert.equal(drawerOpenedForView({dorm:{}},17,false,false),false);
  g.dorm.done.push("report");
  g.team.time=0;
  g.exitOpenings={front:{elapsed:25,open:false,owner:null}};
  assert.equal(exitVisualReady(g,"front"),false);
  g.exitOpenings.front={elapsed:50,open:true,owner:null};
  assert.equal(exitVisualReady(g,"front"),true);
  assert.equal(exitVisualReady(g,"rear"),false);
});

test("host-authored local incidents are time, floor, sight and reduced-effects gated",async()=>{
  const {newGame}=await import("../src/game.js");
  const {sites}=await import("../src/dorm-plan.js");
  const {localDormIncident}=await import("../src/dorm-scene.js");
  const {dormClear,dormSight}=await import("../src/dorm-path.js");
  const g=newGame([0],{dormV2:true,spawnRandom:()=>.3});
  const at=sites[202],viewer={...at.stand};
  g.team.time=100.5;g.dorm.incident={site:202,cue:"hauntGlass",time:100};
  assert.equal(localDormIncident(g,viewer,false,false,false)?.age,.5);
  assert.equal(localDormIncident(g,viewer,false,false,true),null);
  assert.equal(localDormIncident(g,viewer,true,false,false),null);
  assert.equal(localDormIncident(g,viewer,false,true,false),null);
  assert.equal(localDormIncident(g,{...viewer,camera:0},false,false,false),null);
  assert.equal(localDormIncident(g,{...viewer,floor:3},false,false,false),null);
  assert.equal(localDormIncident(g,{...viewer,x:viewer.x+9},false,false,false),null);
  let blocked;
  for(let dx=-4;dx<=4&&!blocked;dx+=.5)for(let dz=-4;dz<=4&&!blocked;dz+=.5){
    const q={...viewer,x:viewer.x+dx,z:viewer.z+dz};
    if(dormClear(g,q.x,q.z,q.floor)&&!dormSight(g,q,at.stand))blocked=q;
  }
  assert.ok(blocked);
  assert.equal(localDormIncident(g,blocked,false,false,false),null);
  g.team.time=103;
  assert.equal(localDormIncident(g,viewer,false,false,false),null);
  g.team.time=99;
  assert.equal(localDormIncident(g,viewer,false,false,false),null);
});

test("all 24 room-light mask indices match the Dorm V2 shader footprint",async()=>{
  const {readFile}=await import("node:fs/promises");
  const {rooms,bedroomDepth,bedroomWidth}=await import("../src/dorm-plan.js");
  const shader=await readFile(new URL("../src/materials.js",import.meta.url),"utf8");
  // Read the actual shader expression so an obsolete 3m/9m constant can't
  // accidentally pass a parallel JavaScript calculation.
  assert.match(shader,/step\(abs\(pos\.x\),15\.5\)\*step\(abs\(pos\.z\),12\.\)/);
  assert.match(shader,/floor\(\(pos\.z\+12\.\)\/4\.\)/);
  assert.equal(bedroomDepth,5.5);assert.equal(bedroomWidth,4);
  const privateRooms=[...rooms.values()].filter(r=>typeof r.id==="number");
  assert.equal(privateRooms.length,24);
  for(const r of privateRooms){
    const bit=Math.min(5,Math.max(0,Math.floor((r.z+12)/4)))+(r.x>=0?6:0);
    assert.equal(bit,r.id%100-1,r.id);
    assert.ok(Math.abs(r.x)-r.w/2>=10&&Math.abs(r.x)+r.w/2<=15.5);
    assert.ok(Math.abs(r.z)+r.d/2<=12);
  }
});
