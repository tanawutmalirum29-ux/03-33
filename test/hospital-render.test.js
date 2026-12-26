import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {hospitalPlans,levels,F1,F2,insideHospital} from "../src/hospital-plan.js";
import {furnishingContext,furnishings} from "../src/hospital-scene.js";
const ignored=new Set(["stairwell","lift","ramp"]);
const near=(p,r)=>Math.abs(p.x-r.x)<r.w/2+.01&&Math.abs(p.z-r.z)<r.d/2+.01;
const fixtures=(plan,r)=>plan.props.filter(p=>p.roomName===r.name&&near(p,r)).map(p=>furnishingContext(p,plan));
function bounds(p,floor){
  const result=[];
  function part(geo,x,y,z,mat,tint,ry=0,rz=0,rx=0){
    assert.ok(geo.index,p.kind+" indexed geometry is required for shared material batches");
    geo.rotateX(rx);geo.rotateZ(rz);geo.rotateY(ry);geo.translate(x,y,z);geo.computeBoundingBox();
    const bb=geo.boundingBox;
    assert.ok(bb&&[...bb.min.toArray(),...bb.max.toArray()].every(Number.isFinite),p.kind+" finite geometry");
    if(bb.max.y>.07&&bb.min.y<1.78)result.push(bb.clone());
    geo.dispose();
  }
  const builder={
    part,box:(x,y,z,w,h,d,...a)=>part(new T.BoxGeometry(w,h,d),x,y,z,...a),
    ball:(x,y,z,w,h,d,...a)=>part(new T.SphereGeometry(1,12,10).scale(w,h,d),x,y,z,...a),
    wire:(pts,width,color)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),18,width,6,false),0,0,0,"plain",color),
  };
  furnishings(builder,floor,{...p,x:0,z:0});
  return {
    x:Math.max(0,...result.map(b=>Math.max(-b.min.x,b.max.x))),
    z:Math.max(0,...result.map(b=>Math.max(-b.min.z,b.max.z))),
  };
}

test("every one of the 134 physical rooms resolves a department and authored furnishing",()=>{
  let rooms=0;
  for(const floor of levels){
    const plan=hospitalPlans[floor];
    for(const r of plan.rooms){
      rooms++;
      assert.ok(insideHospital(r.spawn),r.code);
      const models=fixtures(plan,r);
      assert.ok(models.some(q=>q.kind==="station"),r.code+" station");
      assert.ok(models.every(q=>typeof q.dept==="string"&&q.dept),r.code+" department");
      // Models resolve from authored props, not furniture generated at
      // collision-free but visually obstructed quest points.
      assert.ok(models.every(p=>near(p,r)),r.code);
    }
  }
  assert.equal(rooms,134);
});

test("CT/MRI/X-ray each have one primary scanner and support equipment rather than duplicates",()=>{
  const plan=hospitalPlans[F1];
  for(const [name,dep] of [["CT Scan","ct"],["MRI","mri"],["เอกซเรย์","xray"]]){
    const room=plan.rooms.find(r=>r.name===name),models=fixtures(plan,room).filter(p=>p.kind==="scanner");
    assert.ok(models.length>=2,name);
    assert.equal(models.filter(p=>p.role==="primary").length,1,name);
    assert.ok(models.every(p=>p.dept===dep),name);
    assert.ok(models.some(p=>p.role==="console"),name);
  }
});

test("every toilet has a real WC without overwriting a host-authorized shelter",()=>{
  let count=0;
  for(const f of levels){
    const plan=hospitalPlans[f];
    for(const r of plan.rooms.filter(r=>/ห้องน้ำ/.test(r.name))){
      count++;
      const models=fixtures(plan,r);
      assert.equal(models.filter(p=>p.role==="wc"||p.role==="sink-wc").length,1,r.code);
      assert.ok(models.every(p=>p.role!=="wc"||p.shelter==null),r.code);
    }
  }
  assert.equal(count,8);
  const side=fixtures(hospitalPlans[F2],hospitalPlans[F2].rooms.find(r=>r.code==="F2-059"));
  assert.ok(side.some(p=>p.model==="basin"&&p.kind==="station"));
  assert.ok(side.some(p=>p.model==="porcelain"&&p.role==="wc"&&!p.shelter));
});

test("all real cabinet/bed shelters retain their physical model, including procedure beds",()=>{
  let shelters=0;
  for(const floor of levels){
    const plan=hospitalPlans[floor];
    for(const s of plan.spots.filter(q=>q.kind==="hide"&&["shelf","bed"].includes(q.shelter?.kind))){
      const source=plan.props.find(q=>q.kind===s.shelter.kind&&q.x===s.shelter.x&&q.z===s.shelter.z);
      assert.ok(source,s.id);
      const p=furnishingContext(source,plan);shelters++;
      assert.equal(p.shelter,s.id);
      assert.ok(!["wc","coldstore","range","prep","mortuary","records","anesthesia"].includes(p.role),String(s.id));
    }
  }
  assert.ok(shelters>100);
});

test("actual procedural furniture body bounds fit authored solid footprint on every floor",()=>{
  const seen=new Set();let checked=0;
  for(const floor of levels){
    const plan=hospitalPlans[floor];
    for(const q of plan.props){
      if(ignored.has(q.kind))continue;
      const p=furnishingContext(q,plan),key=[floor,p.model,p.kind,p.w,p.d,p.dir,p.variant,p.dept,p.role,p.wallSide,!!p.shelter].join("/");
      if(seen.has(key))continue;seen.add(key);checked++;
      const b=bounds(p,floor);
      // Tiny handles, trim and lens faces can protrude a few centimetres;
      // foliage above head-height and ground paint do not obstruct bodies.
      assert.ok(b.x<=p.w/2+.09&&b.z<=p.d/2+.09,JSON.stringify({key,b,w:p.w,d:p.d}));
    }
  }
  assert.ok(checked>180,String(checked));
});
