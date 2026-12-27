// Instruments and furniture are local to a single batched LOD prototype.
// -Z is the operating face, +Z the back. Side runs face the open aisle.
import * as T from "three";
import {basementModel} from "./hospital-b1-models.js";

const pi=Math.PI,both=[-1,1],ink=0x1c3034,slate=0x495b61,steel=0x92a8a8,chrome=0xc2d0cb,
  paper=0xe6dfc3,bone=0xd2dacf,teal=0x417b76,blue=0x4c7591,red=0xaf3933,amber=0xc38739,
  jade=0x73a58c,brick=0x834a45,glass=0x24464c,light=0xb5edcf,wood=0x96734e;
const common={locker:"locker",wc:"porcelain",urinal:"urinal",bin:"wastebasket"};
const lateral=new Set(("files intake archives blood meds dispense stock reagents scope analyser ctCabinet mriCabinet "+
  "sampleFridge centrifuge vials drinks cooler prep oven cargo pharmaFridge stocks queue special registration "+
  "grocery network film xControl erGear bleed bp neuro consult skin dressing electrician pcb rescue wheelchair "+
  "lifeSupport observation sharps splints accessible staffLockers triage sofa").split(" "));

export function outpatientModel(b,p){
  const {model:m,x,z,w,d,dir=1,wallSide=1}=p;
  if(common[m])return basementModel(b,{...p,model:common[m]});
  const side=lateral.has(m),angle=side?wallSide*pi/2:dir<0?pi:0;
  const a=side?d:w,c=side?w:d,f=-c/2,ca=Math.cos(angle),sa=Math.sin(angle);
  const pos=(u,y,v)=>[x+u*ca+v*sa,y,z+v*ca-u*sa];
  const box=(u,y,v,W,H,D,col,rz=0,rx=0,mat="plain")=>
    b.box(...pos(u,y,v),W,H,D,mat,col,angle,rz,rx);
  const lamp=(u,y,v,W,H,D,col)=>box(u,y,v,W,H,D,col,0,0,"neon");
  const part=(geo,u,y,v,col,rz=0,rx=0,ry=0)=>
    b.part(geo,...pos(u,y,v),"plain",col,angle+ry,rz,rx);
  const tube=(u,y,v,r,len,col,axis="y",n=8)=>
    part(new T.CylinderGeometry(r,r,len,n),u,y,v,col,axis==="x"?pi/2:0,axis==="z"?pi/2:0);
  const ring=(u,y,v,r,t,col,axis="z",n=14)=>
    part(new T.TorusGeometry(r,t,4,n),u,y,v,col,0,axis==="y"?pi/2:0,axis==="x"?pi/2:0);
  const oval=(u,y,v,W,H,D,col)=>part(new T.SphereGeometry(1,10,6).scale(W,H,D),u,y,v,col);
  const cord=(points,r=.012,col=ink)=>{
    const path=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...pos(...q))));
    b.part(new T.TubeGeometry(path,10,r,4,false),0,0,0,"plain",col);
  };
  const cross=(u,y,v,r,col=red)=>{
    box(u,y,v,r*.31,r,.014,col);box(u,y,v,r,r*.31,.015,col);
  };
  function worktop(h,col=steel,open=false,rolling=false){
    box(0,h-.039,0,a,.078,c,chrome);
    if(!open){
      box(0,h*.49,.017,a-.074,h-.096,c-.046,col);
      box(0,.087,0,a-.11,.17,c-.09,slate);
      box(0,h-.139,f+.007,a-.042,.053,.039,ink);
    }else for(const s of both)for(const k of both){
      const u=s*(a/2-.088),v=k*(c/2-.08);
      box(u,h/2+(rolling?.05:0),v,.062,h-(rolling?.144:.027),.065,col);
      if(rolling)tube(u,.078,v,.078,.062,ink,"x");
    }
  }
  function pack(u,y,v,W,H,D,col,medical=false){
    box(u,y,v,W,H,D,col);
    box(u,y+H*.39,v,W+.009,.042,D+.009,chrome);
    box(u,y,v-D*.5-.006,W*.71,H*.51,.013,paper);
    if(medical)cross(u,y,v-D*.5-.017,Math.min(H*.39,W*.46));
    else box(u,y,v-D*.5-.014,W*.39,.019,.007,slate);
  }
  function folder(u,y,v,col=amber){
    box(u,y+.013,v,.4,.026,.279,col);
    box(u,y+.029,v,.339,.008,.245,paper);
    for(let i=0;i<4;i++)box(u-.026,y+.035,v-.066+i*.043,.22-i*.023,.004,.011,steel);
    box(u+.16,y+.037,v,.031,.01,.112,slate);
  }
  function screen(u,y,v,W,H,mode="records"){
    box(u,y,v,W,H,.074,ink);
    box(u,y,v-.041,W*.903,H*.846,.018,glass);
    const px=(x,y,w,h,col,spin=0)=>box(u+x*W,y*H+base,v-.055,w*W,h*H,.011,col,spin);
    const base=y;
    if(mode==="trace"){
      for(const [x,z,w,h,turn] of [[-.3,0,.24,.028,0],[-.155,.1,.027,.24,-.56],[-.074,-.05,.029,.59,.11],
        [.02,-.11,.027,.41,-.58],[.21,.053,.26,.03,0]])px(x,z,w,h,light,turn);
      px(.27,-.24,.21,.061,amber);
    }else if(mode==="film"){
      for(const s of both){
        oval(u+s*W*.176,y,v-.063,W*.125,H*.348,.014,steel);
        for(let i=-2;i<=2;i++)px(s*.174,i*.093,.24,.014,bone,s*.13);
      }
      px(0,0,.031,.65,bone);
    }else if(mode==="scan"){
      for(const s of both)ring(u+s*W*.212,y,v-.055,H*.266,.023,steel);
    }else if(mode==="cctv"){
      for(const s of both)for(const k of both)px(.213*s,.189*k,.389,.342,s*k===1?0x4a6968:0x344d53);
      px(.32,.286,.09,.049,red);
    }else{
      px(0,.27,.8,.079,mode==="queue"?amber:jade);
      for(let i=0;i<3;i++)px(-.09+i*.031,.087-i*.15,.55-i*.098,.036,i===1?bone:steel);
    }
  }
  function monitor(u,h,v,mode="records",scale=1){
    box(u,h+.021,v,.352*scale,.04,.146,slate);
    box(u,h+.169,v,.076,.32,.065,steel);
    screen(u,h+.126+.215*scale,v,.68*scale,.43*scale,mode);
  }
  function labRack(u,h,v,color=red,n=5){
    const width=n*.075+.041;
    for(const y of [.031,.167])box(u,h+y,v,width,.027,.134,steel);
    for(let i=0;i<n;i++){
      const t=u+(i-(n-1)/2)*.075;
      tube(t,h+.146,v,.026,.238,bone);
      tube(t,h+.089,v,.027,.086,color);
      tube(t,h+.27,v,.032,.043,i%2?color:blue);
    }
  }
  function basin(u,h,v,W=.68){
    box(u,h+.019,v,W,.046,.49,bone);
    box(u,h+.048,v-.016,W-.11,.025,.339,steel);
    box(u,h+.064,v-.042,W-.18,.016,.246,glass);
    tube(u,h+.198,v+.19,.026,.38,chrome);
    tube(u,h+.37,v+.095,.026,.21,chrome,"z");
    tube(u,h+.33,v-.01,.032,.112,chrome);
  }
  function chair(u,v,col=blue,scale=1,exam=false){
    const W=.64*scale;
    tube(u,.08,v,.305*scale,.123,slate);
    tube(u,.318,v,.088,.42,steel);
    box(u,.538,v,W,.13,.61*scale,col);
    box(u,.97,v+.282*scale,W,.87,.123,col,0,.14);
    for(const s of both){
      box(u+s*W*.5,.668,v,.035,.312,.051,chrome);
      box(u+s*W*.5,.8,v-.074,.115,.075,.51*scale,slate);
    }
    if(exam){
      box(u,1.424,v+.34,.062,.245,.061,steel);
      box(u,1.528,v+.331,.408,.23,.131,col);
      box(u,.312,v-.263,.45,.49,.091,col,0,-.21);
      box(u,.098,v-.36,.49,.05,.23,ink);
    }
  }
  function seatRow(count,col){
    box(0,.36,.02,a-.14,.082,.115,slate);
    for(const s of both){
      box(s*a*.393,.175,.018,.063,.35,.07,steel);
      box(s*a*.393,.037,0,.079,.074,c*.84,slate);
    }
    for(let i=0;i<count;i++){
      const u=a*((i+.5)/count-.5),W=a/count-.05;
      box(u,.412,.02,W*.61,.047,.189,steel);
      box(u,.48,0,W,.113,c*.79,i%3===1?steel:col);
      box(u,.8,c*.336,W,.623,.094,i%3===1?steel:col,0,.144);
      box(u+W*.47,.6,0,.037,.238,.045,chrome);
      box(u+W*.47,.71,0,.042,.044,c*.55,slate);
    }
  }
  function oxygen(u,v){
    tube(u,.692,v,.176,1.31,teal,"y",12);tube(u,1.213,v,.18,.16,bone);
    part(new T.CylinderGeometry(.058,.175,.172,10),u,1.425,v,teal);
    tube(u,1.57,v,.047,.158,steel);tube(u,1.646,v,.032,.24,amber,"x");
    tube(u-.078,1.716,v-.019,.079,.074,bone,"z");
    cord([[u+.061,1.64,v],[u+.21,1.35,v-.03],[u+.17,.83,v-.083],[u,.87,v-.171]],.013,ink);
  }
  function cartTray(u,h,v,W=.67){
    box(u,h+.028,v,W,.056,.41,steel);
    for(let i=0;i<5;i++)box(u+(i-2)*W*.16,h+.068,v,.029,.023,.28-i*.016,i%2?ink:chrome,.0);
    for(const s of both)box(u+s*W*.48,h+.069,v,.026,.073,.42,chrome);
  }
  function cool(col,mode){
    const h=mode==="samples"?1.56:2.18;
    box(0,h*.5,.08,a,h,c-.16,col);
    box(0,h*.48,f+.075,a-.12,h-.29,.145,glass);
    for(const s of both)box(s*(a*.49-.027),h*.5,f+.045,.068,h,.102,col);
    for(let i=0;i<3;i++){
      const y=.21+i*(h-.27)/3;
      box(0,y,f+.059,a-.094,.038,.204,chrome);
      if(mode==="blood"){
        for(let j=-2;j<=2;j++){
          const u=j*a*.173;
          box(u,y+.252,f-.013,a*.134,.422,.072,0x822b35);
          box(u,y+.295,f-.058,a*.099,.15,.022,paper);
          tube(u,y+.495,f-.027,.021,.083,bone);
        }
      }else if(mode==="samples")for(const s of both)labRack(s*a*.235,y+.026,f+.042,red,6);
      else for(let j=0;j<6;j++){
        const u=a*((j+.5)/6-.5)*.91;
        box(u,y+.222,f+.016,a*.109,.385,.127,[teal,red,amber,bone][(i+j)%4]);
        box(u,y+.242,f-.05,a*.11,.093,.01,paper);
      }
    }
    box(0,h-.09,f+.04,a,.197,.143,chrome);
    lamp(a*.3,h-.09,f-.035,.242,.081,.014,mode==="blood"?red:jade);
  }
  if(m.startsWith("desk")){
    const n=Number(m.slice(4)),wet=[21,22,28,29,42].includes(n),desk=n===9;
    const h=desk?1.155:1.035;
    const color=wet?steel:[4,15].includes(n)?jade:[1,8,10,11,12,23,25].includes(n)?blue:
      [5,17,18,42,43].includes(n)?brick:[13,19,20,26,27].includes(n)?wood:teal;
    worktop(h,color,wet);
    if([38,40,44].includes(n)){
      // Recessed instrument / dressing storage under the existing counter.
      for(const side of both){
        const u=side*.48;
        box(u,.513,f+.016,.936,.671,.038,slate);
        box(u,.526,f-.007,.826,.572,.019,n===38?glass:steel);
        for(const y of [.376,.633]){
          box(u,y,f-.021,.769,.024,.016,chrome);
          for(let i=-1;i<=1;i++){
            const x=u+i*.218;
            if(n===38){
              box(x,y+.114,f-.037,.027,.197,.023,chrome);
              ring(x,y+.168,f-.049,.043,.009,bone);
            }else{
              box(x,y+.095,f-.046,.168,.153,.058,n===40?jade:bone);
              box(x,y+.123,f-.079,.144,.041,.011,n===40?paper:red);
            }
          }
        }
        box(side*.067,.531,f-.042,.039,.202,.049,chrome);
      }
    }
    if(desk){
      for(const s of both){
        monitor(s*1.46,h,.119,"queue",1.14);
        box(s*1.46,h+.02,-.17,.66,.04,.207,ink);
        box(s*2.12,h+.19,0,.323,.38,.4,slate);
        box(s*2.12,h+.21,-.21,.22,.044,.033,ink);
        box(s*2.12,h+.153,-.256,.166,.014,.143,paper);
        // Protective rails fixed to the face of the counter.
        box(s*1.55,.553,f+.023,1.536,.678,.045,0x355c5a);
        box(s*1.55,.553,f,1.485,.633,.014,0x447b70);
        for(let j=0;j<9;j++)box(s*(.907+j*.163),.551,f-.012,.020,.572,.016,0x335d58);
        box(s*.756,.554,f+.008,.043,.687,.052,chrome);
        box(s*2.349,.549,f+.027,.053,.927,.068,steel);
      }
      box(0,.123,f+.009,a-.091,.117,.048,ink);
      box(0,.939,f+.012,a-.103,.032,.055,steel);
      // Old corded phone, paper trays and a tipped stack of registers.
      box(-.618,h+.063,-.061,.361,.126,.293,slate);
      for(let j=0;j<4;j++)for(let k=0;k<3;k++)
        box(-.71+.056*k,h+.131,-.159+.049*j,.039,.019,.031,j===3?steel:bone);
      box(-.484,h+.17,-.063,.079,.062,.271,ink);
      for(const v of [-.186,.055])oval(-.484,h+.144,v,.071,.059,.058,ink);
      cord([[-.483,h+.149,.05],[-.393,h+.044,.136],[-.323,h+.019,.068],[-.358,h+.02,-.067],[-.438,h+.071,-.04]],.009,ink);
      for(let j=0;j<4;j++){
        const tilt=[.07,-.041,.19,.11][j];
        part(new T.BoxGeometry(.414,.038,.297),.635,h+.022+j*.046,-.03,paper,0,0,tilt);
        part(new T.BoxGeometry(.424,.009,.309),.635,h+.045+j*.046,-.03,[brick,blue,slate,wood][j],0,0,tilt);
      }
      for(const s of both)cord([[s*1.46,h+.21,.159],[s*1.42,h+.025,.261],[s*1.83,h+.012,.242],[s*2.028,h+.073,.145]]);
      folder(0,h,-.201);cross(0,.548,f-.017,.49,paper);return;
    }
    if(wet){
      const child=n===28;
      if(n===42){basin(-.53,h,.11);cartTray(.43,h,-.085);return;}
      for(const s of both){
        const u=s*.49;
        if(n===29&&s>0)continue;
        box(u,h+.015,0,.78,.059,.384,bone);
        box(u,h+.046,-.03,.61,.022,.255,slate);
        tube(u,h+.182,.135,.026,.31,chrome);
        tube(u,h+.322,.051,.026,.174,chrome,"z");
        tube(u,.477,.077,.041,.93,steel);
        for(const k of both)box(u+k*.375,1.67,.16,.039,.895,.043,chrome);
        box(u,1.735,.15,.746,.83,.037,child?0x7e9d97:0x689094);
        box(u,1.965,.12,.031,.427,.01,chrome,-.52);
      }
      if(n===29)for(const s of both)tube(.45,1.16+s*.13,.09,.029,.83,chrome,"x");
      return;
    }
    const terminal=(mode="records",u=0)=>{
      monitor(u,h,c*.295,mode,1.09);
      box(u,h+.02,f+.103,.56,.039,.166,slate);
      for(let i=-1;i<=1;i++)box(u,h+.044,f+.1+i*.041,.49,.006,.012,steel);
    };
    const printer=u=>{
      box(u,h+.135,0,.428,.27,.374,bone);
      box(u,h+.173,f+.02,.314,.052,.105,ink);
      box(u,h+.155,f-.017,.22,.011,.122,paper);
      box(u,h+.29,.022,.38,.05,.296,slate);
    };
    const ledge=(col)=>{for(const s of both)box(s*.91,1.59,.106,.056,1.14,.065,steel);
      box(0,2.13,.096,1.94,.186,.116,col);box(0,1.803,.115,1.82,.51,.038,0x7eaaa9);};
    switch(n){
      case 1:
        box(0,1.59,.151,1.87,1.118,.096,bone);
        lamp(0,1.639,.09,1.718,.848,.025,0xc2e4d4);
        for(const s of both)screen(.43*s,1.63,.035,.73,.778,"film");
        folder(0,h,-.046);break;
      case 2:terminal();printer(.706);folder(-.692,h,.011);break;
      case 3:case 16:
        labRack(-.655,h,0,red,6);labRack(.647,h,0,n===16?amber:blue,5);break;
      case 4:case 27:
        ledge(n===4?jade:blue);
        if(n===27)terminal("queue");
        else for(const s of both)pack(.61*s,1.19,-.01,.416,.286,.279,bone,true);
        if(n===27){box(.696,1.134,0,.312,.193,.254,ink);box(.696,1.24,-.022,.187,.019,.154,paper);folder(-.676,h,0);}
        break;
      case 5:terminal("trace");folder(-.63,h,.027);pack(.661,1.185,-.013,.438,.3,.32,red,true);break;
      case 6:
        folder(.61,h,-.11);monitor(-.61,h,.146,"trace",.8);
        for(const s of both){ring(.123*s,1.077,-.207,.096,.021,s>0?red:amber,"y");box(.123*s,1.087,-.131,.132,.029,.065,paper);}
        box(-.632,1.097,-.22,.26,.121,.118,bone);break;
      case 7:terminal("records",-.505);printer(.656);folder(.126,h,-.044);break;
      case 8:labRack(-.618,h,0,red);labRack(.632,h,0,amber);break;
      case 10:case 11:
        terminal("scan");monitor(n===10?-.679:.679,h,.223,n===10?"records":"film",.79);
        for(let i=0;i<4;i++)box((n===10?.56:-.56)+(i-1.5)*.101,1.07,-.204,.084,.055,.138,i===0?red:steel);
        break;
      case 12:pack(-.474,1.42,.106,.8,.77,.47,slate);labRack(.686,h,-.012,red);break;
      case 13:case 14:
        if(n===14)basin(-.468,h,.028);
        else for(let i=0;i<4;i++)box(-.445,h+.03+i*.05,0,.71,.045,.36,i%2?steel:paper);
        for(let j=0;j<4;j++)tube(.436,1.054+j*.039,0,.171,.039,bone);break;
      case 15:case 20:case 45:
        folder(.608,h,.032);pack(-.641,1.19,0,.49,.306,.326,n===15?teal:amber,n===15);break;
      case 31:
        terminal("records",-.397);folder(.582,h,-.19,jade);
        box(.572,1.142,.181,.39,.206,.227,bone);
        box(.572,1.159,.062,.313,.13,.017,glass);
        lamp(.572,1.168,.048,.163,.032,.014,light);
        break;
      case 17:case 46:
        box(-.55,1.248,.026,.564,.425,.321,slate);box(-.55,1.28,-.142,.434,.202,.017,ink);
        for(let i=-1;i<=1;i++)lamp(-.55+i*.114,1.29,-.16,.053,.061,.022,i?amber:red);
        if(n===46)for(const s of both)ring(.61,1.076+s*.024,.061,.199,.023,s>0?red:blue,"y");
        break;
      case 18:case 34:terminal("trace");folder(-.625,h,0);break;
      case 19:case 26:monitor(.56,h,.101,"queue",.88);folder(0,h,-.033);
        for(let j=0;j<(n===26?4:1);j++)folder(-.59,h+j*.039,0,j%2?teal:blue);break;
      case 23:terminal();printer(-.707);tube(.677,1.154,.06,.045,.237,slate);
        box(.653,1.295,.037,.255,.116,.173,ink);lamp(.66,1.288,-.056,.18,.03,.016,red);break;
      case 24:terminal();box(.671,1.137,.02,.479,.205,.32,ink);lamp(.682,1.242,.022,.331,.02,.099,red);
        for(const s of both)pack(-.68,1.137+(s+1)*.108,0,.352,.207,.296,amber);break;
      case 25:
        for(const s of both)for(const j of [0,1])screen(s*.454,1.456+j*.557,.114,.877,.536,"cctv");
        for(const s of both)box(s*.806,1.604,.165,.048,1.163,.06,steel);
        for(let j=-3;j<=3;j++)box(j*.15,1.063,-.089,.11,.056,.117,j?steel:red);
        tube(.748,1.147,-.111,.059,.221,ink);break;
      case 30:case 32:case 35:case 41:
        folder(0,h,f+.189);monitor(.609,h,.174,n===32?"film":"records",.91);
        if(n===35)oval(-.573,1.168,.028,.264,.14,.156,amber);
        else{ring(-.589,1.066,0,.165,.017,ink,"y");tube(-.411,1.065,-.135,.055,.047,chrome);}break;
      case 33:for(const s of both)for(let j=0;j<4;j++)folder(.621*s,h+.042*j,.047,j%2?brick:jade);break;
      case 36:
        terminal();
        tube(-.631,1.069,-.043,.031,.452,steel,"z");
        tube(-.631,1.069,-.263,.051,.086,ink,"z");
        tube(-.631,1.069,-.309,.037,.011,paper,"z");
        box(.654,1.071,0,.35,.048,.039,chrome);box(.803,1.074,0,.076,.068,.18,ink);break;
      case 37:case 38:
        monitor(-.517,h,.143,n===37?"scan":"records");cartTray(.49,h,-.081);
        tube(.676,1.343,.22,.028,.573,chrome);tube(.676,1.587,.119,.104,.34,slate,"z");break;
      case 39:case 44:
        for(let i=0;i<4;i++)tube(-.56,1.111+i*.139,.062,.069,.483,bone,"x");cartTray(.486,h,0);break;
      case 40:case 43:cartTray(-.48,h,0);pack(.53,1.22,.083,.59,.375,.47,n===43?teal:bone,true);break;
      case 47:case 48:case 49:
        for(const s of both)pack(s*.442,1.27,0,.781,.467,c*.83,n===47?amber:n===48?bone:red,n===49);
        break;
      default:throw Error("F1 desk "+n);
    }
    return;
  }
  function examinationLamp(u,v,r=.249){
    tube(u,1.171,v,.032,2.342,chrome);
    tube(u*.51,2.324,v,.029,Math.abs(u)+.055,steel,"x");
    tube(0,2.222,v,.05,.223,slate);
    part(new T.CylinderGeometry(.125,r,.179,12),0,2.066,v,bone);
    tube(0,1.971,v,r*.87,.021,light,"y",12);
  }
  function drip(u,v){
    tube(u,1.36,v,.019,1.83,chrome);
    tube(u*.81,2.24,v,.017,.228,steel,"x");
    box(u*.64,2.012,v,.178,.346,.077,bone);
    box(u*.64,1.922,v,.177,.112,.08,jade);
    cord([[u*.64,1.84,v],[u*.51,1.42,v-.06],[u*.69,1.08,v-.25],[u*.6,.808,v-.33]],.009,bone);
  }
  if(m.endsWith("Bed")||["trauma","resus","observe"].includes(m)){
    const child=m==="childBed",emergency=["trauma","resus","emergencyBed","traumaBed"].includes(m);
    const linen=child?amber:emergency?teal:m==="sutureBed"?jade:m==="heartBed"?brick:blue;
    const L=c-.076,head=child?.702:L*.43,W=child?.772:a*.79;
    // Leave the full centre and foot of every under-bed refuge clear.
    for(const s of both)for(const t of both){
      const u=s*(a*.5-.131),v=t*L*.402;
      tube(u,.098,v,.098,.073,ink,"x");
      box(u,.371,v,.054,.44,.066,steel);
    }
    box(0,.612,0,a-.08,.131,L,steel);
    box(0,.749,child?.131:0,W,.156,child?1.51:L-.116,bone);
    box(0,.842,head-.312,W*.786,.108,.39,paper);
    box(0,.848,child?-.283:-L*.247,W+.036,.067,child?.382:L*.318,linen);
    for(const s of both){
      box(s*.525,.93,head,.05,.657,.047,chrome);
      box(s*.525,.838,0,.046,.305,.06,chrome);
      box(s*.525,.975,head*.5,.047,.054,head,steel);
    }
    box(0,1.113,head,1.071,.227,.078,linen);
    if(emergency||m==="heartBed"||m==="observationBed"||m==="observe"||m==="lungBed"){
      box(-.428,1.55,head,.061,.915,.066,chrome);
      screen(-.125,1.835,head-.061,.726,.476,m==="lungBed"?"film":"trace");
      box(-.12,1.554,head-.061,.645,.061,.169,slate);
      cord([[-.28,1.527,head],[-.49,1.302,.347],[-.39,.964,.014],[-.115,.85,.05]],.014,ink);
    }
    if(emergency||["observe","observationBed","woundBed","sutureBed"].includes(m))drip(.524,head-.029);
    if(["sutureBed","skinBed","eyeBed","woundBed"].includes(m))examinationLamp(-.527,.19,m==="sutureBed"?.319:.221);
    if(m==="sutureBed"){
      // A pleated screen clips to the rail, leaving the hide below open.
      for(const v of [-.995,.714]){
        box(.552,.712,v,.114,.073,.069,steel);
        tube(.599,1.498,v,.022,1.624,chrome);
      }
      tube(.599,2.287,-.14,.027,1.756,chrome,"z");
      for(let j=0;j<10;j++){
        const v=-.937+j*.107;
        box(.594+.014*(j%2),1.611,v,.034,1.213,.114,j%2?teal:jade);
        tube(.6,2.253,v,.009,.079,steel);
        box(.594+.014*(j%2),2.116,v,.041,.074,.115,steel);
      }
    }
    if(m==="drawBed"||m==="intakeBed"){
      box(0,1.232,.463,W,.96,.169,teal,0,.37);
      for(const s of both)box(s*.48,1.036,.121,.203,.086,.612,slate);
      box(.431,1.106,.07,.191,.067,.268,m==="drawBed"?red:ink);
      if(m==="drawBed")labRack(-.288,.902,-.568);
    }
    if(child)for(const s of both){
      for(let j=0;j<5;j++)box(s*.514,1.04,-.27+j*.21,.033,.413,.038,chrome);
      box(s*.514,1.241,.109,.047,.053,1.03,amber);
    }
    if(["orthoBed","wrapBed"].includes(m)){
      for(const s of both)tube(.511*s,1.386,.42,.028,.88,chrome);
      for(const v of [.29,.534])tube(0,1.56,v,.056,.953,steel,"x");
      box(0,1.383,.415,.461,.104,.36,bone);
      for(const s of both)box(.187*s,1.47,.426,.053,.21,.343,amber);
    }
    if(m==="entBed")box(0,1.023,.552,.389,.239,.278,slate);
    if(m==="reflexBed"||m==="reviewBed")folder(.159,.826,.193);
    if(m==="followBed"||m==="medicineBed")box(0,.961,.554,.68,.21,.176,jade);
    return;
  }
  if(["ct","mri"].includes(m)){
    const magnetic=m==="mri",bore=.464,outer=magnetic?1.018:.907;
    const depth=magnetic?1.48:.616,centre=c*.5-depth/2-.157;
    const shell=magnetic?0xcddedb:0xbebfaf,rim=magnetic?teal:blue;
    // Continuous, open cylindrical bore with a different tunnel and
    // independent table length for each modality. All dimensions in metres.
    const outside=new T.CylinderGeometry(outer,outer,depth,32,1,true);
    const inner=new T.CylinderGeometry(bore,bore,depth,32,1,true);
    inner.scale(-1,1,1);
    part(outside,0,1.288,centre,shell,0,pi/2);
    part(inner,0,1.288,centre,steel,0,pi/2);
    for(const s of both){
      const v=centre+s*depth/2;
      part(new T.RingGeometry(bore,outer,32),0,1.288,v,shell,0,0,s>0?0:pi);
      ring(0,1.288,v,bore+.036,.049,rim,"z",32);
      if(magnetic)ring(0,1.288,v,outer-.084,.039,chrome,"z",32);
      else for(const k of both)box(k*.721,1.303,v,.163,.26,.044,slate);
    }
    box(0,.313,centre,1.827,.626,depth+.098,shell);
    for(const s of both)box(s*.813,.457,centre,.298,.564,depth+.106,rim);
    const len=magnetic?3.06:2.42;
    box(0,.34,-.558,.614,.667,len*.656,slate);
    box(0,.71,-.583,.708,.159,len*.74,shell);
    box(0,.849,f+len/2+.123,.667,.102,len,rim);
    box(0,.92,f+len/2+.124,.588,.055,len-.08,bone);
    box(0,.985,.302,.43,.083,.274,paper);
    if(magnetic){
      box(0,1.056,.14,.531,.22,.072,steel);
      ring(0,1.16,.302,.273,.043,bone);
    }else{
      box(.85,1.147,-.238,.286,.651,.233,chrome);
      screen(.817,1.537,-.233,.391,.273);
      box(.838,.672,-.238,.157,.677,.158,slate);
      cord([[.829,1.197,-.292],[.944,.32,-.536],[.717,.08,-.494],[.27,.093,-.331]]);
    }
    return;
  }
  if(m==="xray"){
    box(0,.326,0,.69,.642,c*.657,slate);
    box(0,.755,0,.916,.234,c*.912,bone);
    box(0,.89,.731,.642,.097,.351,steel);
    box(.712,1.589,.568,.189,3.166,.266,chrome);
    box(.712,.182,.568,.37,.36,.619,slate);
    box(.36,2.892,.452,.957,.169,.52,steel);
    box(.031,2.63,.462,.219,.473,.24,chrome);
    box(.021,2.342,.468,.541,.376,.458,bone);
    box(0,2.089,.458,.367,.146,.34,slate);
    lamp(0,2.004,.456,.249,.026,.25,amber);
    cord([[.717,2.36,.428],[.601,2.091,.182],[.202,2.369,.166],[.119,2.312,.409]],.03);
    return;
  }
  if(["files","archives","intake","meds","stocks","reagents","cargo","grocery","vials","rescue","linen","battery","caseFiles","erStock","coilRack"].includes(m)){
    const boxes=["cargo","stocks","rescue","erStock"].includes(m),records=["files","archives","intake","caseFiles"].includes(m);
    const color=records?wood:boxes?blue:m==="grocery"?amber:m==="battery"?red:teal;
    const H=m==="coilRack"?1.37:2.21,rows=boxes?3:m==="grocery"?5:4;
    for(const s of both)box(s*(a*.5-.039),H*.5,0,.076,H,c,color);
    box(0,H*.5,c*.5-.046,a-.136,H,.081,slate);
    for(let j=0;j<=rows;j++){
      const y=.121+j*(H-.154)/rows;
      box(0,y,0,a-.083,.063,c,color);
      if(j===rows)break;
      const count=Math.floor((a-.185)/(boxes?.71:records?.182:.34))||1;
      const span=(a-.185)/count;
      if(m==="vials"){
        for(const s of both)labRack(s*.553,y+.034,-.38,j%2?amber:red,8);
      }else if(m==="linen"){
        for(let k=0;k<3;k++)box(0,y+.113+k*.14,0,a*.78,.134,c*.88,(j+k)%3?bone:jade);
      }else if(m==="coilRack"){
        box(0,y+.16,0,a*.631,.163,.832,bone);
        ring(0,y+.17,.14,.187,.035,steel);
      }else for(let i=0;i<count;i++){
        const u=(i-(count-1)*.5)*span;
        if(records){
          const v=f+.246,col=[bone,teal,brick,steel,amber][(i+j*3)%5];
          box(u,y+.243,v,span-.018,.418,.468,col);
          box(u,y+.292,f+.003,span*.68,.174,.018,paper);
        }else if(boxes)pack(u,y+.308,.012,span-.045,.534,c*.872,m==="cargo"?wood:m==="rescue"?red:bone,true);
        else if(m==="battery"){
          box(u,y+.19,0,span*.912,.31,.59,ink);
          box(u,y+.349,0,span*.913,.037,.598,amber);
          box(u,y+.181,-.309,.057,.21,.036,paper);
        }else{
          const col=[teal,amber,brick,blue,bone][(i+j*2)%5];
          box(u,y+.194,f+.17,span*.87,.308,.312,m==="meds"||m==="reagents"?bone:col);
          box(u,y+.235,f+.01,span*.696,.089,.016,m==="meds"||m==="reagents"?col:paper);
          if(m==="reagents")box(u,y+.372,f+.17,span*.51,.058,.191,col);
        }
      }
    }
    return;
  }
  switch(m){
    case "lead":
      box(0,1.24,0,.124,2.373,c,slate);
      for(const s of both){
        box(s*.063,1.66,0,.019,.434,1.37,0x517d73);
        box(0,.074,s*.84,.237,.143,.172,ink);
      }
      break;
    case "film":case "xControl":case "ctCabinet":case "mriCabinet":
      worktop(1.03,m==="mriCabinet"?bone:steel);
      if(m==="film"){
        box(0,1.759,.127,a*.846,1.46,.103,paper);
        for(const s of both)screen(s*.521,1.811,.053,.869,1.04,"film");
      }else{
        for(const s of both)monitor(s*.576,1.03,.145,m==="xControl"?"film":m==="ctCabinet"?"scan":"records",1.41);
        box(0,1.057,-.271,1.436,.052,.241,ink);
        if(m==="mriCabinet")for(const s of both)box(s*1.365,1.399,.26,.161,.741,.245,blue);
      }
      break;
    case "blood":case "sampleFridge":case "cooler":case "pharmaFridge":case "drinks":
      cool(m==="blood"?brick:m==="cooler"?steel:m==="drinks"?blue:teal,m==="blood"?"blood":m==="sampleFridge"?"samples":"bottles");break;
    case "staffDesk":case "registerDesk":case "return":case "seating":
      worktop(.956,m==="seating"?wood:steel,true);
      if(m==="seating")box(0,1.14,c*.43,a,.33,.069,blue);
      else if(m==="return")for(let i=0;i<5;i++)box(0,1+i*.061,0,.71,.057,.518,i%2?slate:steel);
      else{folder(-.296,.956,-.174);monitor(.21,.956,.172,"records",.897);}
      break;
    case "lobbySeats":case "rowSeats":case "queue":case "special":
      seatRow(m==="lobbySeats"?4:3,m==="special"?brick:m==="rowSeats"?teal:blue);break;
    case "printer":case "dispense":case "issue":case "registration":case "admit":case "canteen":
      worktop(.994,m==="admit"?brick:m==="canteen"?wood:teal);
      if(m==="admit"||m==="registration"){
        monitor(.548,.994,.19,"queue",1.37);folder(-.522,.994,-.161);
        box(-.638,1.128,.186,.619,.267,.279,slate);
        if(m==="registration")for(const s of both)box(s*1.214,1.35,.366,.426,.714,.296,bone);
      }else if(m==="printer"){
        box(0,1.309,0,1.13,.641,.689,bone);box(0,1.343,-.331,.797,.132,.116,ink);
        box(0,1.307,-.403,.548,.027,.173,paper);box(0,1.655,0,1.04,.084,.653,slate);
      }else{
        for(const s of both)box(s*(a*.5-.073),1.59,.29,.079,1.23,.081,steel);
        box(0,2.213,.29,a,.163,.362,m==="canteen"?amber:teal);
        for(let i=-2;i<=2;i++){
          const u=i*a*.179;
          if(m==="canteen"){box(u,1.029,0,.717,.076,.59,steel);oval(u,1.091,0,.272,.082,.173,i%2?wood:brick);}
          else pack(u,1.142,-.01,.515,.298,.526,bone,true);
        }
      }
      break;
    case "coldBox":case "cargoCart":case "archiveCart":case "medCart":case "crash":
    case "sampleCart":case "phlebotomy":case "gauze":case "suture":case "ecg":case "sharps":
      worktop(.87,steel,true,true);
      box(0,.217,0,a-.06,.046,c-.059,slate);
      if(m==="crash"||m==="ecg"){
        for(let j=0;j<3;j++){
          box(0,.333+j*.19,0,a-.163,.173,c-.14,m==="ecg"?steel:red);
          box(0,.359+j*.19,f+.038,.458,.034,.048,chrome);
        }
        monitor(0,.87,.23,"trace",1.17);
        for(const s of both){
          box(s*.233,.939,-.26,.177,.14,.328,bone);
          cord([[s*.231,.969,-.26],[s*.48,1.05,-.18],[s*.466,.496,.065],[s*.416,.764,.25]],.016,ink);
        }
      }else if(m==="sampleCart"||m==="phlebotomy"||m==="sharps"){
        labRack(-a*.196,.87,-.021,red,5);
        pack(a*.241,1.088,.025,.392,.433,.398,amber);
        box(a*.241,1.329,.02,.131,.028,.155,red);
        pack(0,.433,0,a*.65,.398,c*.7,blue);
      }else if(m==="gauze"||m==="suture"){
        cartTray(-.299,.87,-.084);
        for(let j=0;j<3;j++)tube(.32,1.002,.24-j*.241,.116,.274,bone);
        if(m==="suture")examinationLamp(.592,.23);
      }else{
        const col=m==="archiveCart"?wood:m==="coldBox"?red:m==="cargoCart"?amber:teal;
        for(const y of [.478,1.109])pack(0,y,0,a*.78,.473,c*.78,col,m!=="archiveCart");
        if(m==="coldBox")box(0,1.402,0,.614,.108,.079,slate);
      }
      break;
    case "oxygen":for(const s of both)oxygen(s*.235,-.173);box(0,.874,.106,.898,.122,.205,steel);break;
    case "screen":
      for(const s of both){
        box(0,1.034,s*(c*.5-.035),.09,2.068,.061,steel);
        box(0,.073,s*(c*.5-.071),.144,.145,.113,ink);
      }
      for(let j=0;j<15;j++)box(0,1.216,c*((j+.5)/15-.5),.056,1.632,c/15,j%2?teal:jade);
      box(0,2.049,0,.097,.058,c,chrome);break;
    case "stretcher":
      worktop(.825,steel,true,true);
      box(0,.886,0,a-.067,.169,c-.088,teal);
      box(-.831,1.015,0,.446,.081,.733,paper);
      for(const s of both){
        for(const k of both)box(s*.82,1.01,k*.48,.034,.475,.039,steel);
        box(0,1.209,s*.48,1.687,.047,.051,chrome);
      }
      break;
    case "wash":case "scope":case "centrifuge":case "analyser":case "oven":case "prep":
      worktop(.946,m==="oven"?slate:steel);
      if(m==="wash"){for(const s of both)basin(s*.697,.946,0,.992);}
      if(m==="prep"){
        box(0,.974,0,1.226,.061,.771,wood);
        for(let i=0;i<5;i++)tube(.808,.983+i*.043,0,.234,.041,bone);
        box(-.141,1.017,-.069,.619,.027,.104,chrome);box(.256,1.017,-.069,.212,.037,.087,ink);
      }
      if(m==="oven"){
        box(0,.519,f,.948,.491,.029,ink);box(0,.504,f-.021,.716,.318,.011,glass);
        box(0,.805,f-.041,1,.052,.083,chrome);
        for(const u of [-.713,0,.713])ring(u,.979,.128,.23,.023,ink,"y");
        tube(.713,1.091,.128,.203,.242,steel);
        for(const s of both)box(s*.956,1.724,.522,.056,1.58,.054,steel);
        box(0,2.537,.046,a,.231,1.092,steel);
        for(let i=-6;i<=6;i++)box(i*.149,2.411,0,.059,.058,.731,ink);
        box(0,3.713,.237,.413,2.136,.425,steel);
      }
      if(m==="scope"){
        labRack(.75,.946,0,red,8);
        for(const u of [-1,-.171]){
          box(u,.997,0,.508,.097,.593,bone);
          box(u,1.281,.163,.121,.553,.131,steel,0,.22);
          box(u,1.193,-.025,.423,.047,.341,ink);
          box(u,1.52,.042,.191,.119,.494,bone);
          tube(u,1.665,-.178,.073,.35,slate,"z");
          tube(u,1.372,-.117,.052,.218,chrome);
        }
      }
      if(m==="analyser"){box(0,1.312,0,1.794,.748,.975,bone);screen(-.414,1.439,-.486,.657,.387);
        for(let j=0;j<4;j++)box(.136+j*.183,1.348,-.506,.139,.341,.054,slate);}
      if(m==="centrifuge"){
        tube(-.72,1.188,0,.464,.48,chrome,"y",16);
        tube(-.72,1.442,0,.406,.058,ink,"y",16);
        for(let j=0;j<8;j++)tube(-.72+.261*Math.sin(j*pi/4),1.474,.261*Math.cos(j*pi/4),.054,.077,j%2?amber:red);
        tube(-.72,1.793,.379,.429,.064,bone,"z",16);labRack(.573,.946,0,blue,8);
      }
      break;
    case "dining":
      box(0,.781,0,1.787,.087,.812,wood);
      for(const s of both)for(const k of both){
        box(.767*s,.374,.323*k,.079,.743,.078,slate);
        const u=.496*k,v=.704*s;
        box(u,.238,v,.282,.47,.29,slate);
        box(u,.49,v,.608,.082,.532,s>0?teal:brick);
        box(u,.777,.959*s,.597,.553,.084,s>0?teal:brick);
      }
      box(-.419,.844,.011,.687,.035,.434,steel);tube(-.469,.878,.031,.177,.034,paper);
      tube(.228,.962,.092,.069,.269,bone);break;
    case "sofa":case "staffLockers":
      if(m==="sofa"){
        box(0,.313,0,a,.609,c,brick);box(0,.634,-.121,a-.143,.163,c-.263,wood);
        box(0,.88,.438,a,.815,.274,brick);box(a*.31,.808,0,.512,.169,.627,bone);
      }else{
        box(0,1.018,0,a,2.036,c,slate);
        for(let i=-1;i<=1;i++){
          box(i*.942,1.034,f,.891,1.941,.052,steel);
          box(i*.942+.267,.93,f-.034,.078,.241,.064,slate);
          for(let k=0;k<3;k++)box(i*.942,1.661+k*.059,f-.035,.47,.021,.034,ink);
        }
      }
      break;
    case "network":case "screens":
      box(0,1.153,0,a,2.293,c-.163,ink);
      if(m==="network")for(let j=0;j<9;j++){
        const y=.197+j*.233;
        box(0,y,f+.038,a-.18,.192,.111,slate);
        for(let i=0;i<6;i++)lamp(-.755+i*.103,y,f-.024,.051,.041,.017,i%3?jade:amber);
        box(.521,y,f-.023,.82,.081,.027,ink);
      }else for(const s of both)for(let j=0;j<3;j++)screen(s*.456,.655+j*.589,f+.03,.842,.56,"cctv");
      break;
    case "wheelchair":
      chair(0,0,teal);
      for(const s of both){
        ring(s*.411,.393,0,.352,.042,ink,"x",18);
        tube(s*.418,.391,0,.091,.122,steel,"x");
        for(let j=0;j<4;j++)box(s*.411,.392,0,.019,.656,.018,chrome,0,j*pi/4);
        box(s*.221,.164,-.487,.239,.047,.258,steel);
        box(s*.263,.311,-.348,.043,.364,.043,chrome,0,.287);
      }
      break;
    case "divider":case "openLeaf":
      box(0,1.217,0,a,2.109,c,m==="divider"?0x567672:0x8da299);
      box(0,2.257,0,a+.014,.057,c+.013,steel);
      for(const s of both)box(s*a*.42,.098,s*c*.43,.054,.198,.052,slate);
      if(m==="openLeaf")box(-.048,1.123,-.22,.094,.049,.174,chrome);
      break;
    case "accessible":
      basementModel(b,{...p,model:"porcelain"});
      for(const s of both){
        tube(s*.327,.776,0,.026,.746,chrome,"z");
        tube(s*.327,.391,-.314,.026,.78,chrome);
      }
      break;
    case "infantShelf":
      worktop(.93,bone,true);box(0,.986,0,a,.102,c,amber);break;
    case "basket":
      for(let i=0;i<4;i++){
        box(0,.209+i*.1,0,a*.819,.343,c*.73,red);
        box(0,.356+i*.1,0,a*.951,.057,c*.84,ink);
      }
      box(0,.679,0,a*.796,.058,c*.69,brick);break;
    case "scale":
      box(0,.098,0,a,.173,c,steel);box(0,.18,0,a-.091,.026,c-.088,slate);
      box(0,.785,.323,.083,1.53,.105,steel);
      tube(0,1.491,.293,.194,.16,paper,"z",14);
      box(-.038,1.523,.209,.015,.172,.018,red,.47);break;
    case "bp":case "triage":case "neuro":case "bleed":case "consult":case "skin":case "dressing":
      chair(0,0,m==="bleed"?brick:m==="consult"?wood:teal,.95,["bleed","skin","neuro"].includes(m));
      if(m==="bp"||m==="triage"||m==="bleed"){
        box(.426,.81,0,.316,.114,.681,chrome);
        ring(.418,.982,.053,.143,.026,ink);
        cord([[.418,.982,.178],[.618,.74,.093],[.661,1.216,.11],[.53,1.325,.201]]);
        box(.505,.79,.244,.051,1.067,.061,slate);
        screen(.465,1.412,.226,.421,.281,"trace");
      }
      if(m==="bp"){
        // Platform and graduated column next to the pressure cuff chair.
        box(-.591,.059,.027,.488,.116,.652,bone);
        for(const s of both)box(-.591+s*.101,.121,-.042,.154,.015,.377,slate);
        box(-.591,.744,.293,.081,1.426,.071,chrome);
        for(let j=0;j<9;j++)box(-.591,.649+j*.063,.254,.051,.011,.012,ink);
        box(-.591,1.421,.242,.365,.226,.163,bone);
        box(-.591,1.42,.153,.281,.137,.019,ink);
        lamp(-.591,1.426,.139,.146,.044,.013,light);
      }
      if(m==="skin")examinationLamp(.52,.34,.213);
      if(m==="dressing")for(let i=0;i<3;i++)tube(-.406,.951,.126-i*.17,.079,.22,paper);
      if(m==="neuro"||m==="consult")box(.389,.866,-.117,.323,.059,.463,wood);
      break;
    case "eyeChair":case "entChair":
      chair(0,0,blue,.81,true);examinationLamp(.611,.16,.192);
      box(-.548,1.127,.086,.049,1.83,.052,steel);box(-.278,1.739,.031,.609,.055,.085,chrome);
      if(m==="eyeChair"){
        for(const s of both){tube(s*.154,1.443,-.01,.176,.17,slate,"z",12);tube(s*.154,1.443,-.112,.091,.06,ink,"z");}
        box(0,1.613,.011,.051,.276,.047,chrome);
      }else{
        tube(-.226,1.527,-.038,.066,.453,ink,"z");
        cord([[-.226,1.529,.146],[-.224,1.749,.073],[-.53,1.38,.011],[-.548,.842,.045]]);
      }
      break;
    case "paeds":
      worktop(.838,teal,true);box(0,.927,0,1.176,.176,.744,paper);
      for(const s of both)box(s*.493,1.079,0,.163,.247,.744,amber,s*.49);
      box(0,1.159,.239,.398,.268,.125,slate);lamp(0,1.16,.171,.302,.147,.038,light);break;
    case "splints":case "pcb":case "electrician":
      box(0,1.043,c*.395,a,2.081,.09,slate);
      box(0,.122,0,a,.222,c,steel);
      if(m==="splints")for(let j=-2;j<=2;j++){
        const u=j*.357;box(u,1.034,.012,.129,1.681,.179,j%2?bone:wood,j*.036);
        for(const y of [.661,1.39])box(u,y,-.101,.232,.126,.078,teal);
      }else if(m==="electrician"){
        for(let i=-2;i<=2;i++){
          const u=i*.144;box(u,1.389,.417,.046,.613,.081,chrome);
          ring(u,1.696,.417,.062,.021,chrome);
          box(u,1.089,.395,.083,.202,.084,i%2?red:amber);
        }
        pack(0,.457,0,.743,.472,.583,red);
      }else{
        for(const y of [.68,1.548]){
          box(0,y,.412,.723,.611,.105,teal);
          for(let i=-2;i<3;i++)box(i*.122,y,.347,.067,.306,.072,i%2?ink:amber);
        }
        ring(0,.737,-.218,.341,.061,brick);
      }
      break;
    case "lifeSupport":case "observation":case "injector":case "spirometer":
      box(0,.093,0,a*.844,.186,c*.818,steel);
      tube(0,.886,0,.059,1.694,steel);
      monitor(0,1.22,.06,m==="observation"?"records":"trace");
      box(0,.972,0,a*.77,.069,c*.794,steel);
      if(m==="lifeSupport"||m==="observation")oxygen(.634,.031);
      if(m==="injector")for(const s of both)tube(s*.215,1.14,-.246,.066,.564,bone,"z");
      else cord([[.094,1.423,.021],[.424,1.07,-.071],[.483,.676,-.152],[.231,.53,.104]]);
      break;
    default:throw Error("No outpatient fixture for "+m);
  }
}
