// Local simulation diagnostics only; never loaded by the game or sent over the network.
// All times are elapsed simulation seconds, not the displayed countdown.
const mark = g=>[
  g.stage,g.fuses.filter(f=>f.taken).length,g.installed,g.rung,
  g.found.map(Number).join(""),g.sent.map(Number).join(""),g.water.map(Number).join(""),
  g.investigation?.records.length||0
].join("/");
const round = n=>Math.round(n*100)/100;
export function rescueTrace(game){
  const players=Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,{id,job:p.job,bot:p.bot,captures:0,downs:0,saved:0,expired:0,attempts:0,repeat10:0,lastSaved:null,down:null,hits:p.hits}]));
  let lastMark=mark(game),firstDown=null,nextStep=null,events=[],questEvents=[],currentTime=0;
  return {
    tick(t){
      currentTime=t;
      const nextMark=mark(game);
      for(const [id,p] of Object.entries(game.players)){
        const row=players[id];
        if(p.downed&&!row.down){
          row.captures++;row.downs++;
          const sinceRise=row.lastSaved==null?null:round(t-row.lastSaved);
          if(sinceRise!=null&&sinceRise<=10)row.repeat10++;
          row.down={at:round(t),id,job:p.job,bot:p.bot,floor:p.floor,x:round(p.x),z:round(p.z),sinceRise,quest:lastMark,attempts:0,helper:null,peak:0};
          if(firstDown==null)firstDown=t;
        }
        if(p.downed&&row.down){
          const helper=p.downed.helper??null;
          if(helper!=null&&helper!==row.down.helper){row.attempts++;row.down.attempts++;}
          row.down.helper=helper;
          row.down.peak=Math.max(row.down.peak,p.downed.progress);
        }
        if(!p.downed&&row.down){
          const saved=p.hits===row.hits;
          if(saved){row.saved++;row.lastSaved=t;}else row.expired++;
          events.push({...row.down,peak:round(row.down.peak),end:round(t),duration:round(t-row.down.at),result:saved?"saved":"expired"});
          row.down=null;
        }else if(!p.downed&&p.hits>row.hits){
          // Immediate life loss, including the last-standing capture. A
          // pending down settling in the same tick was counted above.
          row.captures+=p.hits-row.hits;
        }
        row.hits=p.hits;
      }
      if(nextMark!==lastMark){
        questEvents.push({at:round(t),from:lastMark,to:nextMark});lastMark=nextMark;
        if(firstDown!=null&&nextStep==null&&t>firstDown)nextStep=round(t-firstDown);
      }
    },
    finish(){
      for(const row of Object.values(players))if(row.down){
        events.push({...row.down,peak:round(row.down.peak),end:round(currentTime),duration:round(currentTime-row.down.at),result:"unresolved"});
      }
      const people=Object.values(players).map(({lastSaved,down,hits,...row})=>row);
      return {people,repeat10:people.reduce((n,p)=>n+p.repeat10,0),attempts:people.reduce((n,p)=>n+p.attempts,0),
        firstDown:firstDown==null?null:round(firstDown),nextStep,events,questEvents};
    }
  };
}
