// During a side vault both thighs support a single piece of fabric.
// Pin the waist, follow the lap down to the knees and let the remaining
// length fall under its own weight. Never rotate the open hem as a disk.
import {MathUtils} from "three";
import {pulse} from "./obstacle-rig.js";

const {smoothstep:step,lerp:mix}=MathUtils;
const {sin,cos,PI}=Math;

export function drapeVaultPanel(base,attr,limbs,u,origin=0){
 const weight=pulse(u,.065,.225,.74,.95);
 if(!weight)return;
 const left=limbs[0],right=limbs[1];
 const length=-left.knee.position.y;
 const a=-(left.thigh||left.hip).rotation.x,b=-(right.thigh||right.hip).rotation.x;
 const travel=pulse(u,.17,.44,.59,.81),settle=pulse(u,.59,.74,.78,.93);
 for(let i=0;i<attr.count;i++){
  const k=i*3,x=base[k],y=base[k+1],z=base[k+2],depth=-y-origin;
  if(depth<-.048)continue;
  const front=step(z,-.12,.105),side=step(x,-.096,.096);
  const angle=MathUtils.clamp(mix(a,b,side),0,1.24);
  // Round the change in direction across the kneecap instead of
  // hinging the entire hem on one row of vertices.
  const radius=.085,curve=Math.max(0,radius-Math.abs(depth-length));
  const lap=Math.max(0,Math.min(length,depth)-curve*curve/(4*radius));
  const hang=Math.max(0,depth-lap),sn=sin(angle);
  const down=step(depth,-.048,.10),fold=step(depth,.025,length);
  const wave=sin(u*PI*4.2-5*depth+x*17+z*13);
  const forward=lap*sn,lift=lap*(1-cos(angle));
  const trail=fold*(.014*wave-.024*travel+.017*settle);
  const sx=x*(1+.04*fold)+fold*(.009*wave+.034*(a-b));
  const sy=y+lift*(.78+.14*front)+front*(.036*down+.018*fold)*sn
    -hang*.045+fold*(.009*wave-.016*settle);
  const sz=z+forward*(.83+.22*front)-hang*.42*sn+trail+.017*down*front;
  const w=weight*down;
  attr.setXYZ(i,mix(attr.getX(i),sx,w),mix(attr.getY(i),sy,w),mix(attr.getZ(i),sz,w));
 }
}
