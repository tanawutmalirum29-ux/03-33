// Only for isolated unit fixtures; not an end-to-end playthrough.
import {caseChapter,chapters,hospitalDependencyTasks} from "../src/hospital.js";
// Construct a valid dependency-respecting log for isolated downstream
// fixture tests only. Real playthrough tests must use host step/pulses.
export function completePrereqFixture(h,ids){
 const nodes=hospitalDependencyTasks(h),done=new Set(h.log.map(([c,i])=>"hospital:chapter:"+c+":"+i));
 function add(id){
   if(done.has(id))return;
   const node=nodes.find(q=>q.id===id);if(!node)throw new Error("unknown fixture ID "+id);
   for(const req of node.requires)add(req);
   h.log.push([node.chapter,node.index]);done.add(id);
 }
 for(const id of ids)add(id);
 h.chapter=chapters.findIndex((_,c)=>caseChapter(h,c).some((_,i)=>!done.has("hospital:chapter:"+c+":"+i)));
 if(h.chapter<0)h.chapter=chapters.length;
 h.done=caseChapter(h,h.chapter).map((_,i)=>i).filter(i=>done.has("hospital:chapter:"+h.chapter+":"+i));
}
export function completeCaseFixture(h){
 if(h.questMode){h.log=[];completePrereqFixture(h,hospitalDependencyTasks(h).map(q=>q.id));return;}
 h.log=chapters.flatMap((_,c)=>{
  const indices=caseChapter(h,c).map((q,i)=>i);
  // The quest-mode journal validates the real shuffled bedside order.
  // Fixture callers only exercise downstream projections, not completion.
  return (h.questMode&&c===5?[...h.order,...indices.filter(i=>i>=3)]:indices).map(i=>[c,i]);
 });
 h.chapter=chapters.length;h.done=[];
}
