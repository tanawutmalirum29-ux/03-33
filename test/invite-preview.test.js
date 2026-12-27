import {test} from "node:test";
import assert from "node:assert/strict";
import {crc32,inflateSync} from "node:zlib";
import {inviteResponse,renderInvitePNG,inviteName,INVITE_IMAGE_SIZE} from "../worker/invite-preview.js";

function parsePNG(data){
 const buf=Buffer.from(data);
 assert.equal(buf.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
 let cursor=8,head,palette,end=false;const chunks=[];
 while(cursor<buf.length){
  const len=buf.readUInt32BE(cursor),type=buf.toString("ascii",cursor+4,cursor+8);
  assert.ok(cursor+12+len<=buf.length);
  const part=buf.subarray(cursor+8,cursor+8+len);
  assert.equal(crc32(buf.subarray(cursor+4,cursor+8+len)),buf.readUInt32BE(cursor+8+len),type+" checksum");
  if(type==="IHDR")head=part;
  if(type==="PLTE")palette=part;
  if(type==="IDAT")chunks.push(part);
  if(type==="IEND")end=true;
  cursor+=12+len;
 }
 assert.ok(end);
 assert.deepEqual([head.readUInt32BE(0),head.readUInt32BE(4)],INVITE_IMAGE_SIZE);
 assert.equal(head[8],8);assert.equal(head[9],3);
 assert.equal(palette.length,768);
 const rows=inflateSync(Buffer.concat(chunks));
 assert.equal(rows.length,1201*630);
 for(let y=0;y<630;y++)assert.equal(rows[y*1201],0);
 return rows;
}
test("real 1200x630 PNG includes a shaped name without changing share artwork",()=>{
 const thai=parsePNG(renderInvitePNG("วุฒิ3")),latin=parsePNG(renderInvitePNG("Thanawut"));
 const marks=parsePNG(renderInvitePNG("ผู้เฝ้าชั้นน้ำ"));
 assert.notDeepEqual(thai,latin);assert.notDeepEqual(thai,marks);
 assert.deepEqual(renderInvitePNG("  วุฒิ3  "),renderInvitePNG("วุฒิ3"));
 let differences=0;
 for(let i=0;i<thai.length;i++)if(thai[i]!==latin[i]){
  differences++;const y=Math.floor(i/1201),x=i%1201-1;
  assert.ok(y>=516&&y<606&&x>=65&&x<640);
 }
 assert.ok(differences>150);
 assert.ok(parsePNG(renderInvitePNG("WWWWWWWWWWWWWWWW")).some(x=>x>=240));
});
test("OG HTML returns status 200 and fetchable image URL, joins regular game path",async()=>{
 const origin="https://example.test",url=new URL("/invite/ABC123",origin);
 url.searchParams.set("by","ผู้เฝ้าชั้นน้ำ");url.searchParams.set("token","PRIVATE_VALUE");
 const res=inviteResponse(new Request(url));assert.equal(res.status,200);
 const html=await res.text();
 assert.ok(html.includes("มาไขปริศนา พร้อมกับ ผู้เฝ้าชั้น สิ"));
 assert.ok(html.includes('href="/?room=ABC123"'));
 assert.ok(html.includes('location.replace("/?room=ABC123")'));
 assert.ok(html.includes('property="og:image:width" content="1200"'));
 assert.ok(html.includes('property="og:image:height" content="630"'));
 assert.ok(!html.includes("PRIVATE_VALUE"));
 const image=html.match(/property="og:image" content="([^"]+)"/)[1];
 const png=inviteResponse(new Request(image));assert.equal(png.headers.get("Content-Type"),"image/png");
 parsePNG(await png.arrayBuffer());
});
test("invalid methods, malformed or duplicate names, escapes input, no room tokens",async()=>{
 const base="https://example.test";
 assert.equal(inviteResponse(new Request(base+"/")),null);
 assert.equal(inviteResponse(new Request(base+"/signal/ABC123")),null);
 assert.equal(inviteResponse(new Request(base+"/invite/too-long")).status,404);
 assert.equal(inviteResponse(new Request(base+"/invite/ABC123",{method:"POST"})).status,405);
 assert.equal(inviteResponse(new Request(base+"/invite/ABC123?by=a&by=b")).status,400);
 assert.equal(inviteResponse(new Request(base+"/invite/ABC123?by="+"a".repeat(1601))).status,400);
 assert.equal(inviteName(""),"เพื่อน");
 const html=await inviteResponse(new Request(base+"/invite/ABC123?by=%3Cb%3E%22%26")).text();
 assert.ok(!html.includes('<b>'));assert.ok(html.includes("&lt;b&gt;&quot;&amp;"));
 assert.equal(await inviteResponse(new Request(base+"/invite/ABC123/image.png",{method:"HEAD"})).text(),"");
 assert.equal(await inviteResponse(new Request(base+"/invite/ABC123",{method:"HEAD"})).text(),"");
});

test("the invitation stripe preserves PNG checksums with overlapping marks and changing names",()=>{
 const original=renderInvitePNG("น้ำผึ้ง");
 for(const name of ["WWWWWW","กิ่กี่กิ้กิ๊","ผู้เฝ้าชั้น","🌐","ก้ำ","โรมัน",null,""]){
   parsePNG(renderInvitePNG(name));
 }
 assert.deepEqual(renderInvitePNG("น้ำผึ้ง"),original);
});
