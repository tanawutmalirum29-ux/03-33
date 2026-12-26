// Only for isolated unit fixtures; not an end-to-end playthrough.
import {caseChapter,chapters} from "../src/hospital.js";
export function completeCaseFixture(h){
 h.log=chapters.flatMap((_,c)=>{
  const indices=caseChapter(h,c).map((q,i)=>i);
  // The quest-mode journal validates the real shuffled bedside order.
  // Fixture callers only exercise downstream projections, not completion.
  return (h.questMode&&c===5?[...h.order,...indices.filter(i=>i>=3)]:indices).map(i=>[c,i]);
 });
 h.chapter=chapters.length;h.done=[];
}
