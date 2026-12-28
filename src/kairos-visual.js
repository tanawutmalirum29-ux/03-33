import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {height} from "./stairs.js";
import {KAIROS,kairosView} from "./kairos.js";
import {photoDimension} from "./world-dimension.js";
import {actorSight} from "./floor.js";
import {makeHuman,poseHuman} from "./human-models.js";

const tau=2*Math.PI;
const {smoothstep}=T.MathUtils;

function batch(parts){
  const geometry=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  return geometry;
}

// Freeze a single watch-reading pose into one shared mesh. No live clone,
// extra animation loop, name tag, target or collision at the saved point.
function bakeEcho(materials){
  const body=makeHuman(materials,"kairos");
  poseHuman(body,{action:"kairosArm",actionProgress:.52},0,0);
  body.userData.rig.lamp.visible=false;
  body.updateMatrixWorld(true);
  const parts=[];
  body.traverseVisible(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    g.deleteAttribute("uv");g.deleteAttribute("tint");
    parts.push(g.applyMatrix4(o.matrixWorld));
  });
  return batch(parts);
}

function chapterRing(){
  const parts=[new T.RingGeometry(.556,.566,72),new T.RingGeometry(.405,.409,72)];
  for(let i=0;i<60;i++){
    const major=i%5===0,len=major?.092:.036;
    parts.push(new T.PlaneGeometry(major?.018:.006,len)
      .translate(0,.537-len/2,0).rotateZ(i*tau/60));
  }
  return batch(parts).rotateX(-Math.PI/2);
}

function echoMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,
    uniforms:{elapsed:{value:0},tint:{value:new T.Color()}},
    vertexShader:`
      varying float rim,level,depth;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        depth=-eye.z;
        level=position.y;
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:`
      uniform float elapsed;
      uniform vec3 tint;
      varying float rim,level,depth;
      void main(){
        float edge=rim*rim;
        float band=1.-smoothstep(0.,.055,abs(level-2.*fract(elapsed*.58)));
        float ripple=.72+.28*cos(level*172.-elapsed*9.);
        float fade=smoothstep(.25,.75,depth)*smoothstep(0.,.24,elapsed);
        gl_FragColor=vec4(tint+band*.22,fade*(.042+.28*edge+.18*band)*ripple);
        #include <colorspace_fragment>
      }
    `
  });
}

export function createKairosVisual(scene,materials){
  const anchors=new Map(),bursts=new Map();
  const cyan=new T.Color(0x58deed),amber=new T.Color(0xffbc6a);
  const shardGeo=new T.OctahedronGeometry(.035,0);
  const cursor=new T.Object3D();
  let ringGeo,handGeo,bodyGeo;
  function ring(){
    return ringGeo??=chapterRing();
  }
  function clock(id){
    let r=anchors.get(id);if(r)return r;
    bodyGeo??=bakeEcho(materials);
    handGeo??=batch([
      new T.PlaneGeometry(.014,.49).translate(0,.185,0),
      new T.PlaneGeometry(.021,.28).translate(0,.12,0).rotateZ(-1.65),
      new T.CircleGeometry(.034,12)
    ]).rotateX(-Math.PI/2);
    const group=new T.Group(),material=new T.MeshBasicMaterial({transparent:true,depthWrite:false});
    const dial=new T.Mesh(ring(),material),hands=new T.Mesh(handGeo,material);
    const silhouette=new T.Mesh(bodyGeo,echoMaterial());
    dial.position.y=.036;hands.position.y=.041;
    group.add(dial,hands,silhouette);scene.add(group);
    r={group,dial,hands,silhouette,material};anchors.set(id,r);return r;
  }
  function burst(key){
    let r=bursts.get(key);if(r)return r;
    const flash=new T.MeshBasicMaterial({color:0x9eeefa,transparent:true,depthWrite:false});
    const group=new T.Group(),dial=new T.Mesh(ring(),flash);
    const shards=new T.InstancedMesh(shardGeo,flash,24);
    shards.instanceMatrix.setUsage(T.DynamicDrawUsage);
    shards.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.6);
    group.add(dial,shards);scene.add(group);
    r={group,dial,shards,flash};bursts.set(key,r);return r;
  }
  function hide(){
    for(const r of anchors.values())r.group.visible=false;
    for(const r of bursts.values())r.group.visible=false;
  }
  function place(group,game,p,y){
    group.visible=true;
    group.position.set(p.x,height(game.dorm?{...p,v2:true}:p)+y,p.z);
  }
  function update(game,self,time,{enabled=true}={}){
    hide();if(!enabled||!self||game?.result)return;
    const view=kairosView(game,self);
    const visible=p=>p.floor===self.floor&&photoDimension(p)===photoDimension(self)&&actorSight(game,self,p);
    for(const a of view?.markers||[]){
      if(!visible(a))continue;
      const r=clock(a.id),elapsed=KAIROS.duration-a.remaining,urgent=a.remaining<=3;
      place(r.group,game,a,0);
      r.group.rotation.y=a.yaw+Math.PI;
      r.hands.rotation.y=tau*elapsed/KAIROS.duration;
      r.dial.scale.setScalar(.75+.25*smoothstep(elapsed,0,.27));
      r.material.color.copy(cyan).lerp(amber,urgent?.85:0);
      r.material.opacity=.70+(urgent?.20*Math.cos(a.remaining*tau):.06*Math.sin(time*3));
      const {uniforms}=r.silhouette.material;
      uniforms.elapsed.value=elapsed;
      uniforms.tint.value.copy(r.material.color);
    }
    for(const fx of view?.effects||[]){
      if(!visible(fx))continue;
      const r=burst(fx.id+":"+fx.side),u=smoothstep(fx.age,0,.8);
      const spread=fx.side==="to"?1-u:u;
      place(r.group,game,fx,.055);
      r.dial.scale.setScalar(.24+1.35*spread);
      r.dial.rotation.y=spread*2;
      r.flash.opacity=.77*(1-u);
      for(let i=0;i<r.shards.count;i++){
        const a=i*2.4+spread*3.4,radius=.13+(.55+.11*(i%4))*spread;
        cursor.position.set(Math.cos(a)*radius,.06+(i%8)*.19+.33*spread,Math.sin(a)*radius);
        cursor.rotation.set(i+spread*5,a,spread*6);
        cursor.scale.set(.65,1.1+(i%4)*.55,.65);
        cursor.updateMatrix();r.shards.setMatrixAt(i,cursor.matrix);
      }
      r.shards.instanceMatrix.needsUpdate=true;
    }
    return view;
  }
  return {hide,update};
}
