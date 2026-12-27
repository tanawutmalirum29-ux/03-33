export const PSYCHOLOGIST=Object.freeze({fearLossMultiplier:.75,restore:.5,radius:12,duration:4.5,cooldown:45});
export const therapySilent=(actor,kind)=>!!actor&&actor.therapyRemaining>1e-9&&!actor.eliminated&&!actor.escaped&&kind!=="voice";
export const fearLossMultiplier=actor=>actor?.job==="psychologist"?PSYCHOLOGIST.fearLossMultiplier:1;
