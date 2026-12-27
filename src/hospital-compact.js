import {hospitalCompact as scope} from "./map-scope.js";

// Build a second static plan once. Full and Compact games can coexist in
// one process. The original room, door, port and device IDs are stable.
export function compactOutpatients(full,inside){
  const [floor]=scope.floors;
  const rooms=full.rooms.filter(r=>scope.rooms.includes(r.id+1));
  const codes=new Set(rooms.map(r=>r.code));
  const walls=full.walls.filter(w=>w.edge||inside(w));
  for(const [i,[x,z]] of scope.outline.entries()){
    const [u,v]=scope.outline[(i+1)%scope.outline.length];
    if(x===-70&&u===x||z===60&&v===z)continue;
    walls.push({x:(x+u)/2,z:(z+v)/2,w:Math.abs(u-x)+.22,d:Math.abs(v-z)+.22,shutter:true});
  }
  // The shafts are boarded over and the west ambulance ramp has a level
  // apron. There is no automatic stair tread or lift trigger on this map.
  for(const x of [-15,15])walls.push({x,z:25.3,w:7.6,d:2.8,shutter:true});
  // Privacy screens break up the long sight lines across reception.
  // Leave both ends open so a chase can turn either way past each screen.
  for(const [x,z,w,d] of [[-3.3,3.3,.16,4.4],[3.3,3.3,.16,4.4],[0,1,3.4,.16],
    [-6,-2.4,4.8,.16],[6,-2.4,4.8,.16],[-7.5,26,.16,4.6],[7.5,26,.16,4.6]])
    walls.push({x,z,w,d,cover:true});
  const props=full.props.filter(p=>inside(p)&&!["ramp","lift","stairwell"].includes(p.kind));
  const doors=full.doors.filter(d=>d.id==="front"||codes.has(d.roomCode));
  const ports=full.ports.filter(p=>p.kind==="vent"&&inside(p)&&inside(p.end));
  const passages=full.passages.filter(p=>codes.has(p.from)&&codes.has(p.to));
  const spots=full.spots.filter(p=>inside(p)&&(!p.roomCode||codes.has(p.roomCode))&&
    (!p.door||doors.some(d=>d.id===p.door)));
  const devices=full.devices.filter(p=>spots.some(s=>s.id===p.id));
  const monitor=rooms.find(r=>r.name==="รอตรวจ 3");
  spots.push({...monitor.station,id:11900,kind:"camera",roomCode:monitor.code});
  return {rooms,walls,props,doors,ports,passages,spots,devices,bays:[],pools:[]};
}

// Prerequisites refer to stable chapter:index pairs. Preserve the shared
// two-fuse panel protocol, but use only real counters in the OPD footprint.
export function compactCase(rooms){
  const at=([name,title,line,questType,workSeconds,requires=[],kind="task"])=>{
    const r=rooms.find(q=>q.name===name);
    if(!r)throw Error("Missing Compact station "+name);
    return {...r.station,id:r.id,name,title,line,kind,questType,workSeconds:Math.round(workSeconds*.62),requires};
  };
  return [
    [
      ["รอตรวจ 1","เปิดใบคัดกรอง","รถกู้ภัยส่งมา 8 คน แต่ใบรับตัวมีแค่ 5 ชื่อ มีสำเนาอีกชุดอยู่ที่ห้องตรวจ","documents",22],
      ["ฉุกเฉิน","ตรวจสมุดรถกู้ชีพ","สายฝนจดไว้ว่าไฟดับก่อนรถคันที่สามออก ให้ใช้ฟิวส์จากห้องยาและคลังอุปกรณ์","documents",20],
    ],[
      ["ห้องยา","เก็บฟิวส์ตู้ยา","ป้ายระบุว่าฟิวส์นี้จ่ายไฟให้เครื่องอ่านเวชระเบียน","pickup",12,["0:1"],"fuse"],
      ["เก็บของ 1","เก็บฟิวส์วิทยุ","ข้างกล่องมีผังวงจรวิทยุฉุกเฉินชั้น 1","pickup",12,["0:1"],"fuse"],
    ],[
      ["เก็บของ 2","ต่อแผงไฟสำรอง","ไฟสำรองกลับมาแล้ว วิทยุห้องพักเวรรับเสียงคนเรียกชื่อสายฝน","fuse",27,["1:0","1:1"],"panel"],
    ],[
      ["ตรวจ 1","อ่านสำเนาใบตรวจ","ป้ายข้อมือสามเส้นบนสำเนามีรหัสตรงกับรถคันที่สาม","documents",18,["0:0"]],
      ["เวชระเบียน","กู้ทะเบียนที่ถูกลบ","ดาว จันทร์ และแสง คือผู้ป่วยสามคนที่หายไป","computer",24,["0:0","2:0"]],
      ["เอกซเรย์","เทียบเวลาบนฟิล์ม","ฟิล์มทั้งสามใบลงเวลา 03:33 หลังปิดเวรไปแล้ว","documents",18,["0:0"]],
    ],[
      ["ลงทะเบียน","เปิดตู้เก็บใบส่งเวร","ไม่มีลายเซ็นรับช่วงต่อ สายฝนยังอยู่กับผู้ป่วยทั้งสาม เธอคือคนที่สี่","safe",25,["3:0","3:1"]],
      ["ห้องพักเวร","ส่งรายชื่อทั้งสี่ทางวิทยุ","ศูนย์กู้ภัยทวนทั้งสี่ชื่อ สายฝนตอบเบา ๆ ว่า “ขอบคุณค่ะ ปิดเวรได้แล้ว”","radio",24,["2:0","3:2","4:0"]],
    ],
  ].map(group=>group.map(at));
}

export function compactExits(rooms,plans){
  const prep=[
    [["โถงประชาสัมพันธ์","ค้นบัตรผ่านในตู้รับฝาก","safe",22],["รอตรวจ 2","อ่านรหัสรั้วในสมุดยาม","documents",24]],
    [["ทำแผล 1","หยิบมือจับปลดสลักสำรอง","pickup",20],["ตรวจ 4","ตรวจผังทางออกฉุกเฉิน","documents",22]],
  ];
  return scope.routes.map(route=>{
    const steps=prep[route].map(([name,title,questType,workSeconds],phase)=>{
      const room=rooms.find(r=>r.name===name);
      return {...room.station,id:room.id,name,title,kind:"unlock",route,phase,questType,workSeconds:Math.round(workSeconds*.65)};
    });
    return {...plans[route],prep:steps,key:steps[0]};
  });
}
