// Pure route sound definitions shared by the host hearing and local audio.
// These are deliberately stationary authored interactions, never live actors.
import { distance, sight } from "./floor.js";
import { height } from "./stairs.js";

export const EXIT_NOISE_INTERVAL=1.25;
const DURATION=50;
const finite=Number.isFinite;
export const EXIT_AUDIO_ROUTES=Object.freeze({
  "dorm:front":{name:"งัดประตูหน้า",radius:22},
  "dorm:rear":{name:"ตัดโซ่รั้วหลัง",radius:12},
  "dorm:fire":{name:"หมุนกลอนดาดฟ้า",radius:16},
  "hospital:0":{name:"ระบบคีย์การ์ด",radius:8},
  "hospital:1":{name:"เคลื่อนย้ายสิ่งกีดขวาง",radius:18},
  "hospital:2":{name:"ดึงโซ่ประตูเหล็ก",radius:28},
  "hospital:3":{name:"ติดต่อหน่วยกู้ภัย",radius:25},
});
export const canonicalExitAudioId=(game,id)=>Object.hasOwn(EXIT_AUDIO_ROUTES,id)?id:`${game?.hospital?"hospital":"dorm"}:${id}`;
export const exitAudioStage=elapsed=>elapsed>=DURATION?"open":String(Math.max(0,Math.min(3,Math.floor((finite(elapsed)?elapsed:0)/(DURATION/4)))));
export function exitNoiseKind(id,elapsed){
  return Object.hasOwn(EXIT_AUDIO_ROUTES,id)?`exit-${id.replace(":","-")}:${exitAudioStage(elapsed)}`:null;
}
export const EXIT_FLARE_KIND="exit-hospital-3:flare",EXIT_FLARE_AT=37.5;
const byKind=Object.freeze(Object.fromEntries([
  ...Object.entries(EXIT_AUDIO_ROUTES).flatMap(([id,p])=>[0,1,2,3,"open"].map(stage=>[exitNoiseKind(id,stage==="open"?DURATION:stage*12.5),Object.freeze({id,stage:String(stage),range:p.radius,ttl:1.65,label:p.name})])),
  [EXIT_FLARE_KIND,Object.freeze({id:"hospital:3",stage:"flare",range:25,ttl:1.65,label:"จุดพลุส่งสัญญาณ"})],
]));
export const EXIT_HEARING=byKind;
export const exitNoiseProfile=kind=>Object.hasOwn(byKind,kind)?byKind[kind]:null;

// Noise-band scrapes and short descending pitched material resonances.
// Each cue fits in a 1.25 s work pulse. No timers, looped music or samples.
const grit=(hz,len,level,delay=0,q=1.2)=>({type:"noise",hz,len,level,delay,q});
const ring=(hz,end,len,level,delay=0,wave="triangle")=>({type:"tone",hz,end,len,level,delay,wave});
const lever=(hz=440,delay=0,level=.23)=>[grit(hz,.28,level,delay),ring(hz*1.72,hz*1.28,.31,level*.38,delay+.08)];
const link=(hz=1800,delay=0,level=.19)=>[grit(hz,.08,level,delay,1.8),ring(hz*.66,hz*.54,.21,level*.38,delay+.03)];
const thud=(delay=0,level=.31)=>[grit(170,.22,level,delay,.75),ring(85,42,.18,level*.33,delay)];
const key=(delay=0)=>[grit(3900,.055,.13,delay),ring(1090,1090,.08,.048,delay+.035,"sine")];
const reject=(delay=0)=>[ring(420,385,.17,.069,delay,"square"),ring(420,385,.13,.061,delay+.21,"square")];
const radio=(delay=0,level=.22)=>[grit(1900,.18,level,delay),grit(980,.24,level*.68,delay+.2),grit(2800,.11,level*.75,delay+.49)];
const rotor=(delay=0)=>[...Array.from({length:5},(_,i)=>grit(148,.095,.16,delay+.11*i,1.1)),ring(65,59,.57,.062,delay,"sine")];
const recipes=Object.freeze({
  "dorm:front":[
    [...lever(580),...link(1650,.38),grit(910,.16,.12,.66)], // slide prybar under latch
    [...lever(365,0,.29),ring(335,148,.43,.082,.26),...thud(.66,.24)], // lever force
    [grit(740,.81,.23),ring(450,182,.89,.105,.08),...link(2050,.66)], // metal bending
    [...lever(315,0,.31),grit(1450,.28,.18,.48),...thud(.82,.34)], // wrenching latch loose
    [...link(1950),...thud(.15,.38),grit(240,.58,.27,.33),ring(235,385,.56,.075,.38)], // lever slips, gate opens
  ],
  "dorm:rear":[
    [...link(2150),...link(1700,.19,.14),grit(1150,.23,.14,.4)], // chain gathering
    [grit(870,.47,.185),ring(940,580,.34,.082,.1),...link(2130,.62)], // shears close
    [grit(1800,.68,.19),ring(1280,590,.65,.092,.12),...link(2450,.72)], // deformed chain
    [...lever(970,0,.19),...link(1980,.39,.23),...link(2370,.69,.17)], // final squeezing
    [grit(3300,.08,.34),...link(1920,.12,.24),...link(1560,.24,.21),...thud(.49,.23),grit(500,.45,.20,.55)], // link breaks
  ],
  "dorm:fire":[
    [...link(1460),grit(880,.22,.16,.23),...link(1200,.48,.13)], // mechanism cover
    [grit(680,.52,.19),ring(175,112,.56,.078,.04),...link(1080,.65)], // rusty bolt turning
    [grit(530,.62,.22),ring(190,325,.4,.077,.14),...link(950,.65)], // bolt travels
    [...lever(520,0,.2),...lever(290,.49,.22)], // turn and push
    [...link(1100,0,.21),grit(370,.69,.27,.15),...thud(.77,.31)],
  ],
  "hospital:0":[
    [...key(),...reject(.12)], // card denied
    [...key(),...key(.22),...key(.43),...reject(.63)], // code retry
    [grit(2250,.08,.16),ring(94,60,.22,.07,.03,"sine"),...key(.38),ring(260,425,.31,.068,.56,"sine")], // reset relay
    [...key(),ring(685,685,.17,.068,.17,"sine"),ring(930,930,.14,.055,.37,"sine"),grit(165,.55,.17,.52)], // acceptance and drive
    [ring(980,980,.16,.086,0,"sine"),grit(123,.61,.27,.11),ring(58,53,.72,.08,.12,"sine"),...thud(.84,.24)],
  ],
  "hospital:1":[
    [...link(1250,0,.24),ring(280,130,.15,.084,.15),...thud(.42,.25)], // wheel brakes
    [grit(330,.64,.27),ring(460,640,.57,.075,.06),grit(720,.31,.13,.58)], // bed wheels
    [grit(170,.87,.26),grit(475,.52,.19,.18),...thud(.84,.35)], // heavy cupboard slides
    [...lever(520,0,.29),...link(1460,.38,.22),...thud(.81,.27)], // latch
    [...thud(0,.46),grit(405,.76,.29,.15),ring(220,112,.61,.08,.22)],
  ],
  "hospital:2":[
    [...link(1600),...lever(435,.22,.24),ring(112,57,.22,.1,.64)], // release motor lock
    [...link(1690,0,.23),grit(280,.74,.30),ring(83,62,.75,.095,.05),...link(1340,.68,.22)], // chain lift
    [...link(1460,0,.29),...link(1950,.35,.22),grit(220,.86,.34),ring(89,68,.83,.11,.05)], // shutter moves
    [grit(160,.96,.37),ring(66,51,.92,.13,.04),...link(1810,.56,.24),...link(1200,.85,.16)], // final raise
    [...link(1420,0,.29),grit(110,.36,.4,.08),...thud(.37,.47),ring(60,34,.7,.14,.40)],
  ],
  "hospital:3":[
    [grit(1750,.24,.21),ring(745,398,.34,.06,.14,"sine"),grit(1200,.53,.18,.46)], // tuning static
    [...radio(),ring(580,620,.12,.061,.16,"sine"),grit(720,.28,.17,.71)], // intermittent response
    [...radio(0,.18),ring(665,665,.12,.056,.68,"sine"),ring(540,540,.12,.055,.85,"sine")], // radio coordinates confirmation
    [grit(1300,.24,.13),...rotor(.22)], // approaching rotor and quiet radio chatter
    [...thud(0,.18),...rotor(.28),grit(112,.68,.16,.34)], // landing, steady rotor
    [grit(2800,.13,.36),grit(1160,.41,.22,.04),...rotor(.38)], // one actual flare at 37.5 s
  ],
});
export function exitSoundRecipe(kind){
  const p=exitNoiseProfile(kind);return p?recipes[p.id][p.stage==="open"?4:p.stage==="flare"?5:Number(p.stage)]:null;
}

// Same distance and occlusion envelope as host hearing: wall reduces
// effective radius and gain, a separate floor is inaudible except the
// existing shared staircase. No cue is derived from an actor's position.
export function exitAcoustics(game,listener,point,yaw,id){
  const profile=EXIT_AUDIO_ROUTES[id];
  if(!profile||!listener||!point||listener.eliminated||listener.transit||![listener.x,listener.z,point.x,point.z,yaw].every(finite))return null;
  const d=distance(listener,point),covered=!sight(listener,point,game),range=profile.radius*(covered?.58:1);
  if(!finite(d)||d>=range)return null;
  const dx=point.x-listener.x,dz=point.z-listener.z;
  const dy=(listener.floor!=null&&point.floor!=null?height(point)-height(listener):0)-.45;
  return {gain:Math.max(.08,1-d/range)*(covered?.63:1),at:[dx*Math.cos(yaw)-dz*Math.sin(yaw),dy,dz*Math.cos(yaw)+dx*Math.sin(yaw)]};
}
