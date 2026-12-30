import {minorNames,recommendedMinorPerks} from "./minor-perks.js";
import {botLevels} from "./bot-level.js";
import {jobs,ghosts} from "./abilities.js";
import {arenaOptions,arenaLimits,arenaMaps,countKey,arenaPerks,shuffleArena,arenaLoadoutContext} from "./arena-config.js";
import {ARENA,scopeSummary} from "./map-scope.js";
import {chooseFrom,chooseCharacterPopup,choosePerkPopup,chooseMinorPerksPopup} from "./panels.js";
import {HUMAN_PERKS} from "./survivor-perks.js";
import {PERKS} from "./ghost-perks.js";
import {ROLE_PORTRAITS} from "./role-portrait-assets.js";

const storageKey="0333-arena-setup-v1";
const sizes={auto:"อัตโนมัติ",compact:"เล็ก",standard:"กลาง",large:"ใหญ่",full:"เต็มแมพ"};
const teams={survivors:"ผู้รอดชีวิต",hunters:"ผู้ล่า"};

export function setupArena($,roleItems){
  let config;
  const maps=[...$("arenaSetup").querySelectorAll("[data-arena-map]")];
  const seats=[];
  function change(patch){
    config=arenaOptions({...config,...patch});
    try{localStorage.setItem(storageKey,JSON.stringify(config));}catch{}
    render();
  }
  function updateSeat(team,i,patch){
    const roster=config[team].slice();
    roster[i]={...roster[i],...patch};
    const count=countKey(team);
    change({[team]:roster,[count]:Math.max(config[count],i+1)});
  }
  function render(){
    const special=config.map===ARENA;
    $("arenaScope").disabled=special;
    $("arenaScope").textContent=special?"ผังพิเศษ":sizes[config.mapScope];
    for(const card of maps){
      const id=card.dataset.arenaMap;
      card.setAttribute("aria-pressed",String(config.map===id));
      if(id===ARENA)continue;
      const summary=scopeSummary(id,config.mapScope,config.survivorCount);
      card.querySelector("time").textContent=summary.time;
      card.querySelector("small").textContent=summary.floors+" ชั้น · "+summary.required+" งาน";
    }
    for(const team of Object.keys(teams)){
      const count=config[countKey(team)],btn=$(team+"Count");
      const level=$(team+"Level");
      level.textContent=botLevels[config[team+"Level"]].name;
      level.setAttribute("aria-label","ระดับ"+teams[team]+" "+level.textContent);
      btn.textContent=count+" / "+arenaLimits[team];
      btn.setAttribute("aria-label","จำนวน"+teams[team]+" "+count+" ตัว");
    }
    for(const draw of seats)draw();
    const total=config.survivorCount+config.hunterCount;
    $("arenaTotal").textContent="บอท "+total+" / 10";
    $("arenaFull").disabled=total===10;
  }
  for(const card of maps){
    const map=card.dataset.arenaMap;
    card.querySelector("b").textContent=arenaMaps[map];
    card.onclick=()=>change({map});
  }
  $("arenaScope").onclick=()=>chooseFrom($("arenaScope"),"ขนาดแมพ",
    Object.entries(sizes).map(([key,name])=>({key,name:name+" · "+scopeSummary(config.map,key,config.survivorCount).floors+" ชั้น"})),
    config.mapScope,mapScope=>change({mapScope}));
  $("arenaFull").onclick=()=>change({survivorCount:arenaLimits.survivors,hunterCount:arenaLimits.hunters});
  $("arenaShuffle").onclick=()=>change(shuffleArena(config));

  for(const [team,label] of Object.entries(teams)){
    const foe=team==="hunters",roles=foe?ghosts:jobs,perks=foe?PERKS:HUMAN_PERKS;
    const count=$(team+"Count"),key=countKey(team);
    const levelKey=team+"Level",level=$(levelKey);
    level.onclick=()=>chooseFrom(level,"ระดับ"+label,Object.entries(botLevels).map(([key,p])=>({key,name:p.name})),
      config[levelKey],value=>change({[levelKey]:value}));
    count.onclick=()=>chooseFrom(count,"จำนวน"+label,Array.from({length:arenaLimits[team]},(_,i)=>({key:String(i+1),name:(i+1)+" ตัว"})),
      String(config[key]),value=>change({[key]:Number(value)}));
    for(let i=0;i<arenaLimits[team];i++){
      const node=$("arenaSeat").content.firstElementChild.cloneNode(true);
      const pick=node.querySelector(".botRole"),perkButton=node.querySelector(".botPerk"),minor=node.querySelector(".botMinor");
      minor.onclick=()=>chooseMinorPerksPopup(minor,team,config[team][i].minorPerks,ids=>updateSeat(team,i,{minorPerks:ids}));
      const seatLabel=label+" "+(i+1);
      node.dataset.seat=team+"-"+i;
      pick.querySelector("em").textContent=i+1;
      pick.onclick=()=>{
        const options=roleItems(roles);
        const osmanTaken=foe&&(i===1||config.hunterCount===2)&&config.hunters[1-i].role==="osman";
        if(osmanTaken)options.find(o=>o.key==="osman").disabled=true;
        chooseCharacterPopup(pick,seatLabel+(osmanTaken?" · มีออสมันแล้ว":""),options,config[team][i].role,
          role=>updateSeat(team,i,{role}));
      };
      perkButton.onclick=()=>{
        const seat=config[team][i],allowed=arenaPerks(team,seat.role);
        const options=Object.entries(perks).map(([key,item])=>({key,...item,disabled:!allowed.includes(key)}));
        choosePerkPopup(perkButton,options,seat.perk,perk=>updateSeat(team,i,{perk}),"เปิร์ก · "+seatLabel);
      };
      seats.push(()=>{
        const empty=i>=config[key],{role,perk}=config[team][i],info=roles[role];
        node.classList.toggle("empty",empty);
        perkButton.hidden=empty;minor.hidden=empty;const ids=config[team][i].minorPerks??[];minor.textContent="เสริม "+ids.length+"/2";minor.title=minorNames(team,ids).join(" · ")||"เลือกเปิร์กเสริม";
        pick.title=empty?"เพิ่ม"+label+"เป็น "+(i+1)+" ตัว":"เปลี่ยน"+seatLabel+" · "+info.name+" · "+info.skill;
        pick.setAttribute("aria-label",pick.title);
        if(empty)return;
        const portrait=pick.querySelector("img");
        if(portrait.getAttribute("src")!==ROLE_PORTRAITS[role])portrait.src=ROLE_PORTRAITS[role];
        pick.querySelector("b").textContent=info.name;
        pick.querySelector("small").textContent=info.skill;
        perkButton.querySelector("use").setAttribute("href","#i-perk-"+perk);
        perkButton.querySelector("span").textContent=perks[perk].name;
        perkButton.title="เปลี่ยนเปิร์ก"+seatLabel+" · "+perks[perk].name;
        perkButton.setAttribute("aria-label",perkButton.title);
      });
      $(team+"Grid").append(node);
    }
  }
  return {
    open(initial){
      if(!config){
        let saved;
        try{saved=JSON.parse(localStorage.getItem(storageKey));}catch{}
        config=arenaOptions(saved??initial);
        for(const team of Object.keys(teams))for(const seat of config[team])seat.minorPerks??=recommendedMinorPerks(team,seat.role,arenaLoadoutContext(config,team));
      }
      render();
    },
    get config(){return config;}
  };
}
