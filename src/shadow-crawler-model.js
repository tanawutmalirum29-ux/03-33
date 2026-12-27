import * as T from "three";
const slate=0x303640,bone=0xaab4a7,bruise=0x4b4252,teal=0x8de6d4,edge=0x1a2128;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
// Distinct physical hunter: elongated, bent crawler with a split porcelain
// face, ribbed exposed body and torn fabric (no Blackout hood or ash).
export function buildShadowCrawler(root,mats,{joint,painter}){
 const motion=joint(root,"crawler.motion"),pelvis=joint(motion,"crawler.pelvis",0,.80,0);
 const spine=joint(pelvis,"crawler.spine",0,.17,.08);
 const skull=joint(spine,"crawler.head",0,.62,.13);
 let p=painter(spine,mats);
 p.loft([[0,.18,.13,0],[.20,.25,.155,.02],[.43,.20,.13,.04],[.54,.13,.12,.05]],slate,.04,.03,12,20);
 for(let i=0;i<5;i++)for(const side of [-1,1]){
  const y=.12+i*.065;
  p.tube([[side*.035,y,.13],[side*.17,y+.025,.12],[side*.22,y+.04,.04]],.013,.008,bruise,"plain",6,5);
 }
 for(let i=0;i<6;i++){const side=i%2?-1:1;
  p.tube([[side*.16,.27+i*.022,-.09],[side*.24,.16+i*.035,-.15],[side*.28,.08+i*.035,-.10]],.038,.007,edge,"plain",8,5);
 }
 p.finish();
 p=painter(skull,mats);
 p.ball(0,.05,0,.153,.195,.145,slate);
 p.loft([[-.13,.072,.075,.04],[-.03,.145,.13,.035],[.16,.115,.10,.03]],bone,.025,.008,9,20);
 p.box(0,.052,.148,.024,.17,.014,edge,0,0,-.19);
 for(const side of [-1,1]){
  p.ball(side*.062,.069,.144,.035,.031,.014,edge);
  p.ball(side*.062,.071,.158,.018,.013,.006,teal,"neon");
  p.tube([[side*.07,-.13,.07],[side*.13,-.118,.10],[side*.14,-.05,.11]],.012,.005,bruise,"plain",5,5);
 }
 p.box(0,-.061,.136,.077,.024,.016,edge);p.finish();
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const shoulder=joint(spine,"crawler.shoulder"+side,side*.21,.42,0);
  const elbow=joint(shoulder,"crawler.elbow"+side,0,-.40,0);
  const wrist=joint(elbow,"crawler.wrist"+side,0,-.42,0);
  let b=painter(shoulder,mats);b.ball(0,-.07,0,.093,.13,.084,slate);
  b.tube([[0,-.03,0],[side*.02,-.19,.025],[0,-.39,0]],.073,.044,slate,"plain",8,8);b.finish();
  b=painter(elbow,mats);b.tube([[0,0,0],[side*.025,-.18,.02],[0,-.41,0]],.053,.032,bruise,"plain",8,7);b.finish();
  b=painter(wrist,mats);b.ball(0,-.04,.015,.064,.081,.035,slate);
  for(let i=0;i<4;i++){
   const x=(i-1.5)*.032;
   b.tube([[x,-.085,.015],[x*1.24,-.15,.022],[x*1.27,-.21,.06]],.014,.004,bone,"plain",6,5);
  }
  b.finish();arms.push({side,shoulder,elbow,wrist});
  const hip=joint(pelvis,"crawler.hip"+side,side*.13,0,0),knee=joint(hip,"crawler.knee"+side,0,-.35,0),foot=joint(knee,"crawler.foot"+side,0,-.39,0);
  b=painter(hip,mats);b.tube([[0,0,0],[0,-.16,.015],[0,-.35,0]],.085,.050,slate,"plain",7,7);b.finish();
  b=painter(knee,mats);b.tube([[0,0,0],[0,-.18,-.015],[0,-.39,0]],.055,.04,bruise,"plain",7,7);b.finish();
  b=painter(foot,mats);b.ball(0,-.025,.085,.064,.042,.132,edge);b.finish();
  legs.push({hip,knee,foot,side});
 }
 // Floor form is visibly patterned and directional, not a transparent
 // invisibility effect. Six independently moving ribbons hug the floor.
 const shadow=joint(root,"crawler.floor-form",0,.035,0);
 p=painter(shadow,mats);p.ball(0,0,0,.28,.026,.44,edge);p.ball(0,.012,.24,.14,.022,.16,slate);
 for(const side of [-1,1])p.ball(side*.052,.034,.31,.027,.009,.055,teal,"neon");
 p.finish();
 const tails=[];
 for(let i=0;i<6;i++){
  const side=i%2?-1:1,j=Math.floor(i/2),t=joint(shadow,"crawler.tendril"+i,side*(.11+j*.046),.003,-.07-j*.03);
  const b=painter(t,mats);b.tube([[0,0,0],[side*.15,0,-.12],[side*.19,0,-.29],[side*.13,0,-.48-j*.08]],.045,.003,i%2?slate:edge,"plain",9,6);b.finish();tails.push(t);
 }
 shadow.visible=false;
 return {motion,pelvis,spine,head:skull,arms,legs,shadow,tails,blend:0,phase:0,respawnSeq:null,revive:1};
}
export function poseShadowCrawler(root,state,dt,time){
 const r=root.userData.rig,active=!!state.shadowActive;
 const fraction=active?1:state.shadowReform>0?clamp(state.shadowReform/.25,0,1):0;
 const ease=dt?1-Math.exp(-dt*22):1;
 r.blend=lerp(r.blend,fraction,ease);
 if(r.respawnSeq!==state.respawnSeq){if(r.respawnSeq!==null&&state.respawnSeq!=null)r.revive=0;r.respawnSeq=state.respawnSeq??null;}
 r.revive=Math.min(1,r.revive+dt*2.8);
 const speed=state.stun||state.frozen||state.delay?0:clamp((state.moving||0)/5,0,1.5);
 r.phase+=dt*(2+speed*6);
 const wave=Math.sin(r.phase),fall=state.hearts===0?clamp((10-(state.respawnRemaining??9.2))/.50,0,1):0,stun=state.stun||state.frozen?1:0;
 const windup=state.attack?.phase==="windup"?clamp(1-state.attack.remaining/.30,0,1):0;
 const strike=state.attack?.phase==="strike"?clamp(1-state.attack.remaining/.15,0,1):0;
 const wipe=state.attack?.phase==="recovery"&&state.attack.outcome==="hit"?1:0;
 r.motion.visible=r.blend<.92;r.shadow.visible=r.blend>.06;
 r.motion.scale.set(1+.12*r.blend,Math.max(.04,1-.94*r.blend),1+.25*r.blend);
 r.motion.rotation.set(.10*speed+stun*.27+fall*1.4+(1-r.revive)*.9,0,fall*.3);
 r.pelvis.position.y=.80-.035*Math.abs(wave)*speed-.15*stun;
 r.spine.rotation.set(.15+.15*speed+stun*.4+strike*.36-windup*.23,Math.sin(r.phase)*.1*speed,stun*.14);
 r.head.rotation.set(-.16+(state.lookPitch||0)*.45,clamp(state.lookYaw||0,-.7,.7),-.06+stun*.26);
 for(const [i,a] of r.arms.entries()){
  const step=Math.sin(r.phase+i*Math.PI);
  a.shoulder.rotation.set(-.2+.32*step*speed-(i===1?windup*1.8+strike*.95:0)-wipe*.48,0,a.side*(.23+.18*windup));
  a.elbow.rotation.set(-.35-.21*speed-(i===1?windup*.8:0)-wipe*.9,0,0);
  a.wrist.rotation.set(.18*wipe*Math.sin(time*8),0,a.side*.08);
 }
 for(const [i,l] of r.legs.entries()){
  const w=Math.sin(r.phase+i*Math.PI);
  l.hip.rotation.x=w*.32*speed-.09;l.knee.rotation.x=Math.max(0,-w*.43*speed)+.09;
  l.foot.rotation.x=-l.hip.rotation.x-l.knee.rotation.x;
 }
 r.shadow.scale.set(lerp(.5,1,r.blend),1,lerp(.3,state.shadowRush?1.45:1,r.blend));
 r.shadow.rotation.y=.045*wave;
 for(const [i,tail] of r.tails.entries()){tail.rotation.y=Math.sin(r.phase+i*.7)*(.1+.15*speed);tail.scale.z=1+.16*Math.cos(r.phase+i*.6)+.35*Number(!!state.shadowRush);}
}
