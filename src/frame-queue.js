// Bound work to one snapshot per live RTC channel. Skip a tick if the
// encoder is still busy rather than building a backlog of stale views.
export class FrameQueue {
  constructor(worker){
    this.worker=worker;
    this.jobs=new Map();
    this.serial=0;
    worker.onmessage=({data})=>this.finish(data.id,data.out);
    worker.onerror=worker.onmessageerror=()=>this.close(true);
  }
  enqueue(peer,raw,now,done){
    if(!this.worker||peer.encoding)return false;
    const id=++this.serial;
    const timer=setTimeout(()=>this.close(true),1500);
    peer.encoding=id;
    this.jobs.set(id,{peer,timer,done});
    try{this.worker.postMessage({id,sender:peer.frameSender,raw,now});}
    catch{this.close(true);}
    return true;
  }
  finish(id,out){
    const job=this.jobs.get(id);
    if(!job)return;
    const {peer,timer,done}=job;
    this.jobs.delete(id);
    clearTimeout(timer);
    peer.encoding=null;
    done(out);
  }
  cancel(peer){
    const job=this.jobs.get(peer.encoding);
    if(!job)return;
    clearTimeout(job.timer);
    this.jobs.delete(peer.encoding);
    peer.encoding=null;
  }
  close(fallback=false){
    this.worker?.terminate();
    this.worker=null;
    for(const [id,{peer}] of this.jobs){
      if(fallback)this.finish(id,null);
      else this.cancel(peer);
    }
  }
}

export function createFrameQueue(){
  if(typeof FRAME_WORKER_URL==="undefined"||typeof Worker==="undefined")return null;
  try{return new FrameQueue(new Worker(FRAME_WORKER_URL));}catch{return null;}
}
