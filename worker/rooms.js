import { MAX_PLAYERS } from "../src/room.js";
import { DurableObject } from "cloudflare:workers";

// One short-lived signaling socket per player. The game never runs here.
export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (!/^\/signal\/[A-Z0-9]{6}$/.test(url.pathname)) return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket required", { status: 426 });
    }
    const id = env.ROOMS.idFromName(url.pathname);
    return env.ROOMS.get(id).fetch(request);
  },
};

export class Room extends DurableObject {
  fetch(request) {
    const hosting = new URL(request.url).searchParams.get("host") === "1";
    const host = this.ctx.getWebSockets("host")[0];
    const [client, socket] = Object.values(new WebSocketPair());
    const reject =
      hosting && host
        ? "taken"
        : !hosting && !host
          ? "missing"
          : this.ctx.getWebSockets().length >= MAX_PLAYERS
            ? "full"
            : null;

    if (reject) {
      socket.accept();
      socket.close(4000, reject);
    } else {
      const id = hosting ? "host" : crypto.randomUUID();
      this.ctx.acceptWebSocket(socket, [id]);
      socket.send(JSON.stringify({ type: "ready" }));
      if (!hosting) host.send(JSON.stringify({ type: "join", from: id }));
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, raw) {
    if (typeof raw !== "string" || raw.length > 32768) return;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!["offer", "answer", "ice"].includes(msg?.type)) return;
    const [from] = this.ctx.getTags(socket);
    const to = from === "host" ? msg.to : "host";
    if (typeof to !== "string" || to.length > 36) return;
    this.ctx.getWebSockets(to)[0]?.send(JSON.stringify({ type: msg.type, from, data: msg.data }));
  }

  webSocketClose(socket, code, reason) {
    const [id] = this.ctx.getTags(socket);
    if (id === "host") {
      for (const peer of this.ctx.getWebSockets()) {
        if (peer !== socket) peer.close(1000, "ended");
      }
    } else {
      const host = this.ctx.getWebSockets("host")[0];
      if (host?.readyState === 1) host.send(JSON.stringify({ type: "leave", from: id }));
    }
    socket.close(code === 1000 || code >= 3000 ? code : 1000, reason);
  }
}
