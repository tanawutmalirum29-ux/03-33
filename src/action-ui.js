// Shared by both roles. Keep the actual button and its pointer capture
// intact when the icon or short Thai caption changes.
export function setText(node,value){
  if(node.textContent!==value)node.textContent=value;
}
export function setActionIcon(root,id){
  const icon=root.querySelector("use"),href="#i-"+id;
  if(icon.getAttribute("href")!==href)icon.setAttribute("href",href);
}
const skillNames={
  malphas:"วางตรา",warden:"พุ่ง",blackout:"ล่องหน",shadow:"ร่างเงา",osman:"ถ่ายภาพ",
  runner:"ย่องไว",medic:"รักษา",guard:"พุ่งชน",blind:"เคาะ",
  novice:"กางวง",journalist:"กดค้าง",psychologist:"บำบัด",engineer:"เชื่อม",roman:"กำแพง",kairos:"บันทึกเวลา",raven:"หลบ"
};
export function syncSkillCaption(button,info){
  const caption=info.caption??(info.returnWorld?"กลับโลก":info.worldOpen?"โลกภาพ":info.remaining===0&&!info.seconds?"หมด":
    info.id==="kairos"&&info.state==="active"?"ย้อนเวลา":info.id==="journalist"&&info.state==="active"?"เล็ง":info.id==="engineer"&&info.state==="active"?"ตัดสาย":info.id==="roman"&&info.state==="active"?"ยกเลิก":skillNames[info.id]||"สกิล");
  setText(button.querySelector(".actionCaption"),caption);
}
