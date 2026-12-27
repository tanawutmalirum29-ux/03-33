import { advanceBoard, drillBoard, press, puzzleView } from "./dorm-puzzles.js";
import { bellRooms, shuffle, tasks } from "./dorm-quests.js";
import { workIcon } from "./dorm-instruments.js";

// Each exercise plays one mechanism from a real task. Its board belongs to
// this menu only; there is no round, team inventory or network connection.
const drills=[
  ["safe","หมุนหน้าปัดตู้",1],["roofRelay","ต่อท่อระบายควัน"],["tools","จับคู่ฟิวส์"],["unlock","จัดสลัก"],
  ["breaker","ต่อวงจร"],["front","จับจังหวะ"],["fire","ปรับแรงดัน"],
  ["roll","เทียบรายชื่อ"],["photo","จับคู่รูป"],["footage","เรียงภาพกล้อง"],
  ["tape","ซ่อมเทป"],["bell1","จำเสียงกริ่ง"],["safe","ไขรหัสตู้"],["report","ปรับคลื่นวิทยุ"]
];
const $=id=>document.getElementById(id);

export function setupDormDrills(work,sound){
  const box=$("box"),panel=$("dormWork"),status=$("drillStatus"),grid=$("drillGrid");
  const completed=new Set();
  let game,board,opener,session=0;
  function present(){
    work.update(game,{work:puzzleView(game,board,session)});
  }
  function start(button,id,phase){
    opener=button;
    game={drill:true,order:shuffle(bellRooms),ghost:{active:false},dorm:{spares:2,power:0,done:[]}};
    board=drillBoard(game,id,phase);
    session++;
    box.hidden=true;
    $("panels").append(panel);
    present();
  }
  function finish(solved){
    if(solved){
      completed.add(opener.value);
      opener.classList.add("passed");
      opener.setAttribute("aria-label",opener.textContent+" ผ่านแล้ว");
      sound("pickup");
    }
    work.update(null,null);
    $("hud").prepend(panel);
    box.hidden=false;
    status.textContent=(solved?"ผ่านแล้ว · "+opener.textContent+"  ·  ":"")+"ฝึกสำเร็จ "+completed.size+" / "+drills.length;
    board=game=null;
    opener.focus({preventScroll:true});
  }
  for(const [id,label,phase] of drills){
    const button=document.createElement("button");
    button.type="button";button.value=phase?"combination":id;
    button.append(workIcon(phase?"combination":tasks[id].type),label);
    button.onclick=()=>start(button,id,phase);
    grid.append(button);
  }
  return {
    get active(){return !!board;},
    tick(dt){
      if(!board||(!board.wait&&board.type!=="echo"&&board.type!=="timing"))return;
      advanceBoard(board,dt);
      present();
    },
    input({button,gesture}){
      if(button===-1)return finish(false);
      if(press(game,board,button,gesture))finish(true);
      else present();
    }
  };
}
