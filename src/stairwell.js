import * as T from "three";
import { END, RISE, RUN, START, point, sideOf, stairs } from "./stairs.js";

// Build the two switchbacks in the same scene as the corridors. Only the
// magnetic fire doors move. The treads, rails and landings are batched.
export function buildStairwells(scene, build, sign, glow) {
  const locks = new T.Group();
  scene.add(locks);
  const gate = build(locks);
  for (const s of stairs) {
    const b = build(scene);
    const fire = s.id === "fire", accent = fire ? 0x93281b : 0x366c86;
    const trim = fire ? 0xff754b : 0x8ddbed;
    const facing = s.dir > 0 ? Math.PI : 0;
    function block(u,y,d,w,h,length,mat,color,pitch = 0) {
      const p = point(s,u,d);
      b.box(p.x,y,p.z,w,h,length,mat,color,0,0,s.dir*pitch);
    }
    function label(u,y,d,w,h,text,rotation = facing) {
      const p = point(s,u,d);
      b.part(new T.PlaneGeometry(w,h),p.x,y,p.z,sign(text,fire ? "#652013" : "#123c50","#ffefd1",true),0xffffff,rotation);
    }
    block(0,-RISE/2-0.08,START+RUN+(END-START-RUN)/2,3.65,0.16,END-START-RUN,"tile");
    block(0,-0.22,END+0.08,3.82,7.2,0.16,"wall");
    block(0,3.42,END/2,3.82,0.16,END,"plaster");
    block(0,-0.22,(START+RUN)/2,0.22,7.2,START+RUN,"wall");
    block(0,-0.52,END-0.016,3.61,0.44,0.025,"plain",accent);
    // Facing out of the corridor, local negative X is the viewer's right.
    label(0,-0.5,END-0.065,2.46,0.43,"←  ลง 2     ขึ้น 3  →");
    for (const side of [-1,1]) {
      block(side*1.9,-0.22,END/2,0.2,7.2,END,"wall");
      const floor = side < 0 ? 3 : 2;
      const u = sideOf(floor), base = floor === 3 ? 0 : -RISE;
      const start = point(s,u,0);
      const blank = point(s,-u,0);
      b.box(blank.x,base+1.66,blank.z,1.78,3.38,0.2,"wall");
      b.box(start.x,base+2.97,start.z,1.77,0.8,0.21,"wall");
      for (const edge of [-1,1]) block(u+edge*0.81,base+1.3,0,0.1,2.6,0.28,"plain",accent);
      label(u,base+2.85,-0.14,1.57,0.44,fire ? "บันไดหนีไฟ" : "บันไดหลัก");
      label(-u,base+1.63,-0.12,1.32,0.54,side < 0 ? "ลง 2  →" : "←  ขึ้น 3");
      label(u,base+2.85,0.14,1.54,0.47,"ชั้น  "+floor,facing+Math.PI);
      glow(scene,start.x,base+2.55,start.z,1.2,1.2,trim,0.28);
      if (fire) {
        gate.box(start.x,base+1.26,start.z,1.56,2.54,0.086,"plain",accent);
        gate.part(new T.PlaneGeometry(1.07,0.34),start.x,base+1.51,start.z+0.06,
          sign("รอคืนไฟ","#461312","#ffdfb3",true));
      }
      const step = RUN/10;
      block(u,base-0.08,START/2,1.8,0.16,START,"tile");
      for (let i=0;i<10;i++) {
        const d = START + (i+0.5)*step;
        const y = base + side * RISE * (i+0.5)/20;
        block(u,y-0.11,d,1.81,0.22,step,"plain",fire ? 0x4d4943 : 0x817e74);
        block(u,y+0.002,d-side*step*0.4,1.71,0.012,0.056,"neon",i%2 ? 0xb18d50 : 0xd2bd7b);
        if (i%2===0) block(side*1.69,y+0.54,d,0.048,1.06,0.048,"plain",accent);
      }
      const pitch = -side*Math.atan2(RISE/2,RUN);
      block(side*1.69,base+side*RISE/4+1.05,START+RUN/2,0.082,0.08,Math.hypot(RISE/2,RUN),"plain",trim,pitch);
      // The old tube hung unsupported across the open stair shaft. Mount a
      // proper bulkhead on the outer wall above the handrail of each flight.
      const d = 1.3;
      const y = base + side * RISE / 2 * (d - START) / RUN + 2.10;
      // Inner wall face |u|=1.80; the backplate is flush with it, and the
      // diffuser overlaps the housing, not the walkable airspace.
      block(side*1.765,y,d,0.07,0.25,0.78,"plain",0x303b3c);
      block(side*1.712,y,d,0.036,0.156,0.65,"neon",trim);
      for (const end of [-1,1])
        block(side*1.72,y,d+end*0.36,0.052,0.23,0.088,"plain",0x566160);
    }
    b.finish();
  }
  gate.finish();
  return (game) => { locks.visible = !game || game.stage === "search"; };
}
