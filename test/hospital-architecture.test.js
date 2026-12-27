import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {B,F1,F2,ROOF,levels,cores,ceiling,elevation,STAIR_RUN,hospitalPlans,hospitalStairHeight} from "../src/hospital-plan.js";
import {buildHospitalDoors} from "../src/hospital-doors.js";
import {createHospitalLighting,hospitalLamps,buildHallLights,updateHallFlicker} from "../src/hospital-lighting.js";
import {buildLiftLeaf,placeLiftLeaf} from "../src/hospital-lift-visual.js";
import {buildHospitalTower} from "../src/hospital-stairwell.js";
import {hospitalFlight,hospitalTreadHeight,flightWidth,flightOffset} from "../src/hospital-treads.js";
import {shadowStairSurfaces,shadowSurfaceHeight} from "../src/shadow-stairs.js";
import {bloodFloorY} from "../src/body-cues.js";

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" vs "+b);
const material=new T.MeshBasicMaterial();
function build(group){
  function part(geometry,x,y,z,mat,tint,ry=0,rz=0,rx=0){
    const mesh=new T.Mesh(geometry,material);
    mesh.rotation.set(rx,ry,rz,"YZX");
    mesh.position.set(x,y,z);group.add(mesh);
  }
  return {part,box:(x,y,z,w,h,d,...rest)=>part(new T.BoxGeometry(w,h,d),x,y,z,...rest),finish(){}};
}

test("closed hospital leaves cover both sides of every opening on the first frame, including lintels and seals",()=>{
  let checked=0;
  for(const floor of levels){
    const plan=hospitalPlans[floor],group=new T.Group(),frame=new T.Group();
    const set=buildHospitalDoors(group,build(frame),build,plan,floor);
    const closed=Object.fromEntries(plan.doors.map(q=>[q.id,true]));
    set({closed},1);
    group.updateMatrixWorld(true);frame.updateMatrixWorld(true);
    for(const q of plan.doors){
      const root=group.getObjectByName(q.id),W=Math.max(q.w,q.d);
      const panels=[];
      root.traverseVisible(o=>{if(o.isMesh)panels.push(o);});
      assert(panels.length,q.id);
      const faces=frame.children.filter(o=>Math.hypot(o.position.x-q.x,o.position.z-q.z)<W/2+.2);
      const ray=new T.Raycaster();
      ray.far=2;
      for(const side of [-1,1]){
        const direction=new T.Vector3(0,0,-side).applyQuaternion(root.quaternion);
        for(const u of [-W/2+.002,-W/4,-.0001,.0001,W/4,W/2-.002]){
          for(const y of [.005,.41,1.72,2.307,2.345,2.48,ceiling(floor)-.03]){
            ray.set(root.localToWorld(new T.Vector3(u,y,side)),direction);
            assert(ray.intersectObjects([...panels,...faces],false).length,q.id+" gap at "+[side,u,y]);
          }
        }
      }
      checked++;
    }
    set({closed:{}},1.1);
    group.updateMatrixWorld(true);
    for(const q of plan.doors){
      const root=group.getObjectByName(q.id),bounds=new T.Box3().setFromObject(root);
      assert(root.visible,q.id);
      const size=bounds.getSize(new T.Vector3());
      assert((q.w>q.d?size.z:size.x)<=Math.min(q.w,q.d)+1e-6,q.id+" hardware outside pocket");
    }
    set({closed:{}},1.44);
    assert(group.children.every(r=>!r.visible),"passage clear after slide");
    set({closed},1.99);
    assert(group.children.every(r=>r.visible),"immediate resync on returning to floor");
  }
  assert.equal(checked,160);
});

test("the lift aperture follows host progress without exposing panels outside the shaft",()=>{
  const group=new T.Group(),doors=[-1,1].map(side=>buildLiftLeaf(group,build,side));
  for(const t of [0,.1,.5,.999,1,.4,0])for(const d of doors){
    placeLiftLeaf(d,t,17,24);
    assert.equal(d.leaf.visible,t<1);
    if(t===1)continue;
    const {min,max}=new T.Box3().setFromObject(d.leaf);
    const left=d.side<0;
    close(left?min.x:max.x,17+d.side*1.36);
    close(left?max.x:min.x,17+d.side*1.36*t);
  }
});

test("all four towers match the tread overlays and smooth walking plane up and down through the turns",()=>{
  const boxes=[];
  buildHospitalTower({box:(x,y,z,w,h,d)=>boxes.push({x,y,z,w,h,d}),part(){}});
  for(const core of cores)for(const floor of [B,F1,F2]){
    const {count,rise,run,top}=hospitalFlight(floor);
    const {surfaces}=shadowStairSurfaces({hospital:{}},{x:core.x,z:core.z,floor});
    close(run*count,STAIR_RUN);
    for(const side of [-1,1]){
      const x=side*flightOffset,level=floor+Number(side>0);
      const at=d=>({x:core.x+x,z:core.z+core.dir*d,floor:level});
      for(let i=0;i<count;i++){
        const d=(i+.5)*run,p=at(d),y=elevation(floor)+top(side,i);
        const step=boxes.find(b=>b.x===x&&b.z===d&&b.w===flightWidth&&Math.abs(b.y+b.h/2-y)<1e-6);
        assert(step);
        close(step.d,run);close(step.h,rise);
        close(hospitalStairHeight(p),y);
        close(hospitalTreadHeight(p),y);
        close(bloodFloorY(p,false),y);
        close(shadowSurfaceHeight(p),y);
        assert(surfaces.some(v=>v.floor===level&&v.x===p.x&&v.z===p.z&&Math.abs(v.y-y)<1e-6));
      }
      close(hospitalTreadHeight(at(0)),elevation(level));
      close(Math.abs(hospitalTreadHeight(at(.001))-elevation(level)),rise/2);
      close(hospitalTreadHeight(at(5.5)),elevation(floor)+ceiling(floor)/2);
    }
  }
  assert.equal(hospitalFlight(ROOF),undefined);
});

test("each fuse enables only its tubes and light pools, leaving broken lamps dark",()=>{
  const game={installed:0,hospital:{lights:{}}},light=createHospitalLighting();
  const {width,height,data}=light.map.image;
  function pixel(f,x,z){
    const i=Math.floor(((f-B)%2+.5+x/144)*width/2);
    const j=Math.floor((Math.floor((f-B)/2)+.5+z/124)*height/2);
    return (j*width+i)*4;
  }
  function brightness(f,x,z){
    const k=pixel(f,x,z);
    return Math.max(data[k],f===ROOF?0:data[k+3])+data[k+1];
  }
  const circuits=[B,F1,F2].map(f=>{
    const staticMeshes=new T.Group(),tubes=new T.Group();
    const set=buildHallLights(tubes,build(staticMeshes),build,f);
    return {f,tubes,set};
  });
  for(const power of [0,1,2,0]){
    game.installed=power;
    light.update(game);
    const version=light.map.version;
    light.update(game);
    assert.equal(light.map.version,version,"no upload on unchanged frames");
    let total=0;
    for(const {f,tubes,set} of circuits){
      set(game);
      let lit=0;
      for(const q of hospitalLamps[f]){
        const on=q.circuit<=power;
        const visible=tubes.children.some(g=>g.visible&&g.children.some(m=>Math.hypot(m.position.x-q.x,m.position.z-q.z)<.2));
        assert.equal(visible,on);
        assert.equal(brightness(f,q.x,q.z)>30,on);
        assert.equal(data[pixel(f,q.x,q.z)+3]>200,on&&q.flicker);
        if(on)lit++;
      }
      total+=lit;
      assert(lit>0&&lit<hospitalLamps[f].length*2/3);
      if(power===0)assert(lit<=hospitalLamps[f].length/3);
    }
    assert.equal(total,[42,69,96][power]);
    for(const f of levels)for(const r of hospitalPlans[f].rooms)if(r.style!=="lobby"){
      assert.equal(brightness(f,r.x,r.z),0,r.code);
      assert.equal(data[pixel(f,r.x,r.z)+3],f===ROOF?255:0,r.code);
    }
  }
  // Test every room, including manual overrides and the open reception.
  for(const f of levels){
    const {rooms}=hospitalPlans[f];
    game.hospital.lights=Object.fromEntries(rooms.map(r=>[r.code,true]));
    light.update(game);
    for(const r of rooms)assert(brightness(f,r.x,r.z)>200,r.code);
  }
  const ward=hospitalPlans[F2].rooms[4],next=hospitalPlans[F2].rooms[5];
  game.hospital.lights={[ward.code]:true};
  light.update(game);
  assert(brightness(F2,ward.x,ward.z)>200);
  assert.equal(brightness(F2,next.x,next.z),0);
  game.hospital.lights={};
  light.update(game);
  assert.equal(brightness(F2,ward.x,ward.z),0);
});

test("hospital starters drop individual powered tubes, with a steady reduced-effects view",()=>{
  const outages=[B,F1,F2].map(()=>new T.Vector3());
  for(const f of [B,F1,F2]){
    const tubes=new T.Group(),set=buildHallLights(tubes,build(new T.Group()),build,f);
    const lamps=hospitalLamps[f],unstable=lamps.filter(q=>q.flicker);
    assert.equal(unstable.length,5);
    const fixtures=lamps.filter(q=>q.circuit<3).map(q=>({
      q,root:tubes.children.find(g=>g.children.some(m=>Math.hypot(m.position.x-q.x,m.position.z-q.z)<.2))
    }));
    for(const installed of [0,1,2]){
      const game={installed},outage=outages[f-B],dipped=new Set();
      for(let frame=0;frame<240;frame++){
        const t=frame/20;
        updateHallFlicker(outages,t,false);
        set(game,outage);
        for(const {q,root} of fixtures){
          // The shader uses the outage radius. Only the selected tube may lose its pool.
          const off=q.flicker&&Math.hypot(q.x-outage.x,q.z-outage.y)<outage.z;
          if(q.flicker&&outage.z&&!off)assert(Math.hypot(q.x-outage.x,q.z-outage.y)>2*outage.z);
          assert.equal(root.visible,q.circuit<=installed&&!off);
          if(q.circuit<=installed&&!root.visible)dipped.add(q);
        }
        updateHallFlicker(outages,t,true);
        assert.equal(outage.z,0);
        set(game,outage);
        for(const {q,root} of fixtures)assert.equal(root.visible,q.circuit<=installed);
      }
      assert.deepEqual(dipped,new Set(unstable.filter(q=>q.circuit<=installed)));
    }
  }
});
