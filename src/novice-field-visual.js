import * as T from "three";
import { B,F1,insideHospital,hospitalPlan } from "./hospital-plan.js";
import { sight } from "./floor.js";
import { NOVICE_FIELD } from "./novice-rules.js";
import { bloodFloorY } from "./body-cues.js";
const sectors=64, rings=4, maxZones=8, R=NOVICE_FIELD.radius;
// Don't paint floating decals across an open courtyard or beyond the slab.
function hasGround(game,p){
 if(game.hospital){
   if(!insideHospital(p,game.hospital))return false;
   if(p.floor===B)return true;
   return !hospitalPlan(game.hospital,p.floor).props.some(q=>(q.kind==="stairwell"||q.kind==="lift"||p.floor===F1&&q.kind==="ramp")&&Math.abs(q.x-p.x)<q.w/2&&Math.abs(q.z-p.z)<q.d/2);
 }
 if(!game.dorm)return true;
 if(p.floor===1)return Math.abs(p.x)<30&&Math.abs(p.z)<24;
 return (Math.abs(p.x)<23&&Math.abs(p.z)<16&&(Math.abs(p.x)>=6||Math.abs(p.z)>=8))||
  p.x>=23&&p.x<27.8&&p.z>3.5&&p.z<15.5;
}
function radialLimit(game,zone,angle){
 const at=r=>({x:zone.x+Math.sin(angle)*r,z:zone.z+Math.cos(angle)*r,floor:zone.floor});
 let end=R;
 const can=r=>hasGround(game,at(r))&&sight(zone,at(r),game);
 // A ray can cross a void and reach another slab, so look at a few
 // intermediate radii too. Opaque walls are handled by the real LOS.
 let start=0;
 for(let i=1;i<=8;i++){
   const d=R*i/8;
   if(!can(d)){end=d;break;}
   start=d;
 }
 if(start===R)return R;
 for(let i=0;i<7;i++){const m=(start+end)*.5;if(can(m))start=m;else end=m;}
 return Math.max(0,start-.025);
}
export function noviceFieldGeometry(game,z){
 const xyz=[],uv=[],index=[];
 for(let i=0;i<=sectors;i++){
   const a=i/sectors*Math.PI*2,max=radialLimit(game,z,a);
   for(let j=0;j<=rings;j++){
     const r=max*j/rings,p={x:z.x+Math.sin(a)*r,z:z.z+Math.cos(a)*r,floor:z.floor};
     xyz.push(p.x,bloodFloorY(p,!!game.dorm)+.028,p.z);
     uv.push(.5+Math.sin(a)*r/(2*R),.5+Math.cos(a)*r/(2*R));
     if(i&&j){const k=i*(rings+1)+j;index.push(k-rings-2,k-1,k,k-rings-2,k,k-rings-1);}
   }
 }
 const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(index);geo.computeBoundingSphere();
 return geo;
}
export function createNoviceFields(scene){
 const pool=[];
 const mat=new T.ShaderMaterial({
  uniforms:{time:{value:0},life:{value:1}},
  transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:`varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 at;uniform float time,life;void main(){
   float r=length(at),a=atan(at.x,at.y);
   float rim=smoothstep(.965,.983,r)*(1.-smoothstep(.992,1.,r));
   float inner=smoothstep(.87,.88,r)*(1.-smoothstep(.892,.904,r));
   float glyph=pow(.5+.5*cos(a*24.),12.)*inner;
   float pulse=.75+.25*sin(time*3.-r*5.);
   float fill=(1.-smoothstep(.05,1.,r))*.14+.035;
   gl_FragColor=vec4(1.,.69,.18,life*(fill+.72*rim*pulse+.22*inner+.4*glyph));
  }`
 });
 function hide(){for(const m of pool)m.visible=false;}
 function update(game,viewer,t,allowed){
   hide();
   if(!game?.noviceZones?.length||!viewer||!allowed||viewer.hidden)return;
   let i=0;
   const signature=JSON.stringify([game.roomDoor?.closed,game.roomDoors,game.stage,game.dorm?.done.includes("unlock"),game.dorm?.curtains,game.hospital?.closed,game.hospital?.devices,game.hospital?.trolleyParked]);
   for(const z of game.noviceZones||[]){
     if(i>=maxZones)break;
     if(z.floor!==viewer.floor||Math.hypot(z.x-viewer.x,z.z-viewer.z)>55||z.remaining<=0)continue;
     let m=pool[i];
     if(!m){m=new T.Mesh(new T.BufferGeometry(),mat);m.name="novice-ground-field";m.renderOrder=1;scene.add(m);pool.push(m);
       m.onBeforeRender=()=>{mat.uniforms.life.value=m.userData.life;mat.uniformsNeedUpdate=true;};}
     const key=[z.id,z.x,z.z,z.floor,signature].join(":");
     if(m.userData.key!==key){m.geometry.dispose();m.geometry=noviceFieldGeometry(game,z);m.userData.key=key;}
     m.userData.life=Math.min(1,z.remaining/.6);m.visible=true;i++;
   }
   mat.uniforms.time.value=t;
 }
 return {hide,update};
}
