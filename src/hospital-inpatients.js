// F2 only. Coordinates in a bay are measured from its centre, positive v
// towards the service wall. Keep the front, worktop face and warp on axis.
export const routes=[
  {id:"bed",color:"#168fa3",points:[[13,22.6],[14,21],[14,9.8],[12.45,9.45],[12.45,-9.75],[5,-9.75],[5,-13]]},
  {id:"theatre",color:"#168fa3",points:[[-40.22,-6.84],[-40.22,-9.65],[-39,-9.65],[-39,-13]]},
  {id:"recovery",color:"#168fa3",points:[[-9,-13],[-9,-9.77],[24.78,-9.77],[24.78,-6.65]]},
  {id:"clean",color:"#75942b",points:[[17,22.6],[14,20.6],[14,9.45],[12.3,9.45],[12.3,1.1],[16.5,1.1],[16.5,4]]},
  {id:"sterile",color:"#75942b",points:[[22.9,4],[22.9,-1.1],[12.6,-1.1],[12.6,-9.59],[-19,-9.59],[-19,-13]]},
  {id:"return",color:"#ab6554",points:[[-17.12,-16.6],[-17.12,-21.5],[13.76,-21.5],[13.76,-9.2],[12.6,-9.2],[12.6,-.3],[46.65,-.3],[46.65,9.35],[31.18,9.35],[31.18,6.6]]}
];

// The two compact on-call rooms clear the east stretcher lane. Opposite
// handed bays have the shelter on the east, so discharge on the west.
const mirrored=new Set(["VIP 3","แยกโรค 2","จิตเวช 2","ห้องน้ำ 1"]);
export const serviceOffset=r=>(mirrored.has(r.name)?-1:1)*(r.w<6?1.55:1.88);
export const newService=new Set(["เตรียมผ่าตัด 2","พักฟื้น 1","แยกโรค 2","แยกโรค 4","จิตเวช 3","ห้องน้ำ 1"]);

export function inpatientEquipment(r,prop,spot){
  const {name,x,z,dir,w,d,style}=r,side=mirrored.has(name)?1:-1;
  const no=Number(name.split(" ")[1])||1;
  const put=(kind,model,u,v,W,D,variant=0)=>{
    const p=prop(kind,x+u,z+dir*v,W,D,dir);
    Object.assign(p,{roomName:name,style,model,variant});
    return p;
  };
  // Shelter is authored with its physical prop before resolving the
  // host-camera trajectory. Do not infer a hide from a decorative bed.
  const hide=p=>{
    const label={bed:"ใต้เตียง",shelf:"ในตู้",bench:"ใต้เตียงพักเวร"}[p.kind];
    r.hides.push(spot("hide",p.x,p.z-dir*(p.d/2+.555),{name:label}));
  };
  const bed=(m,u,v=0,variant=0)=>put("bed",m,u,v,1.25,2.35,variant);
  const cart=(m,u,v,W,D,variant)=>put("cart",m,u,v,W,D,variant);
  const unit=(m,u,v,W,D)=>put("unit",m,u,v,W,D);
  const locker=()=>hide(put("shelf","locker",side*(w/2-1.04),0,1.25,2.35));
  // Face is 0.74 m from the authored station. Even the offset release
  // lever is within the hand rig's reach at the station itself.
  const desk=put("station","chart",0,d/2-.86,w<6?1.22:1.68,.96);
  const category=(zone,model)=>{r.zone=zone;desk.model=model;};
  if(style==="surgery"){
    category("theatre","scrub");desk.variant=no;
    const u=[0,-1.58,-1.92,-1.48,-1.74][no];
    hide(bed("theatre",u,0,no));
    cart("anaesthetic",u,2.05,1.15,1.04,no);
    unit("instruments",-3.87,.62,.9,2.36);
    cart("tray",.99,[0,.2,-.44,.51,-.15][no],.74,1.14,no);
    cart(["","crash","scopeTower","ecg","infusion"][no],3.57,.33,1.21,1.61);
    unit("meds",-3.72,3.07,1.08,1.38);
    return;
  }
  if(/ไอซียู|ICU/.test(name)){
    category("critical",no===1?"oxygenPanel":"pressure");
    for(const s of [-1,1]){
      const u=s*(w/2-1.59);
      const patient=bed("critical",u,0,no);
      if(s<0)hide(patient);
      cart("ventilator",u-s*1.57,.48,.89,1.27);
      cart("infusion",u,2.1,.88,1.04);
      unit("oxygenRail",u,3.88,2.02,.56);
      unit("screen",s*(w/2-4.37),-.53,.083,2.88);
    }
    cart(no===1?"crash":"ecg",-1.86,2.74,1.24,1.3);
    return;
  }
  if(name.startsWith("ผู้ป่วยรวม")){
    category("ward","rounds");
    for(const s of [-1,1])for(const j of [0,1]){
      const u=s*(j?2.28:4.82);
      const patient=bed("general",u,0,(no+j+(s>0?1:0))%3);
      if(!j&&s<0)hide(patient);
      cart("drawers",u-(j?-1:1)*s*.87,.77,.43,.72);
      if(!j)unit("screen",s*3.55,-.29,.08,2.75);
    }
    cart(no%2?"linenCart":"tray",-2.76,3.09,1.02,1.21);
    return;
  }
  if(name.startsWith("วอร์ด")){
    category("ward","rounds");
    const u=1.04-w/2;
    const patient=bed("patient",u,0,no%4);patient.bell=no<=203;hide(patient);
    cart("drawers",u,1.79,.84,.76);
    unit("wardrobe",w/2-.56,-.39,.78,1.52);
    cart(["visitor","wheelchair","visitor","infusion"][no%4],w/2-1.04,-2.13,1.32,1.4);
    return;
  }
  if(name.startsWith("VIP")){
    category("private","tea");
    hide(bed("suite",side*2.16,0,no%2));
    cart("drawers",side*2.37,1.86,.77,.79);
    // Family connecting pair has a clear transverse axis at v=0.
    if(no<3){
      cart("settee",-side*2.41,.03,1.03,2.01);
      unit("wardrobe",-side*2.55,1.96,.81,1.20);
    }else{
      cart("settee",-side*1.97,1.96,1.82,1.04);
      unit("wardrobe",-side*2.5,-1.9,.8,1.13);
    }
    return;
  }
  if(/เตรียมผ่าตัด|พักฟื้น/.test(name)){
    const prep=name.startsWith("เตรียม");
    category(prep?"theatre":"recovery",prep?"scrub":no===1?"recorder":"relay");
    hide(bed(prep?"prep":"recovery",-1.98));
    if(prep)unit("instruments",2.66,-.18,.78,1.76);
    else cart("ventilator",2.48,-.16,1.01,1.59);
    cart(prep?"tray":"gasPost",-2.27,1.94,1.01,1.03);
    if(!prep)unit("screen",-1.1,-.06,.08,1.85);
    return;
  }
  if(/ห้องแยก|แยกโรค/.test(name)){
    category("isolation",no===2?"file":no===3?"archive":"isolate");
    hide(bed("isolation",side*(w/2-1.26)));
    cart("hazard",side*1.47,1.94,.91,.91);
    unit("gown",-side*(w/2-.77),-.61,1.05,1.71);
    unit("screen",-side*1.32,-1.76,.08,1.21);
    if(w>=8)cart("ventilator",2.59,2.96,1.10,1.26);
    return;
  }
  if(name.startsWith("จิตเวช")){
    category("mental","writing");
    hide(bed("quiet",side*2.08,0,no%2));
    cart(no%2?"reading":"settee",-side*2.43,-.27,1.03,1.92);
    unit("privacy",side*1.15,-.22,.10,1.55);
    return;
  }
  if(style==="nurse"){
    category("staff","intercom");locker();
    cart("triageBed",2.98,-.38,1.21,2.21);
    cart("tapeStore",-2.86,1.93,1.54,1.01);
    return;
  }
  if(style==="security"){
    category("control","console");locker();
    unit("network",2.28,1.13,.96,3.42);
    cart("tapeStore",-1.89,2.82,1.43,1.29);
    return;
  }
  if(style==="wait"){
    const nurse=name.startsWith("พักพยาบาล");
    category("staff",nurse&&no===1?"archive":"file");
    hide(put("bench","daybed",1.04-w/2,0,1.21,2.18));
    unit("wardrobe",w/2-.58,-.61,.79,1.61);
    cart(nurse?"kettle":"reading",1.04-w/2,1.93,1.03,1.08);
    return;
  }
  locker();
  if(name==="ฆ่าเชื้อ"){
    category("clean","scrub");unit("autoclave",2.34,.29,1.25,1.95);
    cart("tray",-2,1.95,1.24,1.13);
  }else if(name==="เวชภัณฑ์"){
    category("clean","stock");unit("meds",2.57,.13,.91,2.18);
    unit("instruments",-2.04,1.96,1.64,.99);
    cart("supplyCart",2.05,1.99,1.3,1.02);
  }else if(name==="คลังผ้า"){
    category("clean","linenDesk");unit("textiles",2.51,-.38,.91,2.07);
    cart("linenCart",-2.05,1.98,1.27,1.09);
  }else{
    category("wash","basin");
    // Leave the real locker's opening facing the turning circle. The WC
    // occupies a separate stall at the front of the service aisle.
    cart("porcelain",-side*2.34,-2.06,.96,.96);
    unit("partition",-side*1.64,-1.39,.09,1.95);
    unit("stallDoor",-side*2.81,.04,.10,.72);
  }
}
