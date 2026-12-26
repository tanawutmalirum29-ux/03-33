import { guardHead } from "./guard-head.js";
import { medicHead } from "./medic-head.js";
import { elderHead } from "./elder-head.js";
import { runnerHead } from "./runner-head.js";

export function survivorHead(head,mats,p){
  if(p.job==="guard")return guardHead(head,mats,p);
  if(p.job==="medic")return medicHead(head,mats,p);
  if(p.job==="blind")return elderHead(head,mats,p);
  return runnerHead(head,mats,p);
}
