// Four persistent physical cabins. Rendering only; host owns their floor,
// interpolation, door phase and queued floor. No camera-triggered car exists.
import * as T from "three";
import * as hospital from "./hospital.js";
import {shafts,levels,levelCode,elevation} from "./hospital-plan.js";
const dark=0x18262a,steel=0x8caaa9,ivory=0xd7d8be,teal=0x236058;
const clamp=v=>Math.max(0,Math.min(1,v));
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
  const rows=[];
  for(const q of shafts){
    const obj=new T.Group();obj.name="hospital-lift-cabin-"+q.id;root.add(obj);
    const b=build(obj),doors=[],lamps=[];
    // Usable interior x±1.34, z24.25..26.40. Its top is the actual
    // host floor plane, including mid-flight y. No duplicate floor.
    b.box(0,-.065,-.43,2.72,.13,2.48,"tile",ivory);
    b.box(0,2.83,-.43,2.72,.14,2.48,"plaster",steel);
    b.box(0,2.715,-.43,1.62,.045,1.32,"neon",0xc6e0c8);
    b.box(0,1.38,.737,2.70,2.76,.10,"plaster",steel);
    b.box(0,.95,.655,2.55,.071,.067,"plain",ivory);
    for(const side of [-1,1]){
      b.box(side*1.34,1.38,-.43,.10,2.76,2.48,"plaster",steel);
      b.box(side*1.256,.95,-.43,.07,.065,2.30,"plain",ivory);
      for(const z of [-1.15,.41])b.box(side*1.278,.19,z,.048,.36,.39,"plain",teal);
      const leaf=new T.Group();obj.add(leaf);const d=build(leaf);
      d.box(0,1.26,0,1.33,2.52,.105,"plaster",steel);
      d.box(0,1.05,.06,1.29,.051,.039,"plain",ivory);
      d.box(-side*.65,1.26,.055,.027,2.51,.04,"plain",dark);
      d.finish();doors.push({leaf,side});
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
    b.finish();rows.push({obj,q,doors,lamps});
  }
  return {root,rows,update(game,nearY=null){
    root.visible=!!game?.hospital;if(!root.visible)return;
    for(const row of rows){
      const pose=liftCabinPresentation(game.hospital,row.q.id);
      row.obj.visible=!!pose&&(nearY==null||Math.abs(pose.y-nearY)<7.5);
      if(!pose)continue;
      row.obj.position.set(pose.x,pose.y,pose.z);
      for(const {leaf,side} of row.doors){
        // Door leaf preserves its width and slides behind the opaque jamb.
        leaf.position.set(side*(.668+1.33*pose.open),0,-1.65);
        leaf.visible=pose.open<.995;
      }
      for(const [i,l] of row.lamps.entries())l.visible=levels[i]===pose.selected;
    }
  }};
}
