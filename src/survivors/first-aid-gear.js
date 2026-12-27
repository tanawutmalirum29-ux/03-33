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
 const supplies=pivot(hand,"first-aid-supplies",0,-.04,.045,T.Group);
 const bottle=pivot(supplies,"first-aid-antiseptic",0,0,0,T.Group),bb=modelPart(bottle,mats);
 bb.part(new T.CylinderGeometry(.023,.026,.087,12),0,-.03,0,0x748879,0,0,Math.PI/2);bb.box(0,-.03,.01,.04,.03,.046,ivory);bb.finish();
 const gauze=pivot(supplies,"first-aid-gauze",0,0,0,T.Group),gb=modelPart(gauze,mats);
 gb.part(new T.CylinderGeometry(.034,.034,.046,16),0,-.018,0,ivory,0,Math.PI/2);gb.ring(0,-.018,0,.022,.004,0xb6ad97,0,Math.PI/2);gb.finish();
 root.visible=supplies.visible=false;
 root.removeFromParent();supplies.removeFromParent();
 r.firstAidGear={root,lid,supplies,bottle,gauze,hand};
}
export function poseFirstAidGear(r,state){
 const gear=r.firstAidGear;
 if(!gear)return;
 const pose=state.firstAidPose;
 const active=!!pose&&(pose.role==="medic"||pose.role==="self")&&!state.downed&&!state.hidden&&state.questPropsVisible!==false;
 gear.root.visible=active;gear.supplies.visible=false;
 if(!active){gear.root.removeFromParent();gear.supplies.removeFromParent();return;}
 if(!gear.root.parent)r.root.add(gear.root);
 if(!gear.supplies.parent)gear.hand.add(gear.supplies);
 const seconds=pose.progress||0,open=Math.max(0,Math.min(1,seconds/4));
 gear.lid.rotation.x=1.9*open;
 gear.root.position.set(pose.role==="self"?.22:-.1,0,pose.role==="self"?.38:.56);
 gear.supplies.visible=seconds>5;
 gear.bottle.visible=seconds<28;gear.gauze.visible=seconds>=28;
}
