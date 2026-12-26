import { MAX_PLAYERS } from "./room.js";
import { VoiceChat } from "./voice.js";

const guestSlots = Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 1);

// Cloudflare only helps these browsers discover each other in the lobby.
// Once the host starts, every message goes over a browser-to-browser channel.
export function roomCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => letters[n % letters.length]).join("");
}

export class Lobby {
  constructor(host, code, events) {
    this.host = host;
    this.events = events;
    this.peers = new Map();
    this.kicked = new Set();
    this.inGame = false;
    this.closed = false;
    this.voice = new VoiceChat(host,{session:events.voiceSession,changed:events.voiceChanged});
    const url = new URL("/signal/" + code, location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    if (host) url.searchParams.set("host", "1");
    this.socket = new WebSocket(url);
    this.timer = setTimeout(() => this.error("เชื่อมต่อห้องไม่ได้ ลองเปลี่ยนเครือข่าย"), 20000);
    this.socket.onmessage = ({ data }) =>
      this.signal(JSON.parse(data)).catch(() => this.error("จับคู่ไม่สำเร็จ ลองเข้าห้องอีกครั้ง"));
    this.socket.onclose = ({ reason }) => {
      if (this.closed || this.inGame || (!host && this.connected().length)) return;
      this.error(
        {
          missing: "ไม่พบห้องนี้ ตรวจรหัสอีกครั้ง",
          taken: "รหัสซ้ำ ลองสร้างห้องอีกครั้ง",
          full: "ห้องเต็มแล้ว",
          ended: "โฮสต์ปิดห้องแล้ว",
        }[reason] || "ติดต่อห้องไม่ได้ กรุณาลองใหม่",
      );
    };
  }

  error(text) {
    if (!this.closed) this.events.error(text);
  }

  relay(to, type, data) {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ to, type, data }));
  }

  connect(id) {
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    const pc = new RTCPeerConnection({
      iceServers: local ? [] : [{ urls: "stun:stun.cloudflare.com:3478" }],
    });
    const peer = { pc, pending: [], slot: 0 };
    if (this.host) {
      peer.slot = guestSlots.find((n) => ![...this.peers.values()].some((p) => p.slot === n));
    }
    this.peers.set(id, peer);
    this.voice.offer(pc,peer.slot);
    pc.ontrack=event=>this.voice.remote(peer.slot,event.track);
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.relay(id, "ice", candidate);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") this.remove(id);
    };
    const attach = (channel) => {
      peer.channel = channel;
      channel.onopen = () => {
        if (!this.host) clearTimeout(this.timer);
        this.events.join(peer.slot);
      };
      channel.onmessage = (event) => {
        if (!this.closed) this.events.message(peer.slot, JSON.parse(event.data));
      };
      channel.onclose = () => this.remove(id);
    };
    if (this.host) attach(pc.createDataChannel("dorm"));
    else pc.ondatachannel = (e) => attach(e.channel);
    return peer;
  }

  async signal({ type, from, data }) {
    if (this.inGame || this.closed || this.kicked.has(from)) return;
    if (type === "ready") {
      if (this.host) {
        clearTimeout(this.timer);
        this.events.ready();
      }
      return;
    }
    if (type === "leave") return this.remove(from);
    const peer = this.peers.get(from) || this.connect(from);
    const { pc, pending } = peer;
    if (type === "join") {
      await pc.setLocalDescription(await pc.createOffer());
      this.relay(from, "offer", pc.localDescription);
    } else if (type === "ice") {
      if (pc.remoteDescription) await pc.addIceCandidate(data);
      else pending.push(data);
    } else if (type === "offer" || type === "answer") {
      await pc.setRemoteDescription(data);
      for (const ice of pending.splice(0)) await pc.addIceCandidate(ice);
      if (type === "offer") {
        this.voice.answer(pc,peer.slot);
        await pc.setLocalDescription(await pc.createAnswer());
        this.relay(from, "answer", pc.localDescription);
      }
    }
  }

  connected() {
    return [...this.peers.values()].filter((p) => p.channel?.readyState === "open");
  }

  send(msg, slot) {
    const raw = JSON.stringify(msg);
    for (const p of this.connected()) {
      if (slot !== undefined && slot !== p.slot) continue;
      if (p.channel.bufferedAmount < 32768 || !["frame","voice-activity"].includes(msg.type)) p.channel.send(raw);
    }
  }

  start() {
    this.inGame = true;
    clearTimeout(this.timer);
    this.socket.close();
    for (const [id, p] of this.peers) if (p.channel?.readyState !== "open") this.remove(id);
  }

  // Host-only lobby removal. Ignore late signaling from the same connection.
  kick(slot,closedLobby=false){
    if(!this.host||(this.inGame&&!closedLobby)||this.closed||!Number.isInteger(slot)||slot<=0)return false;
    const entry=[...this.peers].find(([,p])=>p.slot===slot&&p.channel?.readyState==="open");
    if(!entry)return false;
    const [id]=entry;this.kicked.add(id);
    try{this.send({type:"kicked"},slot);}catch{}this.remove(id);
    return true;
  }

  remove(id) {
    const p = this.peers.get(id);
    if (!p) return;
    this.peers.delete(id);
    this.voice.remove(p.slot);
    p.pc.close();
    if (this.closed) return;
    if (this.host) this.events.leave(p.slot);
    else this.error("การเชื่อมต่อกับโฮสต์สิ้นสุดแล้ว");
  }

  close() {
    this.closed = true;
    this.voice.close();
    clearTimeout(this.timer);
    this.socket.close();
    for (const id of this.peers.keys()) this.remove(id);
  }
}
