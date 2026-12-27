// Deck equipment is specified in metres, in the same frame as the host.
// The mast legs sit entirely on these solid plinths. Their aerials do not
// enlarge the ground footprint. Give each side of the RF-002 hut a feeder.
export function roofMasts(control,prop){
  for(const side of [-1,1]){
    const x=control.x+side*(control.w/2+(side>0?3:4));
    Object.assign(prop("mast",x,control.z,1.8,1.8),{model:"truss",feedSide:side});
  }
}

// Legacy names are quest lookup keys. Use the display label in the world,
// journal and location HUD, without changing save data or room numbering.
export const roofRooms=[
  ["สถานีวิทยุ","ส่งรายชื่อ  •  แจ้งพิกัด",0x32796e,"#145851","dispatch"],
  ["ควบคุมเสาอากาศ","ปรับความถี่  33.3",0x6370a1,"#3b486e","tuner"],
  ["ระบบถังน้ำ","วาล์วแรงดัน  •  น้ำใช้",0x4081a4,"#225276","pressureBank"],
  ["เครื่องสำรอง","สตาร์ต  •  ไฟสำรอง",0xc88f42,"#6e431e","dieselPanel"],
  ["เครื่องลิฟต์","สื่อสารฉุกเฉิน",0xc66c48,"#733824","liftPanel"],
  ["ระบายอากาศ AHU","วาล์วระบายอากาศ",0x58a590,"#215e4a","airValve"],
  ["เครื่องทำน้ำเย็น","ตรวจลม  •  ลาน ฮ.",0x5192bd,"#174b72","anemometer"],
  ["คลังกู้ภัย","พลุสัญญาณ",0xbb4e42,"#823632","flareBox"],
  ["คลังไฟนำร่อน","ทดสอบแนวไฟ",0xd1ac46,"#685328","lampTest"]
];
// Front contacts in metres relative to the worktop. Alternate flare
// locations share a counter with a working valve or intercom, never a dial.
const faces=[
  {computer:[-.28,1.135],radio:[.32,1.28]}, {radio:[0,1.31]},
  {valve:[0,1.35]}, {generator:[0,1.30]}, {wires:[.31,1.39],safe:[-.32,1.16]},
  {valve:[.31,1.35],safe:[-.32,1.16]}, {computer:[0,1.165]},
  {safe:[0,1.16]}, {wires:[0,1.28]}
];
export function roofEquipment(r,id,prop,spot){
  const [display,caption,trim,sign,model]=roofRooms[id];
  Object.assign(r,{display,caption,trim,sign});
  const put=(kind,model,u,v,w,d)=>{
    const q=prop(kind,r.x+u,r.z+r.dir*v,w,d,r.dir);
    return Object.assign(q,{model,roomName:r.name,style:r.style});
  };
  const desk=put("station",model,id===8?.1:0,r.d/2-.92,id===8?1.40:id===7?1.86:2.14,.96);
  desk.contacts={};
  for(const [type,[u,y]] of Object.entries(faces[id])){
    desk.contacts[type]={x:desk.x+u,y,z:desk.z-r.dir*(desk.d/2+.045)};
  }
  const unit=(...args)=>put("unit",...args);
  if(id===0||id>=7){
    const p=put("shelf","locker",1.04-r.w/2,0,1.25,2.35);
    r.hides.push(spot("hide",p.x,p.z-r.dir*1.73,{name:"ในตู้"}));
  }
  switch(id){
    case 0:
      unit("patch",3.95,-.12,1.56,3.53);
      unit("recorderBank",-3.36,2.76,2.04,1.41);
      break;
    case 1:
      unit("transmitter",-3.02,.22,1.35,3.92);
      unit("scope",3.26,-.88,1.08,2.97);
      break;
    case 2:
      unit("manifold",-4.03,0,1.52,5.88);
      unit("pumpPair",3.39,.31,2.41,4.87);
      break;
    case 3:
      unit("diesel",-3.25,-.04,2.8,4.94);
      unit("breakers",4,-.19,1.35,3.75);
      break;
    case 4:
      unit("winch",-3.18,.34,2.81,4.61);
      unit("liftRelays",4,.25,1.37,4.86);
      break;
    case 5:
      unit("airHandler",-5.42,.48,4.13,8.57);
      unit("filterBank",6.8,.6,1.81,6.67);
      unit("blower",3.77,-2.49,2.02,2.79);
      break;
    case 6:
      unit("chiller",5.33,-.14,4.35,8.02);
      unit("pumpPair",-5.73,-2.09,2.41,4.87);
      unit("returnBank",-6,3.29,3.31,2.99);
      break;
    case 7:
      unit("vests",2.23,.18,1.02,3.08);
      put("cart","traumaKit",-1.97,2.02,1.35,1.04);
      break;
    case 8:
      unit("spools",2.21,.78,1.06,2.92);
      put("cart","toolCart",2.09,-1.61,1.26,1.21);
      break;
  }
}

// Painted paths are tested as polylines, never treated as navigation edges.
// Gold = evacuation, green = communication, blue = service circulation.
export const roofLanes=[
  ["A",0,[[-39.65,20.18],[-39.65,16],[-42,13],[-42,-6],[-34,-9]]],
  ["B",0,[[42.35,20.18],[44,18],[44,7],[41,6.5],[27.8,6.5],[26,3],[26,0],[4,0],[-3,0],[-6.4,-1.4]]],
  ["C",0,[[-39.65,-20.18],[-39.65,-16],[-36,-12],[-34,-9]]],
  ["D",0,[[42.35,-20.18],[42.35,-18.55],[23,-18.55],[22.85,-1.63],[21.24,0]]],
  ["passenger",0,[[-17,22.6],[-13,22.6],[-11,20],[-11,9],[-13,6],[-19,6]]],
  ["freight",0,[[17,22.6],[13,22.6],[7,22.6],[6.74,0]]],
  ["radio",1,[[-13,6],[-6.2,6],[1,9],[1,12.26]]],
  ["radioEast",1,[[6.74,9],[1,9]]],
  ["liftRoom",2,[[-11,9],[-20,9],[-20,10.26]]],
  ["power",2,[[34,6.5],[34,9.26]]],
  ["antenna",2,[[22.85,-8.6],[28,-8.6],[31,-6],[37,-6],[37,-7.26]]],
  ["water",2,[[23,-18.55],[23,-23],[26,-23],[26,-24.26]]],
  ["tankWalk",2,[[-11,-24],[18,-24],[23,-23]]],
  ["westLink",2,[[-27,16],[-26.36,16],[-26.36,9],[-20,9]]],
  ["northWest",2,[[-39.65,-16],[-35.6,-17],[-34,-24],[-11,-24]]],
  ["north",2,[[3,0],[3,-20],[8,-24]]],
  ["ahu",2,[[13,0],[13,-4.26]]],
  ["chilled",2,[[17,0],[17,1.26]]],
  ["storeWest",1,[[-39.65,16],[-27,16],[-26.36,20],[-26.36,23.2],[-31,23.26]]],
  ["storeEast",1,[[42.35,20.18],[36,20.18],[35,23.26],[31,23.26]]]
];
export const roofPower=h=>!!h?.log?.some(([chapter,task])=>chapter===7&&task===0);

// The wind breaks and equipment screens also carry the deck wayfinding.
export const roofScreens=[
  [-38,3,1,12,"แนวบังลม • A"],
  [-9,12,1,9,"แนวบังลม • วิทยุ"],
  [-23,7,10,.25,"เขตใบพัด • H"],
  [-31.5,-28,8,.25,"แนวบังลม • C"],
  [0,-9,.25,14,"เขตใบพัด • AHU"],
  [27,-3,.25,9,"รางสาย • RF"],
  [36,4,11,.25,"แผงกันเสียง • GEN"],
  [4,29,10,.25,"แนวบังลม • ลิฟต์"]
].map(([x,z,w,d,purpose])=>({x,z,w,d,purpose}));
