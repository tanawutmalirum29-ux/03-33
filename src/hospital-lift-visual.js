// Four persistent physical cabins. Rendering only; host owns their floor,
// interpolation, door phase and queued floor. No camera-triggered car exists.
import * as T from "three";
import * as hospital from "./hospital.js";
import {shafts,levels,levelCode,elevation} from "./hospital-plan.js";
import {FUSE_TOTAL,powerLevel} from "./power.js";
import {texture} from "./materials.js";
const dark=0x18262a,steel=0x8caaa9,ivory=0xd7d8be,teal=0x236058;
const clamp=v=>Math.max(0,Math.min(1,v));

export function liftSteel(){
  return texture(256,256,(ctx,w,h)=>{
    const ramp=ctx.createLinearGradient(0,0,w,0);
    for(const [x,c] of [[0,"#606967"],[.04,"#949995"],[.33,"#e2ddd2"],
        [.62,"#adafa8"],[.85,"#d3d0c6"],[1,"#727979"]])ramp.addColorStop(x,c);
    ctx.fillStyle=ramp;ctx.fillRect(0,0,w,h);
    for(let j=0;j<h;j++){
      ctx.fillStyle=j%3?"#13252218":"#fffbe921";
      ctx.fillRect(j*37%63,j,w-(j*19%76),1);
    }
    const dirt=ctx.createLinearGradient(0,h*.74,0,h);
    dirt.addColorStop(0,"#44341e00");dirt.addColorStop(1,"#3428149a");
    ctx.fillStyle=dirt;ctx.fillRect(0,0,w,h);
  });
}
// Both sets of leaves meet on the same centre line. The outer 15 mm
// sit behind the jamb. Draw only the exposed span of the brushed panels
// so they cannot stick through the narrow shaft walls during travel.
const leafWidth=1.36;
export function buildLiftLeaf(parent,build,side){
  const leaf=new T.Group(),d=build(leaf);
  parent.add(leaf);
  d.box(0,1.26,0,leafWidth,2.52,.105,"liftSteel",0xa2b3b4);
  d.box(0,.215,0,leafWidth,.388,.113,"plain",0x556868);
  d.box(0,.424,0,leafWidth,.022,.12,"plain",steel);
  d.box(0,1.05,0,leafWidth,.056,.126,"plain",ivory);
  d.box(-side*(leafWidth/2-.013),1.26,0,.026,2.52,.135,"plain",dark);
  d.finish();
  return {leaf,side};
}
export function placeLiftLeaf({leaf,side},open,x,z){
  const t=clamp(open);
  leaf.visible=t<1;
  leaf.scale.x=1-t;
  leaf.position.set(x+side*leafWidth*.5*(1+t),0,z);
}
export function liftCabinPresentation(h,id){
  const q=shafts[id];if(!q||!h)return null;
  const floor=levels.includes(h.cars?.[id])?h.cars[id]:levels[0];
  const y=hospital.liftCabinY?.(h,id)??elevation(floor);
  const open=clamp(hospital.liftCabinOpen?.(h,id)??hospital.liftDoorOpen?.(h,id,floor)??0);
  const trip=h.liftTrips?.[id];
  return {x:q.x,z:25.76,y,open,floor,selected:trip?.destination??floor,moving:!!trip&&Math.abs(y-elevation(floor))>.02};
}
export function createHospitalLiftCabins(scene,build,sign){
  const root=new T.Group();root.name="hospital-live-lift-cabins";scene.add(root);root.visible=false;
  const rows=[],heights=new T.Vector4();
  for(const q of shafts){
    const obj=new T.Group();obj.name="hospital-lift-cabin-"+q.id;root.add(obj);
    const b=build(obj),doors=[],lamps=[];
    // Usable interior x±1.34, z24.25..26.40. Its top is the actual
    // host floor plane, including mid-flight y. No duplicate floor.
    b.box(0,-.065,-.43,2.72,.13,2.48,"tile",ivory);
    b.box(0,2.83,-.43,2.72,.14,2.48,"plain",steel);
    b.box(0,2.725,-.43,1.79,.084,1.40,"plain",dark);
    const light=new T.Group(),panel=build(light);
    for(const side of [-1,1])panel.box(side*.417,2.683,-.43,.786,.023,1.28,"neon",0xc6e0c8);
    panel.finish();obj.add(light);
    b.box(0,1.38,.737,2.70,2.76,.10,"liftSteel",steel);
    b.box(0,.103,.679,2.58,.206,.023,"plain",dark);
    b.box(0,.95,.655,2.55,.071,.067,"plain",ivory);
    for(const side of [-1,1]){
      b.box(side*1.34,1.38,-.43,.10,2.76,2.48,"liftSteel",steel);
      b.box(side*1.285,.103,-.43,.034,.206,2.4,"plain",dark);
      b.box(side*.437,1.38,.682,.015,2.76,.019,"plain",dark);
      for(const z of [-1.045,-.083])b.box(side*1.286,1.38,z,.019,2.76,.015,"plain",dark);
      b.box(side*1.256,.95,-.43,.07,.065,2.30,"plain",ivory);
      for(const z of [-1.15,.41])b.box(side*1.278,.19,z,.048,.36,.39,"plain",teal);
      doors.push(buildLiftLeaf(obj,build,side));
    }
    b.box(0,2.66,-1.65,2.67,.28,.15,"plain",dark);
    // Genuine inside destination panel: same side/location as the host
    // interaction point x+1.20,z25.0. Each physical button has its label
    // and light; buttons are not a floor-selector floating in empty air.
    b.box(1.239,1.28,-.76,.072,.70,.45,"plain",dark);
    b.box(1.195,1.55,-.76,.035,.125,.34,"plain",0x41595a);
    b.part(new T.PlaneGeometry(.29,.093),1.173,1.55,-.76,sign("L"+(q.id+1),"#183332","#e7f6e2"),0xffffff,-Math.PI/2);
    for(let i=0;i<4;i++){
      const y=1.36-i*.112,z=-.76;
      b.part(new T.PlaneGeometry(.20,.083),1.19,y,z-.09,sign(levelCode(levels[i]),"#142628","#f0f4dc"),0xffffff,-Math.PI/2);
      b.part(new T.CylinderGeometry(.034,.034,.033,12),1.194,y,z+.079,"plain",ivory,0,Math.PI/2,0);
      const led=new T.Group(),l=build(led);
      l.box(0,0,0,.025,.041,.041,"neon",0xf5a752);l.finish();led.position.set(1.166,y,z+.079);obj.add(led);lamps.push(led);
    }
    b.finish();rows.push({obj,q,doors,lamps,light});
  }
  return {root,rows,heights,update(game,nearY=null){
    root.visible=!!game?.hospital;if(!root.visible)return;
    const powered=powerLevel(game)===FUSE_TOTAL;
    for(const row of rows){
      const pose=liftCabinPresentation(game.hospital,row.q.id);
      row.obj.visible=!!pose&&(nearY==null||Math.abs(pose.y-nearY)<7.5);
      if(!pose)continue;
      row.obj.position.set(pose.x,pose.y,pose.z);
      heights.setComponent(row.q.id,pose.y);
      row.light.visible=powered;
      for(const door of row.doors)placeLiftLeaf(door,pose.open,0,-1.65);
      for(const [i,l] of row.lamps.entries())l.visible=powered&&levels[i]===pose.selected;
    }
  }};
}
