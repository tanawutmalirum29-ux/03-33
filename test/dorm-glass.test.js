import test from "node:test";
import assert from "node:assert/strict";
import {facade,sanitary,roomDetails} from "../src/dorm-details.js";
import {plans,rooms} from "../src/dorm-plan.js";
const stub=()=>{const rows=[];return {rows,b:{box(...v){rows.push(v)}},art:{part(g,...v){g.dispose?.();rows.push(v)},wire(){},ball(){},box(){}}};};

test("V2 exterior bays use real dry glass and no legacy rain pane",()=>{
  let panes=0;
  for(const f of [1,2,3])for(const wall of plans[f].walls.filter(w=>w.kind==="outer")){
    const {rows,b}=stub();facade(wall,b);
    const glass=rows.filter(v=>v[6]==="dryGlass");
    panes+=glass.length;
    assert(!rows.some(v=>v[6]==="window"));
    for(const v of glass){
      assert(Math.abs(v[0])===23||Math.abs(v[2])===16);
      assert.equal(Math.min(v[3],v[5]),.022);
      assert.equal(v[4],1.08);
    }
  }
  assert(panes>70);
});

test("V2 bathroom washbasins use local mirror not a weather plane",()=>{
  const bedrooms=new Set(),shared=[];
  for(const f of [1,2,3])for(const p of plans[f].props.filter(p=>p.kind==="bathroom-sink")){
    const {rows,b,art}=stub();assert(sanitary(p,b,art));
    assert(!rows.some(v=>v.includes("window")));
    assert(rows.some(v=>v.includes("mirror")));
    if(p.room)bedrooms.add(p.room);else shared.push(f);
  }
  assert.equal(bedrooms.size,24);
  assert.deepEqual(shared,[1,1,2]);
});

test("V2 room decoration never creates a second bathroom doorway from the parked leaf",()=>{
  for(const r of [...rooms.values()].filter(r=>r.bathroom)){
    const {rows,b,art}=stub();
    roomDetails(r,b,art,()=>{});
    assert(!rows.some(v=>v[4]===2.24&&v[6]==="wood"));
  }
});
