import {MathUtils} from "three";
import {vaultProgress,vaultPhase,vaultArc,vaultLift,ROMAN_WALL} from "./roman-wall-geometry.js";
import {pulse,turn,swing,reach,spinePose,soleHeight,stepFoot} from "./obstacle-rig.js";

const {smoothstep:step,lerp:mix,clamp}=MathUtils;
const {sin,cos}=Math;

// +Z is forward. The support hand is opposite the leading leg. Keep
// occupied hands out of the plant, especially the can, cane and weapons.
const styles={
 runner:       {lead:-1,bank:.39,turn:.54,fold:.88,clear:.45},
 medic:        {lead: 1,bank:.13,turn:.27,fold:.82,clear:.40,both:true},
 blind:        {lead:-1,bank:.16,turn:.32,fold:.94,clear:.38},
 guard:        {lead: 1,bank:.25,turn:.36,fold:.95,clear:.44},
 novice:       {lead:-1,bank:.12,turn:.23,fold:.85,clear:.41,both:true},
 electrician:  {lead: 1,bank:.25,turn:.47,fold:.86,clear:.42},
 journalist:   {lead:-1,bank:.19,turn:.33,fold:.86,clear:.40},
 psychologist: {lead: 1,bank:.12,turn:.26,fold:.80,clear:.41,both:true},
 magician:     {lead: 1,bank:.37,turn:.59,fold:.75,clear:.46},
 engineer:     {lead:-1,bank:.21,turn:.36,fold:.90,clear:.41,both:true},
 roman:        {lead:-1,bank:.28,turn:.44,fold:.91,clear:.45},
 kairos:       {lead:-1,bank:.17,turn:.42,fold:.87,clear:.43},
 warden:       {lead:-1,bank:.12,turn:.34,fold:.99,clear:.48},
 doll:         {lead:-1,bank:.24,turn:.42,fold:.64,clear:.43},
 cursedDoll:   {lead: 1,bank:.23,turn:.38,fold:.81,clear:.34},
 shadow:       {lead: 1,bank:.14,turn:.14,fold:1.08,clear:.38,both:true},
 malphas:      {lead:1,bank:.18,turn:.40,fold:.89,clear:.45},
 velcross:     {lead:-1,bank:.22,turn:.46,fold:.91,clear:.44},
 osman:        {lead:-1,bank:.30,turn:.65,fold:.72,clear:.46},
};

// Long garments cannot accommodate a split stride. Rotate the hips
// first, fold the knees together in that frame and slip the shoes across.
// Tawan clears the sill with two palms. Irene shifts off the second one
// early. Evelyn pauses on the weight-bearing arm with the needle raised.
const gathered={
 medic:  {yaw:1.02,bank:.13,knee:.94,bend:1.91,height:.715,lean:.53},
 novice: {yaw:-.62,bank:.08,knee:.73,bend:1.73,height:.692,lean:.67},
 blind:  {yaw:-.79,bank:.12,knee:.89,bend:1.78,height:.665,lean:.72},
 kairos: {yaw:-.91,bank:.14,knee:.92,bend:1.87,height:.71,lean:.61},
 doll:   {yaw:-1.18,bank:.14,knee:.81,bend:1.96,height:.713,lean:.48},
 warden: {yaw:-.63,bank:.08,knee:.79,bend:1.99,height:.746,lean:1.03},
};

function pairedStep(r,l,cut,u,z,from,to,lift,w){
 const hip=l.thigh||l.hip,foot=l.ankle||l.foot,side=Math.sign(hip.position.x);
 const lead=side===Math.sign(cut.yaw);
 const t=u+(lead?.014:-.014);
 const swing=step(t,.21,.57),settle=step(t,.59,.83);
 const airborne=pulse(t,.14,.36,.61,.85);
 const planted=mix(clamp(z-from,-.185,0),clamp(z+to,0,.19),swing);
 stepFoot(r,l,w,hip.position.x,soleHeight(r,l)+.004-lift,planted,0);
 // Raise the heels behind the knees first. Unfold the front shoe
 // before lowering it, instead of reaching down through the sill.
 const angle=cut.knee+.14*(swing-.5)+(lead?.025:-.025);
 const bend=cut.bend+.15*(1-swing)-.52*settle;
 turn(hip,airborne,-angle,0,side*.018);
 turn(l.knee,airborne,bend);
 turn(foot,airborne,angle-bend+.14-.26*settle,side*.045);
}

// Hands follow the same point on the edge as the root advances. Delay the
// second hand slightly. Unlock before the chest passes over the support.
function brace(r,a,style,u,z,sill,lift,edge){
 const s=a.side,offset=s===style.lead?.034:0;
 const release=r.job==="medic"&&s===style.lead?.345:r.type==="doll"?.46:.44;
 const grip=pulse(u-offset,.055,.215,.30,release);
 if(!grip)return;
 const span=r.type==="cursedDoll"?.15:r.type==="shadow"?.29:.22;
 const across=s*span;
 reach(r,a,grip,across*cos(edge),sill-lift+.052,z-across*sin(edge)-.025,-1.4,0,s*.12);
 if(a.fingers)a.fingers.rotation.x=mix(a.fingers.rotation.x,-.36,grip);
}

function carryArm(r,a,style,u,arc,w){
 const s=a.side,release=step(u,.32,.64),land=step(u,.62,.85);
 const supporting=s!==style.lead||style.both;
 let pitch=-.88+.98*release-.78*land,bend=-.36-.31*land,spread=.15+.4*arc;
 if(!supporting){
  // Counterbalance the hip turn with a trailing arm. The wrist remains
  // mounted so a held prop inherits both the shoulder and forearm arcs.
  pitch=-.32+.9*arc-.64*land;bend=-.62-.46*arc;spread=.36+.54*arc;
  switch(r.type||r.job){
   case "runner": pitch-=.31;bend-=.51;break;
   case "blind": pitch=-.32+.26*arc;spread=.27+.17*arc;break;
   case "warden": pitch=-.35-.29*arc;bend=-.36-1.12*arc;break;
   case "doll": pitch=-.84-.33*arc;bend=-1.18-.63*arc;spread=.43;break;
   case "cursedDoll": pitch=-.6+1.22*arc;bend=-.5;spread=.5+.26*arc;break;
   case "osman": pitch=-.36-.87*arc;bend=-.76-.95*arc;spread=.29;break;
  }
 }
 if(r.type==="shadow")pitch-=.72*step(u,.41,.71);
 swing(a,w,pitch,bend,spread,supporting?.1:-.17);
}

function crossLeg(r,l,style,u,z,sill,lift,w,from,to){
 const hip=l.thigh||l.hip,s=Math.sign(hip.position.x),lead=s===style.lead;
 const short=r.type==="cursedDoll",scale=short?.63:r.type==="warden"?1.12:1;
 const delay=lead?0:short?.04:r.type==="warden"?.086:.064;
 const t=u-delay;
 const tuck=pulse(t,.105,.41,.50,.83);
 const sweep=pulse(t,.22,.51,.58,.88);
 const toe=pulse(t,.10,.25,.29,.45);
 const sole=soleHeight(r,l);
 // A planted shoe recedes at the measured route speed. The two ankles
 // clear the rail separately, then the leading heel takes the landing.
 const along=(lead?.415:.19)*scale;
 const ground=mix(clamp(z-from,-.225,0),clamp(z+to,0,.225),step(t,.23,.68));
 const pass=mix((lead?-.26:-.39)*scale,along,step(t,.32,.58));
 const forward=mix(ground,pass,pulse(t,.08,.32,.60,.84));
 const slide=style.lead*style.bank*(lead?.54:.30)*sweep;
 const lateral=hip.position.x+slide+s*(lead?.086:.042)*tuck;
 const roll=.45*toe+.22*tuck-(lead?.22:.09)*pulse(t,.52,.68,.74,.85);
 const rise=sole+.004+.14*Math.abs(sin(roll))+(sill+.059+(lead?.014:0))*tuck;
 stepFoot(r,l,w,lateral,rise-lift,forward,roll,style.lead*style.bank*1.21*tuck);
}

// Nox has no legs or contact step. Draw the claws ahead of the hood,
// compress the trailing smoke through the opening, then unfurl it.
function glide(r,u,sill,lift,arc,w){
 r.motion.position.y=mix(r.motion.position.y,sill+.49-r.pelvis.position.y-lift,arc);
 spinePose(r,w,.26+.71*arc,-.38*arc,.19*arc,-.13*arc,.15*arc);
 for(const a of r.arms){
  const pull=step(u+.046*a.side,.25,.68);
  swing(a,w,-1.96+2.33*pull,-.34-.46*arc,.28+.64*arc,-.27+.43*pull);
  turn(a.wrist,w,.46-.71*pull,-a.side*.6,-a.side*.28);
  a.fingers.rotation.x=mix(a.fingers.rotation.x,-.32+.6*pull,w);
 }
 for(const p of r.smoke){
  p.rotation.x+=.42*arc;
  p.scale.y=1-.47*arc;
 }
}

export function poseVault(r,state){
 if(!r||!state?.vault)return;
 const v=state.vault,t=vaultProgress(state),u=vaultPhase(state);
 const arc=vaultArc(state),w=pulse(u,0,.13,.88,1);
 if(!w)return;
 const sill=v.sill??ROMAN_WALL.height,lift=vaultLift(state);
 if(r.type==="blackout")return glide(r,u,sill,lift,arc,w);
 const style=styles[r.type||r.job]||styles.roman;
 const length=Math.hypot(v.toX-v.fromX,v.toZ-v.fromZ)||1.6;
 const from=(v.crest??.5)*length,z=from-t*length;
 const load=pulse(u,0,.11,.13,.23),push=pulse(u,.1,.22,.29,.49);
 const land=pulse(u,.67,.85,.88,1),over=pulse(u,.194,.438,.57,.83);
 const snap=r.type==="doll"?pulse(u,.29,.34,.36,.48)-pulse(u,.57,.61,.64,.76):0;
 const short=r.type==="cursedDoll",heavy=r.type==="warden",s=style.lead;
 const {pelvis}=r,cut=gathered[r.type||r.job];
 const height=pelvis.position.y;
 const braceHeight=sill+(short?.025:heavy?.104:r.type==="shadow"?.16:r.job==="medic"?.045:.088);
 const compressed=height-w*((short?.085:.135)*load+(heavy?.21:short?.105:.155)*land);
 const fold=cut?pulse(u,.228,.418,.614,.837):over;
 const peak=cut?cut.height:style.clear+(short?.05:.073);
 const y=mix(mix(compressed,braceHeight,push),sill+peak,fold);
 pelvis.position.y=y-lift;
 pelvis.position.x=mix(pelvis.position.x,s*(.069*over-.028*push),w);
 const near=clamp(.70-from,0,.4)*pulse(u,.015,.12,.28,.47);
 pelvis.position.z=mix(pelvis.position.z,-.062*load-.072*push+.042*over-.046*land-near*.6-(heavy?.09:.018)*push,w);
 const twist=cut?cut.yaw*pulse(u,.16,.434,.59,.84):-s*style.turn*over;
 turn(pelvis,w,.08*push,twist,-s*(cut?.bank??style.bank)*over);
 const lean=.09+.32*load+(.65*push+(cut?.lean??style.fold)*over)*(1-.39*push*over)+.53*land;
 spinePose(r,w,lean,-twist*.65-s*.12*push,s*(style.bank*.44*over+.12*push),
  .22*push-.14*over+.14*land+.25*snap,r.type==="doll"?-.23+.41*snap:short?.24*over:0);
 for(const a of r.limbs||r.arms){
  carryArm(r,a,style,u,arc,w);
  if(a.side!==s||style.both)brace(r,a,style,u,z,sill,lift,v.edge||0);
 }
 const feet=pulse(u,0,.047,.958,1);
 for(const l of r.limbs||r.legs){
  if(cut)pairedStep(r,l,cut,u,z,from,length-from,lift,feet);
  else crossLeg(r,l,style,u,z,sill,lift,feet,from,length-from);
 }
 if(r.coattails)for(const tail of r.coattails)tail.rotation.x+=.67*arc;
 if(r.hair&&r.limbs)r.hair.rotation.x+=.36*arc-.23*land;
}
