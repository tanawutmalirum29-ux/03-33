// Public invitation previews. The game remains at /?room=CODE; this route
// exists so chat crawlers receive meaningful HTML and an actual PNG with
// the inviter's already-public lobby name. No account/seat token is used.
import { crc32 } from "node:zlib";
import { normalizeName } from "../src/name-text.js";
import { meta,pngPrefix,rowSource,pngSuffix,layouts,glyphs } from "./invite-art/manifest.js";

const segmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter("th",{granularity:"grapheme"}):null;
const segments=text=>segmenter?Array.from(segmenter.segment(text),part=>part.segment):Array.from(text);
export const inviteName=value=>normalizeName(value)||"เพื่อน";
export const INVITE_IMAGE_SIZE=Object.freeze([meta.width,meta.height]);
const decode=chunks=>{
 const text=chunks.join("");
 if(typeof Uint8Array.fromBase64==="function")return Uint8Array.fromBase64(text);
 const binary=atob(text),out=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);
 return out;
};
// Decode once at isolate startup, not against the per-request CPU budget.
const assets={prefix:decode(pngPrefix),rows:decode(rowSource),suffix:decode(pngSuffix)};
const u32=(bytes,offset,value)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).setUint32(offset,value>>>0);
function idat(data){
 const chunk=new Uint8Array(data.length+12);u32(chunk,0,data.length);
 chunk.set([73,68,65,84],4);chunk.set(data,8);
 // The IDAT payload is over 100 KB. Keep its linear scan in native zlib.
 u32(chunk,chunk.length-4,crc32(chunk.subarray(4,-4)));return chunk;
}
function join(parts){
 const result=new Uint8Array(parts.reduce((sum,part)=>sum+part.length,0));let at=0;
 for(const part of parts){result.set(part,at);at+=part.length;}return result;
}
const IEND=Uint8Array.of(0,0,0,0,73,69,78,68,174,66,96,130);
const rasterGlyphs=Object.fromEntries(Object.entries(glyphs).map(([key,[x,y,w,h,data]])=>{
 const packed=decode([data]),pixels=new Uint8Array(w*h);
 for(let i=0;i<pixels.length;i++)pixels[i]=i&1?packed[i>>1]&15:packed[i>>1]>>>4;
 return [key,[x,y,w,h,pixels]];
}));
const MOD=65521;
function adler(data){
 let a=1,b=0;
 // Adler-32's modulo need not be evaluated for every byte.
 for(let offset=0;offset<data.length;offset+=4096){
   for(let i=offset,end=Math.min(offset+4096,data.length);i<end;i++){a+=data[i];b+=a;}
   a%=MOD;b%=MOD;
 }
 return ((b<<16)|a)>>>0;
}
function combineAdler(first,second,secondLength){
 const a1=first&65535,a2=second&65535,b1=first>>>16,b2=second>>>16;
 const a=(a1+a2-1+MOD)%MOD,b=(b1+b2+(secondLength%MOD)*(a1-1)+MOD)%MOD;
 return ((b<<16)|a)>>>0;
}
function storedBlocks(data){
 const result=new Uint8Array(data.length+5*Math.ceil(data.length/65535));let source=0,target=0;
 while(source<data.length){
  const len=Math.min(65535,data.length-source),inverse=(~len)&65535;
  // Non-final stored deflate block, byte aligned by the static prefix's
  // FULL_FLUSH. The static suffix contains the final compressed block.
  result.set([0,len&255,len>>>8,inverse&255,inverse>>>8],target);
  result.set(data.subarray(source,source+len),target+5);source+=len;target+=len+5;
 }
 return result;
}
const stride=meta.width+1;
const baseAdler=adler(assets.rows);
function rasterName(rows,name){
 // A change of d at byte i adds d to Adler A and d*(length-i) to B.
 // Account for overlaps against the current value, including tone marks.
 let a=baseAdler&65535,b=baseAdler>>>16;
 const paint=(index,alpha)=>{
   const delta=240+alpha-rows[index];
   if(delta<=0)return;
   rows[index]+=delta;
   a+=delta;b+=delta*(rows.length-index);
 };
 const text=inviteName(name)+" สิ";
 const shaped=segments(text).map(cluster=>Object.hasOwn(layouts,cluster)?layouts[cluster]:layouts["?"]);
 let advance=0;const runs=[];
 for(const [width,marks] of shaped){
   for(const [id,x,y] of marks)runs.push([id,advance+x,y]);
   advance+=width;
 }
 const left=65,right=640,baseline=581,scale=Math.min(1,(right-left-4)/Math.max(1,advance));
 for(const [id,x,y] of runs){
   const tile=rasterGlyphs[id];if(!tile)continue;
   const [offX,offY,w,h,pixels]=tile;if(!w||!h)continue;
   const alpha=(sx,sy)=>sx<0||sx>=w||sy<0||sy>=h?0:pixels[sy*w+sx];
   const px=left+(x+offX)*scale,py=baseline+(y+offY)*scale;
   // Unscaled glyphs have an integer source offset for the entire run.
   // Skip per-pixel sampling and interpolation on normal-length names.
   if(scale===1){
     const x0=-Math.round(-px),y0=-Math.round(-py);
     const start=Math.max(0,left-x0),end=Math.min(w,right-x0);
     for(let sy=Math.max(0,meta.rowStart-y0);sy<Math.min(h,meta.rowEnd-y0);sy++){
       const dst=(sy+y0-meta.rowStart)*stride+x0+1,src=sy*w;
       for(let sx=start;sx<end;sx++){
         const a=pixels[src+sx];
         if(a)paint(dst+sx,a);
       }
     }
     continue;
   }
   const xmin=Math.max(left,Math.floor(px)),xmax=Math.min(right,Math.ceil(px+w*scale));
   const ymin=Math.max(meta.rowStart,Math.floor(py)),ymax=Math.min(meta.rowEnd,Math.ceil(py+h*scale));
   for(let iy=ymin;iy<ymax;iy++){
     const sy=(iy+.5-py)/scale-.5,sy0=Math.floor(sy),fy=sy-sy0;
     for(let ix=xmin;ix<xmax;ix++){
       const sx=(ix+.5-px)/scale-.5,sx0=Math.floor(sx),fx=sx-sx0;
       const a=Math.round((alpha(sx0,sy0)*(1-fx)+alpha(sx0+1,sy0)*fx)*(1-fy)+(alpha(sx0,sy0+1)*(1-fx)+alpha(sx0+1,sy0+1)*fx)*fy);
       if(a>0){const index=(iy-meta.rowStart)*stride+ix+1;
         // Palette entries 240..255 are the fixed panel's antialias colors.
         paint(index,a);
       }
     }
   }
 }
 return ((b%MOD)<<16|a%MOD)>>>0;
}

export function renderInvitePNG(name){
 const {prefix,rows,suffix}=assets,pixels=rows.slice();
 const stripeAdler=rasterName(pixels,name);
 const checksum=new Uint8Array(4);
 u32(checksum,0,combineAdler(combineAdler(meta.topAdler,stripeAdler,pixels.length),meta.bottomAdler,meta.bottomLength));
 // Reuse the static compressed artwork; write only the small indexed name
 // stripe as a stored block. No JPEG decoder, Canvas, WASM, or full-frame
 // compression runs on the free Worker CPU budget.
 return join([prefix,idat(storedBlocks(pixels)),suffix,idat(checksum),IEND]);
}

const escapeHtml=value=>String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const ROUTE=/^\/invite\/([A-Z0-9]{6})(\/image\.png)?$/;
function invitationHTML(url,code,name){
 const title="มาไขปริศนา พร้อมกับ "+name+" สิ";
 const description="03:33 · เกมสยองขวัญ 3D ชวนเพื่อนเข้าห้องและเอาชีวิตรอด";
 const joinPath="/?room="+code,canonical=new URL("/invite/"+code,url.origin);
 canonical.searchParams.set("by",name);
 const image=new URL("/invite/"+code+"/image.png",url.origin);image.searchParams.set("by",name);
 const e=escapeHtml;
 return `<!doctype html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)} | 03:33</title>
<meta property="og:type" content="website">
<meta property="og:locale" content="th_TH">
<meta property="og:site_name" content="03:33">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${e(canonical.href)}">
<meta property="og:image" content="${e(image.href)}">
<meta property="og:image:secure_url" content="${e(image.href)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="${meta.width}">
<meta property="og:image:height" content="${meta.height}">
<meta property="og:image:alt" content="${e(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(title)}">
<meta name="twitter:description" content="${e(description)}">
<meta name="twitter:image" content="${e(image.href)}">
<meta name="twitter:image:alt" content="${e(title)}">
<meta name="description" content="${e(description)}">
<link rel="canonical" href="${e(canonical.href)}">
<style>html{color-scheme:dark;background:#081213;color:#f2debd;font:16px system-ui,sans-serif}body{max-width:35rem;margin:12vh auto;padding:1.5rem;text-align:center}h1{font-size:1.75rem}a{display:inline-block;background:#a72824;color:white;padding:1rem 2rem;border-radius:.4rem;text-decoration:none;font-weight:700}p{color:#d0c8b4}</style>
</head><body><h1>${e(title)}</h1><p>03:33 · กำลังพาไปยังห้องเล่นกับเพื่อน</p><a href="${joinPath}">เข้าร่วมห้อง ${code}</a>
<script>location.replace(${JSON.stringify(joinPath)})</script></body></html>`;
}

// A chat crawler can fetch the same public image several times. Retain
// at most one entry per isolate, even with unbounded caller-supplied names.
let lastImage;
function inviteImage(name){
 if(lastImage?.name!==name)lastImage={name,bytes:renderInvitePNG(name)};
 return lastImage.bytes;
}
export function inviteResponse(request){
 const url=new URL(request.url);
 if(!url.pathname.startsWith("/invite/"))return null;
 const match=ROUTE.exec(url.pathname);
 if(!match)return new Response("Not found",{status:404});
 if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
 if(url.search.length>1600||url.searchParams.getAll("by").length>1)return new Response("Invalid invitation",{status:400});
 const name=inviteName(url.searchParams.get("by")),head=request.method==="HEAD";
 const headers={"Cache-Control":"public, max-age=600, s-maxage=3600","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
 if(match[2])return new Response(head?null:inviteImage(name),{headers:{...headers,"Content-Type":"image/png"}});
 return new Response(head?null:invitationHTML(url,match[1],name),{headers:{...headers,"Content-Type":"text/html; charset=UTF-8","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
}
