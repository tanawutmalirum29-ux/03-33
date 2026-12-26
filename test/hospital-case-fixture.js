// Only for isolated unit fixtures; not an end-to-end playthrough.
import {caseChapter,chapters} from "../src/hospital.js";
export function completeCaseFixture(h){
 h.log=chapters.flatMap((_,c)=>caseChapter(h,c).map((q,i)=>[c,i]));
 h.chapter=chapters.length;h.done=[];
}
