import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { itemTypes } from "../src/inventory.js";
import { itemModels,paintItemModel } from "../src/item-models.js";
import { buildDrops,paintItem } from "../src/loot.js";

const plain=new T.MeshBasicMaterial(),neon=new T.MeshBasicMaterial();
function modelBuilder(obj,record=[]){
  const batches=new Map();
  function part(g,x,y,z,material,tint=0xffffff,ry=0,rz=0,rx=0){
    record.push({material,tint});
    g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);
    const paint=new T.Color(tint).convertLinearToSRGB(),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)paint.toArray(rgb,i);
    g.setAttribute("tint",new T.Float32BufferAttribute(rgb,3));
    const m=material==="plain"?plain:material==="neon"?neon:material;
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(g);
  }
  return {part,
    box(x,y,z,w,h,d,...args){part(new T.BoxGeometry(w,h,d),x,y,z,...args);},
    finish(){for(const [m,gs] of batches){const merged=mergeGeometries(gs);assert(merged,"same runtime builder attributes");obj.add(new T.Mesh(merged,m));gs.forEach(g=>g.dispose());}}
  };
}
const sign=()=>new T.MeshBasicMaterial();
const types=Object.keys(itemTypes);

test("eight item models have physical detail, dark material, stable dimensions and preserved discovery halos",()=>{
  assert.deepEqual(Object.keys(itemModels).sort(),[...types].sort());
  const distinct=new Set();
  for(const type of types){
    const obj=new T.Group(),parts=[],halos=[];
    const b=modelBuilder(obj,parts);
    paintItem(type,b,obj,(...args)=>halos.push(args),sign);
    b.finish();
    assert(parts.length>=12,type+" sculpted surface details");
    assert(parts.every(p=>p.material!=="neon"),type+" object must not glow itself");
    const b3=new T.Box3().setFromObject(obj,true),size=b3.getSize(new T.Vector3());
    assert(size.length()<.81&&size.length()>.30,type+" same pickup item footprint");
    assert(b3.min.y>-.29&&b3.max.y<.29,type+" retains floating pickup height");
    assert(size.z<.40,type+" fits furniture");
    let tris=0;
    obj.traverse(o=>{
      if(!o.isMesh)return;
      tris+=o.geometry.index.count/3;
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
      assert(o.geometry.attributes.normal.array.every(Number.isFinite));
      assert.equal(o.geometry.attributes.position.count,o.geometry.attributes.tint.count);
    });
    assert(tris<6000,type+" static mesh mobile triangle budget "+tris);
    distinct.add([size.toArray().map(v=>v.toFixed(2)).join(","),tris].join(":"));
    if(["key","fuse","ward","log","film","medkit"].includes(type)){
      assert.equal(halos.length,1,type+" discoverability halo");
      assert(halos[0][4]>=1&&halos[0][4]<=1.32);
      assert(halos[0][7]>=.48&&halos[0][7]<=.70);
    }else assert.equal(halos.length,0);
    const before=obj.children.length;
    assert.equal(paintItemModel("invalid",modelBuilder(obj),sign),false);
    assert.equal(obj.children.length,before);
  }
  assert.equal(distinct.size,8);
});

test("dropped item meshes reuse the model pool, stay at their world points and hide on other floors",()=>{
  const scene=new T.Group();
  const update=buildDrops(scene,obj=>modelBuilder(obj),()=>{},sign);
  const p={x:0,z:-8,floor:3};
  const drop=(type,id,x,floor=3)=>({type,item:{type,id},x,z:-9,floor});
  update({drops:[drop("key",1,.2),drop("fuse",2,.5)]},p,1);
  const group=scene.children[0],key=group.children[0],fuse=group.children[1];
  assert.equal(group.children.length,2);assert(key.visible&&fuse.visible);
  assert.equal(key.position.x,.2);
  const models=new Set(group.children);
  update({drops:[drop("key",1,-.2,2),drop("fuse",2,-.5)]},p,1.2);
  assert(!key.visible&&fuse.visible);
  update({drops:[drop("key",3,.1),drop("fuse",2,.4)]},p,2);
  assert.equal(group.children.length,2);assert.deepEqual(new Set(group.children),models);
  assert(key.visible&&fuse.visible);
  assert.equal(key.position.x,.1);
  update({drops:[drop("key",3,.1),drop("key",4,.3)]},p,3);
  assert.equal(group.children.length,3);
  assert.equal(group.children[2].children[0].children[0].geometry,key.children[0].children[0].geometry,"same type reuses geometry");
  update(null,p,4);
  assert(group.children.every(o=>!o.visible));
});

test("all eight thumbnails are small original transparent 256px WebPs and distinct",()=>{
  const hashes=new Set();
  for(const type of types){
    const data=readFileSync(new URL("../public/items/"+type+".webp",import.meta.url));
    assert.equal(data.toString("ascii",0,4),"RIFF");
    assert.equal(data.toString("ascii",8,12),"WEBP");
    assert.equal(data.toString("ascii",12,16),"VP8X",type+" has alpha and extended dimensions");
    assert(data.readUInt8(20)&0x10,type+" transparent alpha");
    assert.equal(data.readUIntLE(24,3)+1,256);
    assert.equal(data.readUIntLE(27,3)+1,256);
    assert(data.length>1000&&data.length<20000,type+" lightweight thumbnail");
    hashes.add(createHash("sha256").update(data).digest("hex"));
  }
  assert.equal(hashes.size,8);
});
