// Original antique possessed doll. Shared world materials, articulated
// ceramic shells, aged garment panels and sparse hair, no raster references.
import * as T from "three";
import { attackRules } from "./ghost-combat.js";
import { hospitalInspect } from "./hospital-hide-motion.js";
const PI=Math.PI,clamp=T.MathUtils.clamp,mix=T.MathUtils.lerp,sides=[-1,1];
const porcelain=0xc3b7a1,dirty=0x867257,ivory=0xd1c7b0,iron=0x464038,crack=0x473a2c,cloth=0x75634e;
const smooth=(u,a,b)=>T.MathUtils.smoothstep(u,a,b);
// Baked irregular grime (not extra decals/materials). Slight uneven colour
// gives the low-poly body an aged, stained glaze and faded cloth in dim light.
function aged(node,face=false){
 for(const o of node.children){
   if(!o.isMesh)continue;
   const {position,tint}=o.geometry.attributes;
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const mottling=.5+.26*Math.sin(x*91+y*61+z*73)+.24*Math.cos(x*153-y*93+z*119);
    const broad=.5+.5*Math.sin(14*x-17*y+21*z);
    const stain=face ? .29*Math.exp(-((x-.057)**2/.0012+(y+.008)**2/.004))
        +.20*Math.exp(-((x+.091)**2/.0008+(y-.082)**2/.003)) : .20*broad;
    const f=clamp(.91+.16*mottling-stain,.56,1.05);
    const r=tint.getX(i),g=tint.getY(i),b=tint.getZ(i);
    tint.setXYZ(i,clamp(r*f,0,1),clamp(g*f*.985,0,1),clamp(b*f*.95,0,1));
   }
   tint.needsUpdate=true;
 }
}
function thread(p,points,thickness=.0016,c=0xa18b71){p.tube(points,thickness,thickness*.7,c,"plain",8,5);}
export function buildCursedDoll(root,mats,{joint,painter}){
 const paint=n=>painter(n,mats);
 const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,.50,0),spine=joint(pelvis,"spine",0,.055,0);
 const neck=joint(spine,"neck",0,.234,-.003),head=joint(neck,"head",0,.105,.004);
 const skirt=joint(pelvis,"dress-skirt",0,.037,0),arms=[],legs=[];
 // Turned wooden core under a faded, hand-seamed dress.
 const b=paint(spine);
 b.loft([[-.061,.111,.070],[-.023,.114,.072],[.044,.101,.073],[.103,.116,.078],[.174,.126,.067],[.199,.094,.050],[.215,.045,.037]],cloth,.055,0,9,22);
 b.loft([[.185,.079,.054],[.206,.067,.040],[.219,.057,.039]],0x94816a,.04,0,4,20);
 b.loft([[.207,.033,.029],[.249,.031,.028]],porcelain,.02,0,7,14);
 // Waist braiding and discoloured repairs, each batched into the bodice.
 b.loft([[-.061,.116,.073],[-.046,.116,.074],[-.030,.115,.075]],0x967b5d,.046,0,5,24);
 for(const s of sides){
   thread(b,[[s*.070,.18,.058],[s*.082,.107,.069],[s*.067,.04,.073],[s*.078,-.024,.062]],.0022,0x574636);
   for(let i=0;i<7;i++){
     const y=.166-i*.024;thread(b,[[s*.068,y-.004,.065],[s*.078,y+.001,.071],[s*.087,y+.004,.064]],.0016,0x9e8565);
   }
   b.ball(s*.058,.087,.075,.027,.032,.003,0x665641);
 }
 for(let i=0;i<3;i++){const y=.150-i*.048;b.ball(0,y,.081,.008,.008,.004,0x44362a);b.ball(.001,y+.001,.084,.0024,.0024,.002,0xaa9678);}
 b.finish();aged(spine);
 const dress=paint(skirt);
 dress.loft([[-.279,.182,.109],[-.252,.178,.113],[-.183,.152,.096],[-.105,.129,.076],[-.025,.112,.074],[.019,.107,.069]],0x74604b,.09,.022,11,30);
 dress.loft([[-.281,.186,.111],[-.259,.182,.114],[-.247,.177,.113]],0x4f4133,.095,.019,11,30);
 for(let i=0;i<11;i++){
   const a=i*2*PI/11,pt=(y,w,d)=>[Math.sin(a)*w,y,Math.cos(a)*d];
   thread(dress,[pt(-.025,.113,.075),pt(-.112,.132,.084),pt(-.201,.162,.100),pt(-.264,.180,.114)],.0025,i%3===0?0x554335:0x97816a);
 }
 dress.finish();aged(skirt);
 // Distressed glazed ceramic with asymmetrical face and dark recessed eyes.
 const h=paint(head);
 h.ball(0,.020,0,.139,.165,.124,porcelain);
 h.ball(0,-.069,.038,.094,.083,.080,0xc6bba7);
 h.ball(-.008,-.006,.087,.029,.046,.040,ivory);
 h.ball(-.006,-.042,.121,.020,.014,.017,0xb09a83);
 h.ball(.013,-.090,.101,.043,.019,.019,0x9f826b);
 thread(h,[[-.029,-.084,.112],[.002,-.090,.119],[.038,-.082,.109]],.004,0x4a342d);
 for(const s of sides){
   const ex=s*.055,y=.026+(s<0?.006:-.006);
   h.ball(ex,y,.106,.041,.029,.015,0x5c4e40);
   h.ball(ex,y,.116,.029,.020,.012,0x292528);
   h.ball(ex+s*.003,y-.003,.128,.017,.017,.004,s<0?0x83897f:0x514b3e);
   h.ball(ex+s*.003,y-.003,.131,.009,.010,.0025,0x191918);
   h.ball(ex+s*.001,y+.004,.134,.003,.003,.001,0xcac6b8);
   thread(h,[[ex-.029,y+.010,.117],[ex,y+.025,.123],[ex+.029,y+.013,.116]],.0035,0x493c32);
   h.ball(s*.128,-.004,-.004,.018,.040,.023,dirty);
   h.ball(s*.132,-.005,.007,.008,.023,.017,0x6e5b48);
 }
 // Fine fixed crack lines hug the shell rather than floating like wires.
 const fractures=[
 [[-.029,.174,.022],[-.014,.143,.070],[-.021,.113,.097],[-.001,.090,.106],[-.005,.071,.115]],
 [[-.021,.113,.097],[-.046,.104,.105],[-.060,.085,.105]],
 [[.106,.104,.055],[.085,.083,.094],[.093,.058,.105],[.077,.045,.116]],
 [[.090,-.012,.099],[.066,-.032,.115],[.068,-.051,.109],[.047,-.077,.116]],
 [[.068,-.051,.109],[.092,-.063,.091],[.093,-.086,.075]],
 [[-.088,-.052,.102],[-.069,-.076,.112],[-.081,-.102,.089],[-.066,-.121,.085]]
 ];
 fractures.forEach(path=>thread(h,path,.0019,crack));
 // Glaze loss and scratches on brow/cheeks, subdued non-emissive colour.
 for(const [x,y,z,a,c] of [[.060,.126,.095,.017,0x9d8e77],[-.080,.090,.100,.013,0x88765e],[.075,-.055,.109,.014,0xb0987f],[-.038,-.121,.100,.011,0x977f65]]){
   h.ball(x,y,z,a,a*.52,.004,c, "plain",0,.12,.22);
 }
 h.finish();aged(head,true);
 const hair=joint(head,"sparse-hair",0,0,0),hp=paint(hair);
 // Left side curtain and sparse, wire-like surviving strands on the bald crown.
 hp.loft([[-.147,.045,.042,-.017],[-.090,.074,.059,-.010],[-.020,.107,.092,-.014],[.076,.121,.111,-.013],[.133,.099,.091,-.018],[.169,.052,.055,-.015]],0x392e26,.12,.015,13,16);
 // Keep the whole shell visible on the right; a discrete left group is
 // modelled using strands rather than a cap wrapping the face.
 hp.finish();
 // The loft is an asymmetric rear tuft after shifting it off the face.
 hair.position.set(-.047,-.005,-.065);hair.scale.set(.76,1,.62);
 const fringe=joint(head,"fringe"),f=paint(fringe);
 for(let i=0;i<11;i++){
   const d=i*.0104;
   f.tube([[-.050-d*.3,.151-i*.003,-.023+d*.44],[-.106-i*.002,.088,.047+d*.15],[-.139-i*.001,-.035,.024+d*.32],[-.119-i*.002,-.177+(i%3)*.012,.024+d*.19]],.0076,.0022,i%3===0?0x675343:0x342a22,"plain",12,5);
 }
 for(let i=0;i<7;i++){
   const x=.008+i*.012,y=.169-i*.004;
   f.tube([[x,y,-.005],[x+.004,y+.028+i%2*.013,-.012],[x+.021,y+.041,-.020]],.0028,.0009,0x372d25,"plain",6,4);
 }
 f.finish();
 for(const side of sides){
   const n=side<0?"R":"L",clavicle=joint(spine,"clavicle."+n,side*.120,.171,0);
   const shoulder=joint(clavicle,"upper-arm."+n,side*.023,0,0),a=paint(shoulder);
   a.ball(0,-.025,0,.048,.065,.046,cloth);
   a.loft([[-.169,.030,.032],[-.158,.034,.034],[-.088,.038,.035],[-.052,.036,.034]],side<0?porcelain:dirty,.016,0,11,14);
   a.loft([[-.080,.041,.038],[-.057,.045,.044]],0x8a745a,.045,0,2,18);
   a.finish();aged(shoulder);
   const elbow=joint(shoulder,"elbow."+n,0,-.174,0),e=paint(elbow);
   e.ball(0,0,0,.033,.032,.032,iron);
   e.ball(side*.030,0,0,.005,.012,.012,0xac9073);
   e.loft([[-.156,.017,.019],[-.142,.023,.022],[-.085,.032,.032],[-.037,.031,.030],[-.025,.027,.028]],porcelain,.019,0,4,14);
   if(side>0)for(let i=0;i<3;i++){const yy=-.04-i*.038;e.loft([[yy-.012,.034,.035],[yy+.003,.034,.035]],0x877761,.08,0,7+i,14);}
   thread(e,[[.016,-.042,.027],[.011,-.081,.030],[.024,-.112,.020]],.0017,crack);
   e.finish();aged(elbow);
   const wrist=joint(elbow,"wrist."+n,0,-.16,0),w=paint(wrist);
   w.ball(0,0,0,.020,.020,.020,iron);
   w.ball(0,-.037,.004,.032,.039,.019,porcelain);
   w.tube([[side*.023,-.023,.004],[side*.046,-.047,.012],[side*.038,-.072,.020]],.010,.005,porcelain);
   w.finish();
   const fingers=joint(wrist,"fingers",0,-.061,.002),ff=paint(fingers);
   for(let i=0;i<4;i++){const x=(i-1.5)*.015,len=.038+(.018*(1-Math.abs(i-1.5)/1.5));ff.ball(x,0,0,.007,.007,.007,dirty);ff.tube([[x,0,0],[x*1.1,-len*.51,.003],[x*1.16,-len,.011]],.007,.004,porcelain,"plain",6,5);}
   ff.finish();arms.push({side,clavicle,shoulder,elbow,wrist,fingers});
   const hip=joint(pelvis,"hip."+n,side*.077,0,0),leg=paint(hip),upperLen=.22,lowerLen=.22;
   leg.ball(0,0,0,.044,.042,.040,iron);
   leg.loft([[-.205,.034,.032],[-.185,.038,.036],[-.115,.046,.045],[-.035,.043,.040]],dirty,.025,0,15,14);
   leg.finish();aged(hip);
   const knee=joint(hip,"knee."+n,0,-upperLen,0),k=paint(knee);
   k.ball(0,0,0,.036,.034,.035,iron);k.ball(side*.032,0,0,.006,.012,.012,0xa78d71);
   k.loft([[-.202,.024,.027],[-.181,.027,.029],[-.128,.035,.037],[-.066,.035,.033],[-.030,.031,.032]],side<0?porcelain:dirty,.028,0,10,14);
   thread(k,[[.006,-.065,.033],[-.006,-.100,.035],[.012,-.139,.030]],.002,crack);
   k.finish();aged(knee);
   const foot=joint(knee,"foot."+n,0,-lowerLen,0),shoe=paint(foot);
   shoe.ball(0,.009,.036,.046,.048,.077,0x756453);
   shoe.ball(0,-.044,.043,.047,.014,.081,0x4f4439);
   shoe.box(0,-.007,.047,.072,.018,.014,0x887463);
   shoe.finish();legs.push({side,x:side*.077,hip,knee,foot,upperLen,lowerLen});
 }
 return {motion,pelvis,spine,neck,head,hair,fringe,skirt,arms,legs};
}

export function poseCursedDoll(r,state,dt,t){
 // Different from the nurse: cranking puppet joints and a two-handed
 // clawing lunge followed by a slow wipe. Fixed props never animate.
 const stationary=!!state.stationary,step=stationary?0:r.speed;
 const wave=Math.sin(r.phase*2.1),sw=state.stun?1:0;
 const attack=state.attack,rules=attackRules(state);
 let reach=0,wind=0,clean=0,recover=0;
 if(attack&&!state.stun){
   if(attack.phase==="windup")wind=smooth(1-attack.remaining/rules.windup,0,1);
   if(attack.phase==="strike"){wind=1;reach=smooth(1-attack.remaining/rules.strike,0,.62);}
   if(attack.phase==="recovery"){
     const elapsed=(attack.duration||2.8)-attack.remaining;
     recover=1-smooth(elapsed,0,.40);
     if(attack.outcome==="hit")clean=smooth(elapsed,.22,.55)*(1-smooth(elapsed,2.25,2.8));
   }
 }
 const pulse=stationary?0:Math.sin(t*3.1),look=stationary?0:clamp(state.lookYaw||0,-1.37,1.37);
 r.motion.position.y=0;
 r.pelvis.rotation.set(0,.068*wave*step,.041*wave*step);
 r.spine.rotation.set(.025+.08*step-.12*wind+.26*reach+.16*recover+.17*sw,0,.03*pulse+.06*sw);
 r.neck.rotation.set((state.lookPitch||0)*.27,.30*look,-.06);
 r.head.rotation.set((state.lookPitch||0)*.60-.06*reach-.10*clean,.70*look+.033*pulse,-.07+.035*pulse+.12*sw);
 r.skirt.rotation.set(.022*wave*step,.028*wave*step,.025*wave*step);
 for(const [i,a] of r.arms.entries()){
   const s=a.side,w=Math.sin(r.phase*2.1+i*PI);
   let arm=.08+.33*w*step,elbow=-.18-.18*step,spread=.18,twist=0;
   arm=mix(arm,s<0?-.31:-.75,wind);elbow=mix(elbow,s<0?-1.68:-1.12,wind);spread=mix(spread,.38,wind);
   arm=mix(arm,s<0?-1.45:-1.20,reach);elbow=mix(elbow,-.27,reach);spread=mix(spread,.08,reach);
   arm=mix(arm,-.68,recover);elbow=mix(elbow,-.67,recover);
   // Wipe the attacking wrist across the opposite forearm, only on a hit.
   arm=mix(arm,s<0?-.78:-.49,clean);elbow=mix(elbow,s<0?-1.35:-1.11,clean);
   spread=mix(spread,.09,clean);twist=s*.28*clean;
   a.clavicle.rotation.set(0,-s*.19*clean,0);
   a.shoulder.rotation.set(arm,-s*(.12+.40*clean),s*spread);
   a.elbow.rotation.x=elbow;
   a.wrist.rotation.set(.08-.12*reach,-s*.9+twist,s*.028);
   a.fingers.rotation.x=.06-.46*wind+.30*reach-.30*clean;
 }
 let floor=Infinity;
 for(const [i,l] of r.legs.entries()){
   const w=Math.sin(r.phase*2.1+i*PI),hip=w*step*.25,knee=Math.max(0,-w*step*.34);
   l.hip.rotation.set(hip,0,0);l.knee.rotation.x=knee;l.foot.rotation.x=-hip-knee;
   floor=Math.min(floor,r.pelvis.position.y-l.upperLen*Math.cos(hip)-l.lowerLen*Math.cos(hip+knee)-.058);
 }
 r.motion.position.y=clamp(-floor,-.05,.04);
 if(stationary){r.pelvis.rotation.set(0,0,0);r.spine.rotation.set(.03,0,.016);r.head.rotation.set(.02,0,-.07);}
 const inspect=hospitalInspect(state.wardrobeSearch);
 if(inspect){r.spine.rotation.x+=.55*inspect;r.head.rotation.x+=.35*inspect;}
 // Swap cue is a momentary unnatural head snap (no world-light beacon).
 if(state.cursedSwapSeq!==undefined&&r.swapSeq!==state.cursedSwapSeq){
   if(r.swapSeq!==undefined)r.swapFX=.34;
   r.swapSeq=state.cursedSwapSeq;
 }
 r.swapFX=Math.max(0,(r.swapFX||0)-dt);
 if(!stationary&&r.swapFX)r.head.rotation.z+=.24*Math.sin(r.swapFX*34)*(r.swapFX/.34);
}
