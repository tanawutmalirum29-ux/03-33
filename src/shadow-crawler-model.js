import * as T from "three";
import {form,panel} from "./ghost-geometry.js";
import {sculptHead,sculptHair,sides,sweep} from "./shadow-sculpt.js";
import {initShadowPose} from "./shadow-crawler-pose.js";
export {poseShadowCrawler} from "./shadow-crawler-pose.js";

const coat=0x32313c,velvet=0x23222c,silk=0x44424f,leather=0x1c1b23,silver=0xb8b4bc;
const smooth={facets:false,wrap:true};
const {smoothstep}=T.MathUtils;

function clasp(p,y,z,span){
 for(const s of sides){
  p.tube([[0,y,z],[s*span*.53,y-.004,z-.002*Math.sign(z)],[s*span,y+.005,z-.008*Math.sign(z)]],.002,.003,silver,"plain",6,5);
  p.box(s*span,y+.005,z-.008*Math.sign(z),.008,.008,.005,silver,"plain",0,0,Math.PI/4);
 }
 p.box(0,y,z,.023,.023,.006,silver,"plain",0,0,Math.PI/4);
 p.box(0,y,z,.015,.015,.009,0x494454,"plain",0,0,Math.PI/4);
 p.box(0,y,z,.007,.007,.011,0xe0dde1,"plain",0,0,Math.PI/4);
}

function jacket(p){
 form(p,[[-.098,.069,.062],[-.06,.162,.116],[.03,.146,.105],[.115,.14,.101],[.23,.162,.113],
  [.34,.196,.127,.002],[.426,.222,.116,-.006],[.479,.229,.092,-.015],
  [.497,.19,.089,-.014],[.513,.094,.078,-.01],[.522,.056,.06]],
  coat,{...smooth,segments:36,fold:.012,shade:(x,y,z)=>z>.06&&Math.abs(x)<.063+y*.06?.69:1});
 form(p,[[.47,.07,.068],[.53,.053,.053],[.625,.051,.053,.02]],0xae9594,
  {...smooth,segments:18,shade:(x,y)=>.5+.44*smoothstep(y,.52,.63)});
 form(p,[[.441,.106,.087],[.515,.087,.08],[.574,.073,.069]],velvet,
  {...smooth,deform:([x,y,z],a,i)=>[x,y-(i===2?.048:0)*Math.max(0,Math.cos(a))**8,z]});
 // Waistcoat, stand collar, notched lapels with narrow satin piping.
 for(const s of sides){
  const mirror=points=>points.map(([x,y,z])=>[x*s,y,z]);
  panel(p,mirror([[.004,.39,.131],[.097,.45,.106],[.047,.542,.07],[0,.505,.097]]),velvet);
  panel(p,mirror([[.048,.53,.069],[.103,.501,.076],[.132,.441,.092],[.096,.45,.106],[.007,.382,.135]]),silk);
  panel(p,mirror([[.053,.083,.102],[.073,.338,.125],[.104,.454,.105],[.165,.424,.084],[.123,.307,.102]]),0x403e4b);
  p.tube(mirror([[.053,.08,.102],[.066,.22,.118],[.073,.338,.125],[.104,.454,.105],[.16,.426,.087]]),.0023,.0014,0x655f69,"plain",12,5);
  p.tube(mirror([[.055,.083,-.096],[.083,.284,-.116],[.116,.42,-.108],[.191,.474,-.072]]),.0025,.0015,0x1d1c25,"plain",9,5);
  p.tube(mirror([[.009,.113,-.105],[.095,.112,-.084],[.14,.123,-.022]]),.009,.008,velvet,"plain",9,6);
 }
 p.tube([[0,.101,.108],[0,.23,.12],[0,.336,.133],[0,.405,.123]],.004,.003,leather,"plain",10,6);
 for(const [y,z] of [[.151,.116],[.214,.12],[.277,.13],[.386,.131]])
  p.cone(0,y,z,.006,.006,.004,0x807a84,1,"plain",Math.PI/2);
 form(p,[[.063,.149,.112],[.102,.146,.109]],leather,smooth);
 p.box(0,.083,.114,.058,.039,.007,0x89868c);
 p.box(0,.083,.119,.045,.029,.007,leather);
 p.box(-.018,.083,.124,.025,.005,.005,silver);
 clasp(p,.332,.139,.079);clasp(p,.117,-.12,.049);
 p.finish();
}

function coatTail(p,s){
 // Separate swept quarter panels. The centre vent opens from the waist
 // towards the back, while the front remains open over the moving boots.
 const rows=[[-.678,.391,.272,-.118,1.22],[-.537,.362,.253,-.091,1.18],
  [-.33,.278,.203,-.05,1.11],[-.145,.215,.166,-.018,.86],
  [-.051,.187,.143,0,.61],[.022,.165,.123,0,.43],[.061,.143,.105,0,.37]];
 for(const lining of [false,true]){
  form(p,rows,lining?velvet:coat,{facets:false,segments:24,
   deform:(_,a,i,j,low)=>{
    const [y,w,d,z,start]=rows[i],u=(lining?s<0:s>0)?j/24:1-j/24;
    const angle=start+u*(Math.PI-start-.096*low);
    const ripple=1+(lining?-.018:0)+low*(.051*Math.sin(24*u+low)+.027*Math.cos(45*u-.6*i));
    const edge=i===0?.12*(1+Math.cos(18*u))*.5+.071*Math.sin(u*6)**2:0;
    return [s*w*Math.sin(angle)*ripple,y+edge,z+d*Math.cos(angle)*ripple];
   },shade:(x,y,z)=>.52+.53*smoothstep(y,-.68,-.18)+.06*Math.sin(70*z)});
 }
 for(let i=0;i<9;i++){
  const f=i/9,a=1.15+1.9*f,x=Math.sin(a),z=Math.cos(a),curl=Math.cos(4*i+s);
  sweep(p,[[s*.255*x,-.309,-.052+.17*z,.006],
   [s*(.349*x+.014*curl),-.492,-.081+.24*z,.038],
   [s*(.387*x+.042*curl),-.571,-.13+.26*z,.027],
   [s*(.42*x-.036*curl),-.665-.048*Math.sin(4*i),-.19+.29*z,.014],
   [s*(.395*x+.041*curl),-.769+.087*Math.sin(i*5+s),-.238+.27*z,.0003]],
   i%3?0x24232e:0x32303b,.48,14,6);
  sweep(p,[[s*.307*x,-.455,-.068+.22*z,.006],[s*(.385*x-.044*curl),-.584,-.13+.29*z,.013],
   [s*(.443*x+.019*curl),-.64-.056*curl,-.163+.255*z,.007],
   [s*(.387*x-.024*curl),-.716+.026*curl,-.217+.219*z,.0003]],0x392f3c,.36,10,5);
 }
 p.finish();
}

function arm(spine,s,mats,{joint,painter}){
 const shoulder=joint(spine,"crawler.shoulder"+s,s*.213,.439,-.008);
 shoulder.rotation.order="YXZ";
 const elbow=joint(shoulder,"crawler.elbow"+s,0,-.307,0);
 const wrist=joint(elbow,"crawler.wrist"+s,0,-.278,0);
 const fingers=joint(wrist,"crawler.fingers"+s,0,-.092,0);
 let p=painter(shoulder,mats);
 form(p,[[-.345,.014,.019],[-.316,.049,.054],[-.292,.054,.061],[-.264,.052,.06],
  [-.19,.058,.069],[-.073,.069,.081],[.006,.072,.087],[.045,.053,.07],[.057,.009,.024]],
  coat,{...smooth,segments:18,fold:.038,shade:(x,y,z)=>.84+.23*smoothstep(y,-.31,.05)+.05*Math.cos(94*y+31*z)});
 p.finish();
 p=painter(elbow,mats);
 form(p,[[-.299,.029,.029],[-.28,.033,.036],[-.23,.041,.044],[-.175,.047,.051],[-.092,.054,.057],
  [-.047,.05,.055],[-.02,.055,.059],[.012,.046,.048],[.032,.021,.024]],coat,
  {...smooth,segments:18,fold:.031,shade:(x,y,z)=>.88+1.94*(1-smoothstep(y+.014*Math.sin(x*97+z*71),-.28,-.15))});
 form(p,[[-.159,.049,.053],[-.148,.05,.054]],velvet,{...smooth,segments:18});
 p.finish();
 p=painter(wrist,mats);
 form(p,[[-.106,.031,.013,.005],[-.088,.045,.02],[-.06,.042,.024],[-.026,.031,.026],[.012,.032,.03]],0xab9194,
  {...smooth,segments:18,shade:(x,y,z)=>.72+.29*smoothstep(y,-.11,-.03)+.046*Math.sin(238*x+41*y)});
 for(let i=0;i<3;i++)p.tube([[(i-1)*.011,-.016,-.024],[(i-1)*.018,-.065,-.022],[(i-1)*.023,-.092,-.016]],.002,.001,0x826c74,"plain",5,5);
 sweep(p,[[s*.026,-.04,.008,.017],[s*.046,-.064,.021,.014],[s*.053,-.091,.037,.012],[s*.051,-.114,.052,.004]],0x826c74,.91,8);
 p.finish();
 p=painter(fingers,mats);
 for(let i=0;i<4;i++){
  const x=s*(i-1.5)*.021,len=[.085,.104,.112,.1][i];
  sweep(p,[[x,0,0,.011],[x*1.12,-len*.46,.004,.01],[x*1.18,-len*.78,.017,.008],[x*1.13,-len,.034,.005]],0x62505d,.94,8);
  p.tube([[x*1.18,-len*.75,.012],[x*1.14,-len,.031],[x*1.1,-len-.01,.05]],.0075,.0003,leather,"plain",5,6);
 }
 p.finish();
 return {side:s,shoulder,elbow,wrist,fingers};
}

function leg(pelvis,s,mats,{joint,painter}){
 const upperLen=.449,lowerLen=.452,x=s*.086;
 const hip=joint(pelvis,"crawler.hip"+s,x,0,0);
 const knee=joint(hip,"crawler.knee"+s,0,-upperLen,0);
 const foot=joint(knee,"crawler.foot"+s,0,-lowerLen,0);
 let p=painter(hip,mats);
 form(p,[[-.507,.001,.001],[-.496,.023,.031],[-.46,.061,.064],[-.416,.066,.075],[-.29,.071,.082],
  [-.117,.083,.101],[.009,.087,.104],[.07,.073,.082],[.094,.019,.032]],
  velvet,{...smooth,segments:18,fold:.024,shade:(x,y,z)=>.91+.19*Math.exp(-Math.abs(x)*125)});
 p.finish();
 p=painter(knee,mats);
 form(p,[[-.421,.062,.065],[-.401,.066,.067],[-.38,.059,.055],[-.356,.062,.062],[-.317,.056,.054],
  [-.181,.065,.069,-.008],[-.103,.067,.071,-.004],[-.032,.062,.064],[.004,.06,.065],[.041,.044,.045],[.053,.001,.001]],
  velvet,{...smooth,segments:18,fold:.039,shade:(x,y,z)=>.97+.09*Math.sin(y*102+x*21)});
 p.finish();
 p=painter(foot,mats);
 form(p,[[-.077,.001,.001,.063],[-.077,.064,.137,.063],[-.056,.066,.14,.064],[-.035,.063,.134,.063],
  [-.019,.06,.123,.055],[.001,.056,.095,.028],[.042,.054,.062],[.105,.055,.057],[.114,.001,.001]],
  leather,{...smooth,segments:24,shade:(x,y,z)=>.6+.71*smoothstep(y,-.053,-.034)+.33*smoothstep(z,.12,.186)});
 p.box(0,-.075,-.015,.096,.016,.088,0x15151c);
 for(let i=0;i<5;i++){
  const y=-.013+i*.011,z=.166-i*.019;
  p.tube([[-.032,y,z-.02],[0,y+.002,z],[.032,y,z-.02]],.002,.002,0x55505e,"plain",4,5);
 }
 p.finish();
 return {hip,knee,foot,side:s,x,upperLen,lowerLen};
}

function mantle(shadow,mats,{joint,painter}){
 const cloak=joint(shadow,"crawler.mantle");
 const p=painter(cloak,mats);
 // A concave side profile. The flared base pools on the ground and the
 // broad shoulders pitch out over the hollow at waist height.
 const profile=[[.005,.401,.352,-.063],[.029,.368,.319,-.071],[.09,.318,.26,-.081],
  [.19,.244,.19,-.089],[.32,.201,.143,-.076],[.435,.194,.13,-.05],
  [.557,.24,.145,.006],[.672,.296,.173,.059],[.747,.28,.166,.079],
  [.79,.214,.142,.09],[.817,.122,.102,.107],[.847,.074,.081,.146],[.879,.033,.051,.168]];
 // Sculpt the folds into the silhouette. Converge beneath the throat
 // then wrap diagonally around the hip and fan out across the floor.
 const rings=[];
 for(let i=0;i<profile.length-1;i++){
  const row=profile[i],next=profile[i+1];
  for(let j=0;j<3;j++)rings.push(row.map((v,k)=>T.MathUtils.lerp(v,next[k],j/3)));
 }
 rings.push(profile.at(-1));
 form(p,rings,0x252430,{...smooth,segments:52,
  deform:([x,y,z],a,i)=>{
   const angle=Math.atan2(Math.sin(a),Math.cos(a));
   const offset=angle+1.64-3.4*y;
   const front=smoothstep(Math.cos(a),-.2,.9);
   const valley=front*smoothstep(y,.33,.69);
   const ridge=Math.abs(offset)*.82+Math.max(0,y-.42)*.9;
   const phase=T.MathUtils.lerp(offset,ridge,valley);
   const fold=.075*Math.sin(8*phase)+.041*Math.sin(15*phase+.5)+.024*Math.sin(21*phase);
   const w=(1-smoothstep(y,.53,.805))*(1-.73*valley*Math.exp(-angle*angle*5));
   const center=rings[i][3];
   return [x*(1+fold*w),y,z+(z-center)*fold*w+.031*Math.cos(6*a+i*.08)*(1-y)];
  },
  shade:(x,y,z)=>.63+.53*smoothstep(y,.09,.77)+.14*Math.sin(42*x-26*y)+.06*Math.cos(80*x-52*y)});
 for(const s of sides){
  // The lapel nearest the viewer curls over the other on the way down.
  for(let i=0;i<4;i++){
   const f=i/3;
   const end=s>0?-.172:-.078;
   sweep(p,[[s*.071,.79,.127,.012],[s*(.209+.05*f),.768,.142-.101*f,.044],
    [s*(.216+.042*f),.659,.186-.102*f,.052],[s*(.148+.054*f),.513,.127-.095*f,.047],
    [s*(.038+.127*f),.364,.09-.099*f,.044],
    [end*.44+s*.117*f,.262,s>0?.091-.042*f:.041-.03*f,.037],
    [end+s*.082*f,.135,s>0?.108:.049,.026],
    [-.275,.016,.164,.001]],i%2?0x22212c:0x2b2a36,.52,23,7);
   sweep(p,[[s*.061,.864,.158,.013],[s*(.082+.041*f),.811,.011,.028],
    [s*(.099+.109*f),.708-.036*f,-.093,.019],[s*(.113+.104*f),.524+.053*f,-.145-.016*f,.009],
    [s*(.083+.081*f),.31+.092*f,-.183,.0004]],0x292836,.58);
  }
 }
 p.finish();
 const tails=[];
 for(let i=0;i<6;i++){
  const s=i%2?1:-1,f=Math.floor(i/2)/2;
  const t=joint(shadow,"crawler.tendril"+i,s*(.123+f*.067),.007,-.058);
  const q=painter(t,mats);
  for(let j=0;j<3;j++){
   const out=f+j*.08;
   sweep(q,[[0,.512-.11*out,.086-.09*out,.001],[s*(.048-.037*f),.298,-.028,.032],
    [s*(.035+.053*out),.125,-.156+.154*out,.046],[s*(.023+.095*out),.038,-.316+.291*out,.029],
    [s*(.03+.164*out),.007,-.421+.393*out-j*.027,.002]],j===1?0x292934:0x1d1c27,.4,13,6);
  }
  q.finish();tails.push(t);
 }
 return {cloak,tails};
}

export function buildShadowCrawler(root,mats,tools){
 const {joint,painter}=tools;
 const motion=joint(root,"crawler.motion"),pelvis=joint(motion,"crawler.pelvis",0,.97,0);
 const spine=joint(pelvis,"crawler.spine",0,.115,0);
 jacket(painter(spine,mats));
 const panels=sides.map(s=>{
  const tail=joint(pelvis,"crawler.coattail"+s,0,.14,0);
  coatTail(painter(tail,mats),s);return tail;
 });
 const arms=sides.map(s=>arm(spine,s,mats,tools)),legs=sides.map(s=>leg(pelvis,s,mats,tools));
 // One unscaled head tracks the two neck sockets throughout the dissolve.
 const head=joint(root,"crawler.head"),hair=joint(head,"crawler.hair");
 sculptHead(painter(head,mats));sculptHair(painter(hair,mats));
 const shadow=joint(root,"crawler.floor-form");
 const rig={motion,pelvis,spine,head,hair,panels,arms,legs,shadow,...mantle(shadow,mats,tools)};
 initShadowPose(rig);
 return rig;
}
