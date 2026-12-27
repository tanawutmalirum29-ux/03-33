// Only these map controls are already public in *both* survivor and hunter
// views. Never serialize a whole game, player, quest, or door event here.
const controls=g=>g?.hospital?
  {closed:g.hospital.closed,lights:g.hospital.lights}:
  g?.dorm?{done:g.dorm.done,curtains:g.dorm.curtains}:null;
const flags=value=>value&&typeof value==="object"&&!Array.isArray(value)&&
  Object.entries(value).every(([k,v])=>/^[a-zA-Z0-9-]{1,48}$/.test(k)&&typeof v==="boolean");
function valid(data){
  if(!data||Object.keys(data).length!==2)return false;
  if(data.closed)return flags(data.closed)&&flags(data.lights);
  return Array.isArray(data.done)&&data.done.every(id=>typeof id==="string"&&/^[a-zA-Z0-9-]{1,48}$/.test(id))&&
    Array.isArray(data.curtains)&&data.curtains.every(Number.isSafeInteger);
}

export class PublicSender {
  seq=0;
  last=-Infinity;
  update(game,round,now,socket){
    const data=controls(game);
    if(!valid(data)){this.current=null;return;}
    const text=JSON.stringify(data);
    if(this.current?.text===text&&this.current.round===round)return;
    this.current=null;
    // Only send on change and only for nontrivial blocks. A skipped update
    // or a missing ACK just keeps the original private RTC frames intact.
    if(text.length<192||text.length>8100||now-this.last<1000||this.seq>=512||
       socket?.readyState!==1||socket.bufferedAmount>8192)return;
    const packet=new Uint8Array(9+text.length),header=new DataView(packet.buffer);
    packet[0]=1;
    header.setUint32(1,round);
    header.setUint32(5,++this.seq);
    packet.set(new TextEncoder().encode(text),9); // validated ASCII above
    try{
      socket.send(packet);
      this.current={round,seq:this.seq,text};
      this.last=now;
      return packet.byteLength;
    }catch{}
  }
  strip(msg,peer){
    const block=this.current;
    if(!block||peer.publicAck!==block.seq||peer.frameEpoch!==block.round||
       JSON.stringify(controls(msg.game))!==block.text)return msg;
    const key=msg.game.hospital?"hospital":"dorm";
    const map={...msg.game[key]};
    for(const name of Object.keys(controls(msg.game)))delete map[name];
    return {...msg,game:{...msg.game,[key]:map},publicSeq:block.seq};
  }
}

export class PublicReceiver {
  blocks=new Map();
  receive(packet,round){
    if(!(packet instanceof ArrayBuffer)||packet.byteLength<=9||packet.byteLength>8192)return;
    const header=new DataView(packet),seq=header.getUint32(5);
    if(header.getUint8(0)!==1||header.getUint32(1)!==round||!seq||seq>512||this.blocks.has(seq))return;
    let data;
    try{data=JSON.parse(new TextDecoder().decode(new Uint8Array(packet,9)));}catch{return;}
    if(!valid(data))return;
    this.blocks.set(seq,data);
    if(this.blocks.size>3)this.blocks.delete(this.blocks.keys().next().value);
    return seq;
  }
  restore(msg){
    if(msg?.type!=="frame"||!Object.hasOwn(msg,"publicSeq"))return msg;
    const {publicSeq,...frame}=msg;
    const data=this.blocks.get(publicSeq);
    if(!data)return null;
    const map=data.closed?frame.game.hospital:frame.game.dorm;
    if(!map)return null;
    for(const [k,v] of Object.entries(data))map[k]=Array.isArray(v)?v.slice():{...v};
    return frame;
  }
}
