import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { doors, fireGates, flights, levels, plans, run, storey, dormHeight } from "../src/dorm-plan.js";
import { dormClear, dormSight, slab } from "../src/dorm-path.js";
import { bedroomDoor, bedroomFrame, poseBedroomDoor } from "../src/dorm-doors.js";
import { dormStairwells, fireEscapeLocks } from "../src/dorm-stairwells.js";
import { thirdPersonCamera } from "../src/player-camera.js";
import { newGame } from "../src/game.js";
import { boxBatch } from "../src/box-batch.js";
import { dormVisibility } from "../src/dorm-visibility.js";

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
const fixture=()=>newGame([0],{dormV2:true,spawnRandom:()=>.38});
const build=group=>{
  function part(geo,x,y,z,mat,tint,ry=0,rz=0,rx=0){
    const mesh=new T.Mesh(geo);
    mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz,"YZX");
    group.add(mesh);
  }
  const box=(x,y,z,w,h,d,...args)=>part(new T.BoxGeometry(w,h,d),x,y,z,...args);
  return {box,part,finish(){}};
};

test("both faces of every closed bedroom are opaque at the sill, head and jambs, and the swing lands on its physical slab",()=>{
  for(const d of doors){
    const root=new T.Group(),b=build(root);
    bedroomFrame(d,b,b);
    const row=bedroomDoor(d,root,build);
    const pivot=row.hinge.position.clone();
    const body=row.hinge.children[0].children[0];
    poseBedroomDoor(row,true,0,false);root.updateMatrixWorld(true);
    const closed=new T.Box3().setFromObject(body);
    near(closed.min.x,d.x-d.w/2);near(closed.max.x,d.x+d.w/2);
    const ray=new T.Raycaster();
    const through=(side,y,dz)=>{
      ray.set(new T.Vector3(d.x-side*.55,y,d.z+dz),new T.Vector3(side,0,0));
      ray.far=1.1;
      return ray.intersectObject(root,true).length;
    };
    for(const side of [-1,1]){
      for(const y of [.004,.5,1.57,2.31,2.36,2.39,2.44]){
        for(const z of [.002,.017,d.d/2,d.d-.017,d.d-.002])
          assert(through(side,y,z-d.d/2),`gap at room ${d.number}, y=${y}, z=${z}`);
      }
    }
    for(let i=1;i<=18;i++){
      poseBedroomDoor(row,false,i*.01,false);root.updateMatrixWorld(true);
      assert(row.hinge.position.equals(pivot));
      const bounds=new T.Box3().setFromObject(body);
      assert(bounds.min.z>=d.z-d.d/2&&bounds.max.z<=d.z+d.d/2,"corner clears jamb");
      if(i===9)near(row.hinge.rotation.y,d.side*Math.PI/4);
    }
    const open=new T.Box3().setFromObject(body),p=slab(d);
    near(open.min.x,p.x-p.w/2);near(open.max.x,p.x+p.w/2);
    near(open.min.z,p.z-p.d/2);near(open.max.z,p.z+p.d/2);
    assert(!through(1,1.57,0));
    poseBedroomDoor(row,true,.19,true);
    near(row.hinge.rotation.y,0);
  }
});

test("an upward shoulder camera retracts at the lintel while a low lens fits through the same open door",()=>{
  const game=fixture(),p=game.players[0];
  Object.assign(p,{x:8.5,z:-.96,floor:2});
  assert(thirdPersonCamera(game,p,Math.PI/2,0).position.x>10);
  assert(thirdPersonCamera(game,p,Math.PI/2,-.59).position.x<9.8);
  for(const floor of levels)for(const room of plans[floor].rooms){
    const q=room.bathroom?.opening??room.portal;
    if(!q)continue;
    assert(dormClear(game,q.x,q.z,floor,.14,1.8),room.id);
    assert(!dormClear(game,q.x,q.z,floor,.14,2.2),room.id);
    if(room.bathroom){
      const leaf=room.bathroom.door;
      assert(!plans[floor].walls.some(w=>w.kind==="bathroom"&&
        Math.abs(w.x-leaf.x)<(w.w+leaf.w)/2&&Math.abs(w.z-leaf.z)<(w.d+leaf.d)/2));
    }
  }
});

test("nine flights meet both decks, cover the entire run and track the continuous walk height within half a step",()=>{
  for(const f of levels){
    const rows=[],labels=[];
    dormStairwells(f,{box(x,y,z,w,h,d,mat){
      assert([x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0);
      if(mat==="tread")rows.push({x,y,z,w,h,d});
    }},label=>labels.push(label));
    for(const s of flights){
      const steps=rows.filter(t=>t.x===s.x);
      if(f===4){assert.equal(steps.length,0);continue;}
      assert(labels.includes(s.id+"  ขึ้น "+(f+1)));
      near(steps[0].y+steps[0].h/2,0);
      near(steps.at(-1).y+steps.at(-1).h/2,storey);
      let edge=s.z;
      for(const step of steps){
        near(edge,step.z+step.d/2);
        edge=step.z-step.d/2;
        for(const z of [edge,step.z,step.z+step.d/2]){
          const floor=f+Number(z<=s.z-run/2);
          const y=dormHeight({x:s.x,z,floor})-(f-3)*storey;
          assert(Math.abs(y-step.y-step.h/2)<=step.h/2+1e-6);
        }
      }
      near(edge,s.z-run);
    }
  }
});

test("only the six real C entrances lock, blocking sight and bodies up to the jamb until the key is found",()=>{
  const game=fixture();
  let count=0;
  for(const f of levels){
    const signs=[];
    fireEscapeLocks(f,new T.Group(),build,(b,label,x,y,z)=>signs.push({x,z}));
    assert.equal(signs.length,fireGates[f].length);
    for(const g of fireGates[f]){
      const dir=g.up?1:-1;
      const a={x:g.x,z:g.z+dir*.5,floor:f},b={...a,z:g.z-dir*.4};
      assert(signs.some(p=>p.x===g.x&&Math.abs(p.z-g.z)<.15));
      assert(dormClear(game,a.x,a.z,f));
      assert(!dormClear(game,g.x,g.z+dir*.19,f));
      assert(!dormSight(game,a,b));
      game.dorm.done.push("fireKey");
      assert(dormClear(game,g.x,g.z,f));
      assert(dormSight(game,a,b));
      game.dorm.done.pop();
      count++;
    }
  }
  assert.equal(count,6);
  game.dorm.done.push("fireKey");
  for(const s of flights){
    assert(!dormClear(game,s.x,s.z-run,1));
    assert(!dormClear(game,s.x,s.z,4));
  }
});

test("offscreen dorm batches restore transforms and tints after a camera cut and keep sloped rail tips in view",()=>{
  const floor=new T.Group(),lens=new T.PerspectiveCamera(60,1,.05,30);
  floor.position.set(3,-storey,0);
  const batch=boxBatch(floor,{plain:new T.MeshBasicMaterial()});
  const visibility=dormVisibility();
  for(const k of [-1,1])for(let i=0;i<100;i++)
    batch.box(0,i*.01,k*6,.2,.1,.2,"plain",k===1?0x00ff00:0xff0000);
  // Its centre is beyond the side plane, but the rotated end crosses it.
  batch.box(5,0,-5,.1,.1,7,"plain",0x0000ff,Math.PI/2,0,.2);
  batch.finish(visibility.register);
  const mesh=floor.children[0];
  const pose=new T.Matrix4(),color=new T.Color();
  floor.updateMatrixWorld(true);
  function look(x,z){
    lens.position.copy(floor.position);
    lens.lookAt(x+floor.position.x,floor.position.y,z);
    lens.updateMatrixWorld(true);visibility.cull(lens);
  }
  look(0,-1);
  assert.equal(mesh.count,101);
  mesh.getColorAt(100,color);assert.equal(color.b,1);
  const version=mesh.instanceMatrix.version;
  look(0,-1);assert.equal(mesh.instanceMatrix.version,version);
  look(0,1);
  assert.equal(mesh.count,100);
  mesh.getMatrixAt(0,pose);mesh.getColorAt(0,color);
  near(pose.elements[14],6);assert.equal(color.g,1);
  look(-1,0);assert.equal(mesh.count,0);
  look(0,-1);
  assert.equal(mesh.count,101);
  mesh.getMatrixAt(0,pose);mesh.getColorAt(0,color);
  near(pose.elements[14],-6);assert.equal(color.r,1);
});
