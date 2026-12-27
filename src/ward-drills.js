import {questAttempt,questView,tickQuestWork} from "./quest-work.js";
import {wardIcon} from "./ward-instruments.js";

const drills=[
  ["valve","ต่อท่อน้ำ"],["fuse","เปลี่ยนฟิวส์"],["wires","ต่อสายไฟ"],["bell","กริ่งเรียกพยาบาล"],
  ["cctv","ตรวจภาพกล้อง"],["documents","จัดเวชระเบียน"],["safe","ไขตู้รหัส"],["generator","เดินเครื่องปั่นไฟ"],
  ["radio","จูนวิทยุ"],["computer","เข้าระบบ"],["move","เคลื่อนย้ายเตียง"],["mechanism","ปลดกลไก"],
  ["flare","ยิงพลุสัญญาณ"],["pickup","เก็บหลักฐาน"]
];
const $=id=>document.getElementById(id);

// Use the normal quest protocol in a private practice round. No scene,
// countdown, connection, live camera or hunter participates in an exercise.
export function setupWardDrills(ui,sound){
  const panel=$("questPanel"),box=$("box"),status=$("wardStatus"),grid=$("wardGrid");
  let game,actor,spec,opener;
  const passed=new Set();
  function start(button,type,title){
    opener=button;
    const station={x:0,z:0,floor:11};
    actor={...station,job:"runner",lives:2};
    game={drill:true,hospital:{},questEnabled:true,players:{0:actor}};
    spec={...station,id:"practice:"+type,type,title,checkSight:false,seconds:1.5};
    questAttempt(game,actor,spec);
    box.hidden=true;
    $("questDanger").hidden=true;
    $("panels").append(panel);
    ui.update(questView(game,actor));
  }
  function finish(solved){
    if(solved){
      passed.add(opener.value);
      opener.classList.add("passed");
      opener.setAttribute("aria-label",opener.textContent+" ผ่านแล้ว");
      sound("pickup");
    }
    ui.close();
    $("hud").append(panel);
    game=actor=spec=null;
    box.hidden=false;
    status.textContent=(solved?"ผ่านแล้ว · "+opener.textContent+"  ·  ":"")+"ฝึกสำเร็จ "+passed.size+" / "+drills.length;
    opener.focus({preventScroll:true});
  }
  for(const [type,title] of drills){
    const button=document.createElement("button");
    button.type="button";button.value=type;
    button.append(wardIcon(type),title);
    button.onclick=()=>start(button,type,title);
    grid.append(button);
  }
  return {
    get active(){return !!game;},
    tick(dt){tickQuestWork(game,dt);ui.update(questView(game,actor));},
    input(command){
      const solved=questAttempt(game,actor,spec,command);
      const view=questView(game,actor);
      if(!view)finish(solved);
      else ui.update(view);
    }
  };
}
