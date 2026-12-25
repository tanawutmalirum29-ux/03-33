// Single batched, nonphysical ghost hand. The bed is unchanged; the hand
// rises from the floor, barely hooks the mattress lip and withdraws.
import * as T from "three";

export function makeUnderbedHand(build){
 const root=new T.Group();
 root.name="underbed-hand";
 const b=build(root),skin=0x94a098,shade=0x65736b,nail=0x59625a;
 // The front face of the bed is at local z=.08. Fingers bend toward +Z
 // over the lip. Keep the wrist below the mattress, not through the bed.
 b.wire([[0,.045,-.018],[-.025,.19,-.043],[-.010,.34,-.025],[0,.43,-.015]],.033,shade);
 b.ball(-.018,.19,-.028,.048,.155,.038,skin);
 b.ball(-.006,.355,-.021,.036,.087,.033,shade);
 b.ball(0,.475,-.006,.086,.10,.037,skin);
 const fingers=[[-.061,.58,.652],[-.022,.625,.696],[.021,.62,.682],[.061,.575,.642]];
 for(const [x,knuckle,tip] of fingers){
   b.wire([[x,.505,-.013],[x,knuckle,-.025],[x,tip,.012],[x,tip-.025,.065]],.017,skin);
   b.ball(x,knuckle,-.023,.020,.021,.020,shade);
   b.ball(x,tip-.024,.059,.014,.021,.009,nail);
   b.wire([[x-.013,knuckle-.010,-.038],[x,knuckle-.014,-.041],[x+.013,knuckle-.010,-.038]],.003,shade);
 }
 b.wire([[-.06,.49,-.01],[-.103,.475,-.054],[-.123,.53,-.02],[-.105,.565,.015]],.022,skin);
 b.wire([[.024,.393,-.04],[.012,.46,-.044],[.034,.51,-.041]],.005,shade);
 b.finish();
 return root;
}
export function poseUnderbedHand(root,at){
 root.position.set(at.x,at.y,at.z);
 // Tiny asymmetric sway only while raised; no flashing or jumpscare shake.
 root.rotation.z=(1-at.reach)*-.075;
 root.scale.setScalar(1);
}
