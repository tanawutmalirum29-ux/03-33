import test from "node:test";
import assert from "node:assert/strict";
import { Lobby } from "../src/online.js";
import { LOBBY_GRACE_MS, LOBBY_SESSION_KEY, lobbyToken, validLobbyToken,
 loadLobbySession,saveLobbySession,clearLobbySession,sanitizePeerSeats,invitationURL,invitationCode,shareInvitation } from "../src/lobby-session.js";

const store=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};};
test("public invite contains only the room code, never a secret or old query",()=>{
 const link=invitationURL("ABC123","https://example.test/game/?token=secret&name=private#text","วุฒิ3");
 assert.equal(new URL(link).pathname,"/invite/ABC123");assert.equal(new URL(link).searchParams.get("by"),"วุฒิ3");assert.equal(new URL(link).searchParams.size,1);assert(!link.includes("secret"));
 assert.equal(invitationCode("https://example.test/?room=ABC123"),"ABC123");
 assert.equal(invitationCode("https://example.test/?room=abc123"),"ABC123");
 for(const bad of ["","https://example.test/?room=ABC123&room=XYZ789","https://example.test/?room=ABC%20X","https://example.test/?room=ABC1234"])assert.equal(invitationCode(bad),null);
 assert.equal(invitationURL("AB-C12","https://example.test/"),null);
 assert.equal(invitationURL("ABC123","file:///tmp/index.html"),null);
});
test("resume record requires private token, expires after five minutes and intentional leave erases it",()=>{
 const s=store(),token=lobbyToken();assert(validLobbyToken(token));assert.notEqual(token,lobbyToken());
 const initial={code:"ABC123",host:true,token,confirmed:true,room:{slots:[0,1],humanSeats:[1,0,null,null]},peers:[{id:"12345678-1234-1234-1234-123456789abc",slot:1}],slot:0};
 saveLobbySession(s,initial,1000);
 assert.equal(loadLobbySession(s,1000+299_999).token,token);
 assert.equal(loadLobbySession(s,1000+LOBBY_GRACE_MS+1),null);
 clearLobbySession(s);assert.equal(s.getItem(LOBBY_SESSION_KEY),null);
 saveLobbySession(s,{...initial,token:"ABC123"},1000);assert.equal(loadLobbySession(s,1001),null);
});
test("resume seat mapping cannot allocate duplicate slots, invalid IDs, or host ID",()=>{
 const id="12345678-1234-1234-1234-123456789abc",other="87654321-4321-4321-4321-cba987654321";
 assert.deepEqual(sanitizePeerSeats([{id,slot:2},{id:other,slot:2},{id,slot:3},{id:"host",slot:0},{id:other,slot:4}]),[{id,slot:2},{id:other,slot:4}]);
});

test("native share passes only public link, cancellation does not copy, unavailable/failed share falls back",async()=>{
 const url=invitationURL("ABC123","https://example.test/?room=OLD123&token=secret","วุฒิ3"),shares=[],copies=[];
 const copy=async text=>{copies.push(text);return true;};
 assert.equal(await shareInvitation(url,{share:async data=>shares.push(data)},copy),"shared");
 assert.equal(shares[0].url,url);assert.equal(shares[0].text,"มาไขปริศนา พร้อมกับ วุฒิ3 สิ");assert.deepEqual(copies,[]);
 assert.equal(await shareInvitation(url,{share:async()=>{throw new DOMException("cancel","AbortError");}},copy),"cancelled");
 assert.deepEqual(copies,[]);
 assert.equal(await shareInvitation(url,{},copy),"copied");
 assert.equal(await shareInvitation(url,{share:async()=>{throw Error("unsupported");}},copy),"copied");
 assert.deepEqual(copies,[url,url]);
 assert.equal(await shareInvitation(url,{},async()=>false),"manual");
});
test("start requires signaling plus all reserved peer channels; an away socket blocks start even if old RTC open",()=>{
 const peer={slot:2,channel:{readyState:"open"},signalAway:false},ctx={inGame:false,signalReady:true,host:true,peers:new Map([["x",peer]])};
 ctx.connected=Lobby.prototype.connected.bind(ctx);
 assert(Lobby.prototype.canStart.call(ctx));
 peer.signalAway=true;assert(!Lobby.prototype.canStart.call(ctx));assert.deepEqual(Lobby.prototype.members.call(ctx),[2]);
 peer.signalAway=false;peer.channel={readyState:"closed"};assert(!Lobby.prototype.canStart.call(ctx));
 ctx.signalReady=false;peer.channel={readyState:"open"};assert(!Lobby.prototype.canStart.call(ctx));
});
