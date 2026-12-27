// Closed pilot. Only the authenticated host can negotiate, and only for
// members of its locked roster. Never accept an upstream URL, session ID,
// track name or API credential from a browser.
export const realtimeEnabled=env=>env.REALTIME_VOICE==="1"&&
  /^[a-zA-Z0-9_-]{1,64}$/.test(env.SFU_APP_ID||"")&&!!env.SFU_APP_SECRET;

const validMid=mid=>typeof mid==="string"&&/^[a-zA-Z0-9_-]{1,16}$/.test(mid);
function description(sdp,type){
  if(typeof sdp!=="string"||sdp.length>24000||!sdp.startsWith("v=0")||
    /^m=(?!audio )/m.test(sdp)||!/^m=audio /m.test(sdp))throw Error("audio only");
  return {type,sdp};
}

export async function negotiate(env,op,session,sources,request=fetch){
  const call=async(path,body,method="POST")=>{
    const res=await request("https://rtc.live.cloudflare.com/v1/apps/"+env.SFU_APP_ID+"/sessions/"+path,{
      method,headers:{"Authorization":"Bearer "+env.SFU_APP_SECRET,"Content-Type":"application/json"},
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(5000)
    });
    if(!res.ok)throw Error("Realtime unavailable");
    const result=await res.json();
    if(result.errorCode||body?.tracks&&(result.tracks?.length!==body.tracks.length||
      result.tracks.some(t=>t.errorCode||!validMid(t.mid))))throw Error("Realtime negotiation failed");
    return result;
  };
  if(op.action==="publish"&&!session&&validMid(op.mid)){
    const offer=description(op.sdp,"offer");
    if(offer.sdp.match(/^m=/gm).length!==1)throw Error("one microphone only");
    const {sessionId}=await call("new");
    if(!/^[a-zA-Z0-9_-]{1,64}$/.test(sessionId))throw Error("invalid session");
    const out=await call(sessionId+"/tracks/new",{sessionDescription:offer,tracks:[{location:"local",mid:op.mid,trackName:"mic"}]});
    if(out.sessionDescription?.type!=="answer")throw Error("missing answer");
    return {sessionId,reply:{sdp:out.sessionDescription.sdp}};
  }
  if(!session)throw Error("no session");
  if(op.action==="pull"&&sources.length&&sources.length<=9&&new Set(sources).size===sources.length&&
      sources.every(id=>id&&id!==session)){
    const tracks=sources.map(sessionId=>({location:"remote",sessionId,trackName:"mic"}));
    const out=await call(session+"/tracks/new",{tracks});
    if(!out.requiresImmediateRenegotiation||out.sessionDescription?.type!=="offer")throw Error("missing offer");
    // Map by publisher, not by array order. A swapped mid would assign
    // the wrong permission and gain to a speaker.
    const mids=sources.map(id=>out.tracks.find(t=>t.sessionId===id)?.mid);
    if(!mids.every(validMid)||new Set(mids).size!==mids.length)throw Error("invalid track mapping");
    return {reply:{sdp:out.sessionDescription.sdp,mids}};
  }
  if(op.action==="answer"){
    await call(session+"/renegotiate",{sessionDescription:description(op.sdp,"answer")},"PUT");
    return {reply:{}};
  }
  if(op.action==="close"&&Array.isArray(op.mids)&&op.mids.length&&op.mids.length<=10&&op.mids.every(validMid)){
    const out=await call(session+"/tracks/close",{force:true,tracks:op.mids.map(mid=>({mid}))},"PUT");
    if(!op.mids.every(mid=>out.tracks.some(t=>t.mid===mid)))throw Error("close failed");
    return {reply:{}};
  }
  throw Error("invalid operation");
}
