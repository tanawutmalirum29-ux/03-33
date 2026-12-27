// Development-only transparent inventory portraits. Bundle this entry
// with esbuild and load in a browser; then call captureItemThumbnails().
// All geometry comes from the actual runtime models in item-models.js.
// Neutral photographic light is deliberately used for UI readability.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { itemModels,paintItemModel } from "../src/item-models.js";
import { drawSignText } from "../src/sign-text.js";

function itemBuilder(group,plain){
  const batches=new Map();
  function part(g,x,y,z,mat,tint=0xffffff,ry=0,rz=0,rx=0){
    g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);
    const color=new T.Color(tint);
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    g.setAttribute("color",new T.BufferAttribute(colors,3));
    const m=typeof mat==="string"?plain:mat;
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(g);
  }
  return {part,
    box(x,y,z,w,h,d,...args){part(new T.BoxGeometry(w,h,d),x,y,z,...args);},
    finish(){for(const [m,gs] of batches){const merged=mergeGeometries(gs);if(!merged)throw Error("item thumbnail merge failed");group.add(new T.Mesh(merged,m));gs.forEach(g=>g.dispose());}}
  };
}
function sign(text,bg,fg){
  const canvas=document.createElement("canvas");canvas.width=256;canvas.height=96;
  const c=canvas.getContext("2d");
  c.fillStyle=bg;c.fillRect(0,0,256,96);c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(6,6,244,84);c.fillStyle=fg;
  drawSignText(c,text,256,96);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:1});
}
const setups={
  light:{roll:-.27,view:[.57,.42,1]},
  ward:{roll:.05,view:[.23,.11,1]},
  fuse:{roll:.20,view:[.48,.39,1]},
  key:{roll:-.21,view:[.31,.14,1]},
  tape:{roll:.07,view:[.31,.29,1]},
  log:{roll:-.09,view:[.34,.23,1]},
  film:{roll:.06,view:[.26,.33,1]},
  medkit:{roll:-.05,view:[.44,.42,1]}
};
export function captureItemThumbnails(size=256){
  const canvas=document.createElement("canvas");
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:"low-power"});
  renderer.setPixelRatio(1);renderer.setSize(size,size,false);
  renderer.setClearColor(0,0);
  renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
  scene.add(new T.HemisphereLight(0xf2f5ee,0x777f86,2.05));
  const key=new T.DirectionalLight(0xffebcc,2.55);key.position.set(-1.5,2.1,2.6);scene.add(key);
  const rim=new T.DirectionalLight(0xb0ddf5,1.2);rim.position.set(1,-.22,-2.3);scene.add(rim);
  const fill=new T.DirectionalLight(0xffffff,.55);fill.position.set(2,.5,1.4);scene.add(fill);
  const plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,metalness:.09});
  const result={};
  for(const type of Object.keys(itemModels)){
    const obj=new T.Group(),b=itemBuilder(obj,plain),setup=setups[type];
    paintItemModel(type,b,sign);b.finish();
    obj.rotation.z=setup.roll;scene.add(obj);obj.updateMatrixWorld(true);
    const world=new T.Box3().setFromObject(obj,true),origin=world.getCenter(new T.Vector3());
    camera.position.copy(origin).add(new T.Vector3(...setup.view).normalize().multiplyScalar(2.5));camera.lookAt(origin);camera.updateMatrixWorld(true);
    // Project the actual world-space vertices to fit the silhouette
    // without an excessive border or clipped trailing film / bookmark.
    const bounds=new T.Box2(),v=new T.Vector3(),uv=new T.Vector2();
    obj.traverse(m=>{if(!m.isMesh)return;const p=m.geometry.attributes.position;
      for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).applyMatrix4(camera.matrixWorldInverse);uv.set(v.x,v.y);bounds.expandByPoint(uv);}
    });
    const c=bounds.getCenter(new T.Vector2()),s=Math.max(bounds.max.x-bounds.min.x,bounds.max.y-bounds.min.y)*.58;
    camera.left=c.x-s;camera.right=c.x+s;camera.bottom=c.y-s;camera.top=c.y+s;camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    result[type]=canvas.toDataURL("image/webp",.94);
    scene.remove(obj);obj.traverse(m=>{if(m.isMesh){m.geometry.dispose();if(m.material!==plain){m.material.map?.dispose();m.material.dispose();}}});
    // Optional manual preview when opening the capture page.
    if(document.body){const img=new Image();img.alt=type;img.width=128;img.src=result[type];document.body.append(img);}
  }
  plain.dispose();renderer.dispose();
  return result;
}
window.captureItemThumbnails=captureItemThumbnails;
