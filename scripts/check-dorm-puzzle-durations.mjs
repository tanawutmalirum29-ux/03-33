// Deterministic public-view bot timing check. This isolates board interactions
// from the host cooldown, walking, combat, disconnects and player reading time.
// It is NOT a physical-device, full-round or human-per-task benchmark.
import { boardFor, press, advanceBoard, puzzleView } from "../src/dorm-puzzles.js";
import { solveDormView } from "../src/dorm-ai.js";
import { tasks } from "../src/dorm-quests.js";

const ids=["tools","breaker","roll","footage","photo","bell1","bell2","bell3","safe","unlock","tape","report","front","fire","rearKey","roofRelay"];
const sampleCount=30, dt=.08;
const game={dorm:{spares:6,power:0,done:[]},order:[308,310,311]};
const results=[];
const originalRandom=Math.random;
try{
  for(const [j,id] of ids.entries()){
    const samples=[];
    for(let i=0;i<sampleCount;i++){
      let seed=(0x71b3a902+j*1009+i)>>>0;
      Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      const board=boardFor(game,id),player={};
      let ticks=0;
      while(!board.finished&&ticks<1250){
        player.work=puzzleView(game,board,i+1);
        const packet=solveDormView(game,player,dt);
        if(packet)press(game,board,packet.button);
        advanceBoard(board,dt);
        ticks++;
      }
      if(!board.finished)throw new Error(id+" uncompleted sample "+i);
      samples.push(Number((ticks*dt).toFixed(2)));
    }
    results.push({id,type:tasks[id].type,samples,meanSeconds:Number((samples.reduce((a,b)=>a+b,0)/samples.length).toFixed(2)),
      minSeconds:Math.min(...samples),maxSeconds:Math.max(...samples)});
  }
}finally{Math.random=originalRandom;}
console.log(JSON.stringify({sampleCount,dtSeconds:dt,method:"seeded solveDormView using public board projection; no host cooldown, walking, combat or human timing",results},null,2));
