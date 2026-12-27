// Each duct has two open ports. The order of each group is clockwise.
const straights="─│", elbows="└┌┐┘";
const ports={"─":[-1,1],"│":[-3,3],"└":[-3,1],"┌":[1,3],"┐":[3,-1],"┘":[-1,-3]};
export function turnDuct(tile,direction){
  const group=straights.includes(tile)?straights:elbows;
  return group[(group.indexOf(tile)+group.length+direction)%group.length];
}

// Build complete runs through a 3x3 panel. Mirror vertically to vary which
// edge of the cabinet the inlet and outlet are mounted on.
const runs=[
  [0,1,2,5,4,3,6,7,8], [0,3,6,7,4,1,2,5,8],
  [0,1,4,3,6,7,8,5,2], [0,3,6,7,8,5,4,1,2]
];
const mirror=i=>(2-Math.floor(i/3))*3+i%3;
const layouts=runs.concat(runs.map(run=>run.map(mirror))).map(run=>{
  const tiles=[];
  run.forEach((i,j)=>{
    const from=j?run[j-1]-i:-1, to=j<8?run[j+1]-i:1;
    tiles[i]=Object.keys(ports).find(t=>ports[t].includes(from)&&ports[t].includes(to));
  });
  return {inlet:run[0],outlet:run[8],tiles};
});

export function newVent(random,loose=9){
  const {inlet,outlet,tiles}=layouts[random(layouts.length)];
  // Hospital repairs replace one checkpoint, so only part of the run is loose.
  // No solved copy of the route is retained in the board or sent to the client.
  const order=tiles.map((_,i)=>i);
  for(let i=0;i<9-loose;i++){
    const j=i+random(9-i);
    [order[i],order[j]]=[order[j],order[i]];
  }
  return {inlet,outlet,tiles:tiles.map((t,i)=>order.indexOf(i)<9-loose?t:
    turnDuct(t,straights.includes(t)||loose<9?-1:1+random(3)))};
}

// Stop at a loose joint, a wall, a loop or an early exit. Only count the
// last duct once it actually vents to the outside of the correct row.
export function ventFlow({inlet,outlet,tiles}){
  const flow=[];
  let i=inlet,from=-1;
  while(i>=0&&i<9&&!flow.includes(i)){
    const ends=ports[tiles[i]];
    if(!ends.includes(from))break;
    const to=ends.find(d=>d!==from);
    if(flow.length===8&&(i!==outlet||to!==1))break;
    flow.push(i);
    if((to===1&&i%3===2)||(to===-1&&i%3===0))break;
    i+=to;
    from=-to;
  }
  return flow;
}

// The bot can infer a route from the visible bends and edge markers alone.
export function nextDuct({inlet,outlet,buttons}){
  const route=layouts.find(r=>r.inlet===inlet&&r.outlet===outlet&&
    r.tiles.every((t,i)=>straights.includes(t)===straights.includes(buttons[i])));
  return route?.tiles.findIndex((t,i)=>t!==buttons[i]);
}
