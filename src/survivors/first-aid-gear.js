import * as T from "three";
import {modelPart,pivot} from "./geometry.js";

// Authored articulated field kit: the hinge opens away from the kneeling
// medic, with physical divided tray, bottle, dressing and wrapped gauze.
export function buildFirstAidGear(r,mats){
 const root=pivot(r.root,"first-aid-case",0,0,.39,T.Group);
 const b=modelPart(root,mats);
 const shell=0xd9d9cb,edge=0x65766b,dark=0x343d3a,red=0xb23132,ivory=0xe8dfce;
 b.box(0,.036,0,.36,.066,.21,shell);
 for(const side of [-1,1]){b.box(side*.172,.083,0,.018,.104,.21,shell);b.box(0,.083,side*.096,.36,.104,.018,shell);}
 b.box(0,.07,0,.31,.012,.17,edge);b.box(0,.1,0,.014,.061,.17,shell);
 b.box(-.085,.094,-.038,.11,.034,.055,ivory);b.box(.082,.102,.029,.075,.05,.054,0x848f75);
 b.box(0,.084,.111,.114,.076,.014,ivory);b.box(0,.084,.12,.018,.057,.009,red);b.box(0,.084,.121,.06,.018,.009,red);
 b.finish();
 const lid=pivot(root,"first-aid-lid",0,.14,.103,T.Group),l=modelPart(lid,mats);
 l.box(0,.012,-.105,.38,.029,.218,shell);
 l.box(0,.032,-.105,.14,.015,.025,dark);for(const x of [-.055,.055])l.box(x,.025,-.105,.021,.025,.024,dark);
 l.box(0,.029,-.105,.023,.008,.09,red);l.box(0,.03,-.105,.09,.008,.024,red);l.finish();
 const hand=r.limbs.find(k=>k.side===1)?.wrist;
 const supplies=pivot(hand,"first-aid-supplies",0,-.04,.052,T.Group);
 const bottle=pivot(supplies,"first-aid-antiseptic",0,0,0,T.Group),bb=modelPart(bottle,mats);
 bb.part(new T.CylinderGeometry(.023,.026,.087,12),0,-.03,0,0x748879,0,0,Math.PI/2);bb.box(0,-.03,.01,.04,.03,.046,ivory);
 bb.part(new T.CylinderGeometry(.013,.014,.02,12),.051,-.03,0,0xb84b3b,0,0,-Math.PI/2);
 bb.box(0,-.054,0,.021,.005,.007,red);bb.box(0,-.054,0,.007,.005,.021,red);bb.finish();
 const gauze=pivot(supplies,"first-aid-gauze",0,0,0,T.Group),gb=modelPart(gauze,mats);
 gb.part(new T.CylinderGeometry(.034,.034,.071,16),0,-.028,0,ivory,0,0,Math.PI/2);
 for(const s of [-1,1])gb.ring(s*.036,-.028,0,.019,.003,0xb6ad97,s*Math.PI/2);
 gb.finish();
 root.visible=supplies.visible=false;
 root.removeFromParent();supplies.removeFromParent();
 r.firstAidGear={root,lid,supplies,bottle,gauze,hand};
}
// Build once on first use, with space for the actual sleeve or bare arm.
// The dressing follows the elbow bone even as the hand turns.
function poseDressing(r,state){
 const aid=r.motion.treatment;
 const show=state.firstAidPose&&aid&&(aid.patient||aid.self)&&aid.time>30&&state.questPropsVisible!==false;
 if(!show){if(r.dressing)r.dressing.visible=false;return;}
 const limb=r.limbs[aid.patient?1:0];
 if(!r.dressing){
   const wrap=r.dressing=new T.Group();
   wrap.name="first-aid-dressing";
   const b=modelPart(wrap,r.questMats);
   const radius=({guard:.047,blind:.072,psychologist:.036,novice:.03})[r.job]??.033;
   for(let i=0;i<3;i++){
     const edge=radius+.0015*i;
     b.part(new T.CylinderGeometry(edge+.002,edge,.036,14),0,(i-1)*.023,0,
       i===1?0xe4d9c4:0xf6edd9,0,i===1?.095:-.07);
   }
   b.finish();
 }
 const wrap=r.dressing;
 if(wrap.parent!==limb.elbow)limb.elbow.add(wrap);
 wrap.visible=true;
 wrap.scale.y=.25+.75*T.MathUtils.smoothstep(aid.time,30,51);
 wrap.position.y=-r.p.foreArm+.026+.025*wrap.scale.y;
}

export function poseFirstAidGear(r,state){
 poseDressing(r,state);
 const gear=r.firstAidGear;
 if(!gear)return;
 const pose=state.firstAidPose;
 const active=!!pose&&!!r.motion.treatment&&(pose.role==="medic"||pose.role==="self")&&!state.downed&&!state.hidden&&state.questPropsVisible!==false;
 gear.root.visible=active;gear.supplies.visible=false;
 if(!active){gear.root.removeFromParent();gear.supplies.removeFromParent();return;}
 if(!gear.root.parent)r.root.add(gear.root);
 if(!gear.supplies.parent)gear.hand.add(gear.supplies);
 const {time:seconds,offset}=r.motion.treatment,open=T.MathUtils.smoothstep(seconds,.4,4);
 gear.lid.rotation.x=1.9*open;
 gear.root.position.set(.397,0,offset+.416);
 gear.root.rotation.y=-.23;
 gear.supplies.visible=seconds>5;
 gear.bottle.visible=seconds<28;gear.gauze.visible=seconds>=28;
}
