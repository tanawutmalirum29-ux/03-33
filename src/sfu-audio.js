// A send-only audio transceiver bootstraps each SFU session, even on
// listen-only clients. Capture always belongs to VoiceChat's mic button.
export class SfuAudio {
  constructor(voice,send){
    this.voice=voice;this.send=send;this.nodes=new Map();
    const pc=this.pc=new RTCPeerConnection({bundlePolicy:"max-bundle",iceServers:[{urls:"stun:stun.cloudflare.com:3478"}]});
    this.mic=pc.addTransceiver("audio",{direction:"sendonly"});
    pc.onconnectionstatechange=()=>{
      if(this.closed)return;
      if(pc.connectionState==="connected"&&!this.ready){this.ready=true;send({action:"ready"});}
      if(["failed","closed","disconnected"].includes(pc.connectionState))this.fail();
    };
    pc.ontrack=({transceiver,track})=>{
      if(this.closed||track.kind!=="audio")return;
      try{
        const {ctx,win}=voice,stream=new win.MediaStream([track]);
        const input=ctx.createMediaStreamSource(stream),gain=ctx.createGain();
        gain.gain.value=0;input.connect(gain);gain.connect(ctx.destination);
        this.nodes.set(transceiver.mid,{input,gain,stream});
        track.onended=()=>this.remove(transceiver.mid);
      }catch{this.fail();}
    };
  }
  remove(mid){
    const node=this.nodes.get(mid);
    if(node){node.input.disconnect();node.gain.disconnect();this.nodes.delete(mid);}
  }
  async handle(msg){
    if(this.closed)return;
    const pc=this.pc;
    try{
      if(msg.action==="init"){
        await pc.setLocalDescription(await pc.createOffer());
        this.send({action:"offer",mid:this.mic.mid,sdp:pc.localDescription.sdp});
      }else if(msg.action==="published"){
        await pc.setRemoteDescription({type:"answer",sdp:msg.sdp});
      }else if(msg.action==="subscribe"){
        await pc.setRemoteDescription({type:"offer",sdp:msg.sdp});
        await pc.setLocalDescription(await pc.createAnswer());
        this.send({action:"answer",sdp:pc.localDescription.sdp});
      }else if(msg.action==="mix"){
        this.mix(msg);
        clearTimeout(this.timer);
        this.timer=setTimeout(()=>this.fail(),1200);
      }
    }catch{this.fail();}
  }
  mix({publish,gains}){
    const {capture,hidden,ctx}=this.voice;
    const track=publish&&!hidden?capture?.getAudioTracks()[0]??null:null;
    if(this.track!==track){
      this.track=track;
      this.mic.sender.replaceTrack(track).catch(()=>this.fail());
    }
    for(const [mid,{gain}] of this.nodes){
      const level=!hidden&&Number.isFinite(gains[mid])?Math.min(.85,Math.max(0,gains[mid])):0;
      const param=gain.gain;
      param.cancelScheduledValues(ctx.currentTime);
      if(level)param.setTargetAtTime(level,ctx.currentTime,.035);
      else param.setValueAtTime(0,ctx.currentTime);
    }
  }
  fail(){
    if(this.closed)return;
    this.close();this.send({action:"failed"});
  }
  close(){
    this.closed=true;clearTimeout(this.timer);
    this.pc.close();
    for(const mid of this.nodes.keys())this.remove(mid);
  }
}
