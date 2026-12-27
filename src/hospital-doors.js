import * as T from "three";
import {B,ROOF,F2,ceiling} from "./hospital-plan.js";
import {texture} from "./materials.js";

const iron=0x263638,steel=0x93a5a1,rubber=0x172527,sides=[-1,1];
const height=2.34;

// Local UVs keep chips, brush marks and the wired privacy pane on the
// moving leaf. Seed locally so visiting the hospital can't affect gameplay.
export function hospitalDoorSkin(){
  return texture(384,640,(c,w,h)=>{
    let seed=333;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const enamel=c.createLinearGradient(0,0,0,h);
    for(const [u,col] of [[0,"#a9a6a0"],[.08,"#ebebe7"],[.46,"#fffef9"],[.82,"#d0d1c5"],[1,"#827e67"]])
      enamel.addColorStop(u,col);
    c.fillStyle=enamel;c.fillRect(0,0,w,h);
    for(let i=0;i<330;i++){
      const x=random()*w,y=random()*h,r=2+random()*39;
      const stain=c.createRadialGradient(x,y,0,x,y,r);
      stain.addColorStop(0,"#52422b23");stain.addColorStop(1,"#56472b00");
      c.fillStyle=stain;c.fillRect(x-r,y-r,r*2,r*2);
    }
    // Worn stainless kick plate, edge screws and small trolley scrapes.
    c.fillStyle="#373e40";c.fillRect(8,521,368,109);
    for(let j=0;j<103;j++){
      const grey=Math.round(133+Math.sin(j*.042)*26+random()*21);
      c.fillStyle="rgb("+grey+","+grey+","+(grey+4)+")";
      c.fillRect(11,524+j,362,1);
    }
    for(const x of [17,192,367])for(const y of [531,619]){
      c.fillStyle="#484937";c.beginPath();c.arc(x,y,2.5,0,Math.PI*2);c.fill();
      c.fillStyle="#bdbba3";c.fillRect(x-1,y-1,2,1);
    }
    for(let i=0;i<590;i++){
      const x=random()*w,y=h-random()**2*306;
      c.fillStyle=i%3?"#462f173d":"#fff2cb65";
      c.fillRect(x,y,random()*19,random()*2.4);
    }
    // Opaque backing is deliberate. A shut door blocks line of sight.
    const pane=c.createLinearGradient(131,87,249,253);
    for(const [n,col] of [[0,"#304046"],[.36,"#8fa6a0"],[.39,"#9db4ad"],[.61,"#758a86"],[1,"#3d4d50"]])pane.addColorStop(n,col);
    c.fillStyle=pane;c.fillRect(132,86,120,172);
    c.save();c.beginPath();c.rect(132,86,120,172);c.clip();
    c.strokeStyle="#283f4290";c.lineWidth=1.4;c.beginPath();
    for(let i=-6;i<24;i++)for(const s of sides){
      c.moveTo(132,86+i*12);c.lineTo(252,86+i*12+s*120);
    }
    c.stroke();c.restore();
    for(const [x,y,k,col] of [[129,83,6,"#2e403e"],[125,79,3,"#a1a698"]]){
      c.strokeStyle=col;c.lineWidth=k;c.strokeRect(x,y,w-2*x,344-2*y);
    }
    const image=c.getImageData(0,0,w,h);
    for(let i=0;i<image.data.length;i+=4){
      const grain=(random()-.5)*25;
      for(let k=0;k<3;k++)image.data[i+k]+=grain;
    }
    c.putImageData(image,0,0);
  });
}

function panel(b,w,tint,glass,narrow){
  const H=glass?2.82:height;
  if(glass||narrow){
    // Two parallel tracks fit a full opening behind the short opaque
    // returns beside the entrance and the basement guard windows.
    b.box(0,H/2,0,w,H,.036,glass?"window":"plain",tint);
    for(const k of sides)b.box(k*(w/2-.024),H/2,0,.047,H,.047,"plain",steel);
    for(const y of [.10,1.13,H-.055])b.box(0,y,0,w,.096,.052,"plain",iron);
    b.box(0,1.35,0,w,.059,.049,"plain",glass?0xb2c7b7:0xc79655);
    return;
  }
  b.box(0,H/2,0,w,H,.078,"hospitalDoor",tint);
  b.box(-w/2+.014,H/2,0,.028,H,.092,"plain",rubber);
  b.box(0,.043,0,w,.073,.097,"plain",iron);
  // Recessed pulls and seals on both faces stay in the 17 cm partition.
  for(const k of sides){
    const face=(x,y,z,a,h,d,col)=>b.box(x,y,k*z,a,h,d,"plain",col);
    const u=-w/2+.17;
    face(0,.872,.046,w-.045,.105,.019,iron);
    face(0,.888,.057,w-.065,.038,.012,steel);
    face(u,1.149,.045,.142,.376,.019,steel);
    face(u,1.149,.056,.098,.325,.013,rubber);
    face(u-.026,1.149,.068,.027,.297,.024,0xb9c9c1);
    face(0,1.369,.047,w*.369,.021,.026,steel);
    face(0,2.057,.047,w*.369,.021,.026,steel);
    for(const edge of sides)face(edge*w*.181,1.713,.046,.018,.684,.021,iron);
  }
}

export function buildHospitalDoors(group,b,build,plan,floor){
  const models=new Map(),doors=[];
  for(const q of plan.doors){
    const room=plan.rooms.find(r=>r.code===q.roomCode),glass=q.id==="front";
    const narrow=floor===B&&room?.style==="security";
    const W=Math.max(q.w,q.d),horizontal=q.w>q.d,A=horizontal?0:Math.PI/2;
    const paired=glass||narrow||W>2,tracks=glass||narrow?2:1;
    // Stagger the two tracks with a short overlap. The centre and both
    // outer ends still finish exactly at the seal, even viewed obliquely.
    const pitch=W/(paired?2:1)/tracks;
    const overlap=tracks===2?(glass?.068:.043):0,w=pitch+overlap;
    const tint=glass?0xadc6c7:narrow?0x708785:floor===B?0x91a199:floor===ROOF?0x829aa0:
      room.style==="surgery"?0x8cb9ac:room.zone==="isolation"?0xd6b58c:floor===F2?0x9eb6c1:0x9abcb3;
    const key=[w,tint,glass,narrow].join("/");
    if(!models.has(key)){
      const model=new T.Group(),m=build(model);
      panel(m,w,tint,glass,narrow);m.finish();models.set(key,model);
    }
    const root=new T.Group(),leaves=[];
    root.name=q.id;root.rotation.y=A;root.position.set(q.x,0,q.z);group.add(root);
    // The pull is always on the leading edge, including side and offset
    // service doors. Keep both tracks within the actual wall thickness.
    const pocket=horizontal&&q.x>room?.x?-1:1;
    for(const side of paired?sides:[pocket])for(let i=0;i<tracks;i++){
      const leaf=models.get(key).clone();root.add(leaf);
      const origin=paired?(i+.5)*pitch+(.5-i)*overlap:0;
      leaf.scale.x=side;
      leaf.position.z=tracks===1?0:(i-.5)*(glass?.116:.082);
      leaves.push({side,leaf,origin,travel:W/2+w/2+.018-origin});
    }
    doors.push({q,root,leaves,duration:glass?.42:.2});
    if(glass){
      b.box(q.x,3.8,q.z,W,2,.27,"plain",iron);
      b.box(q.x,2.84,q.z,W+.23,.145,.326,"plain",steel);
      b.box(q.x,.012,q.z,W,.024,.319,"plain",steel);
      for(const k of sides)b.box(q.x+k*(W/2+.048),1.41,q.z,.129,2.82,.319,"plain",steel);
      continue;
    }
    const frame=(u,y,a,h,d,mat,col)=>b.box(q.x+(horizontal?u:0),y,q.z-(horizontal?0:u),a,h,d,mat,col,A);
    const top=ceiling(floor);
    // One lintel on every side, even on the roof. Rubber overlaps the
    // leaf at both jambs and above it. The sill closes the bottom seam.
    frame(0,(top+2.4)/2,W,top-2.4,.17,"wall",floor===F2?0xc3cee4:0xffffff);
    frame(0,2.378,W+.206,.132,.255,"plain",iron);
    frame(0,2.4,W+.178,.054,.269,"plain",steel);
    frame(0,.014,W+.04,.028,.259,"plain",steel);
    frame(0,.028,W,.004,.042,"plain",rubber);
    for(const k of sides){
      frame(k*(W/2+.041),1.16,.106,2.32,.254,"plain",iron);
      frame(k*(W/2+.065),1.165,.058,2.33,.267,"plain",steel);
      frame(k*(W/2+.052),.167,.121,.334,.272,"plain",0x425257);
    }
  }
  let previous;
  return (state,time)=>{
    const dt=time-previous;previous=time;
    for(const door of doors){
      const target=state.closed[door.q.id]?0:1;
      // No phantom opening on the first visible frame, after a long
      // absence or a clock reset. Normal travel is independent of FPS.
      if(door.open==null||dt<0||dt>.45)door.open=target;
      else door.open+=Math.sign(target-door.open)*Math.min(Math.abs(target-door.open),dt/door.duration);
      door.root.visible=door.open<1;
      const slide=door.open*door.open*(3-2*door.open);
      for(const {leaf,side,origin,travel} of door.leaves)leaf.position.x=side*(origin+slide*travel);
    }
  };
}
