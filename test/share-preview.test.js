import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
const meta=name=>{
  const re=new RegExp('<meta\\s+(?:property|name)="'+name+'"\\s+content="([^"]*)"');
  return html.match(re)?.[1];
};
const file=name=>readFileSync(new URL("../public/"+name,import.meta.url));
const pngSize=b=>[b.readUInt32BE(16),b.readUInt32BE(20)];
const jpegSize=b=>{
  assert.equal(b.readUInt16BE(0),0xffd8);
  for(let i=2;i<b.length;){
    assert.equal(b[i],0xff);const marker=b[i+1];const len=b.readUInt16BE(i+2);
    if([0xc0,0xc1,0xc2].includes(marker))return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)];
    i+=2+len;
  }
  throw Error("No JPEG frame");
};
test("browser, iOS and legacy favicon files are real, resolvable assets",()=>{
  for(const name of ["favicon.ico","favicon.svg","favicon-32.png","favicon-192.png","apple-touch-icon.png"]){
    assert(html.includes('href="'+name+'"'));assert(existsSync(new URL("../public/"+name,import.meta.url)));
  }
  assert.deepEqual(pngSize(file("favicon-32.png")),[32,32]);
  assert.deepEqual(pngSize(file("favicon-192.png")),[192,192]);
  assert.deepEqual(pngSize(file("apple-touch-icon.png")),[180,180]);
  const ico=file("favicon.ico");assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),4);
  assert(!html.includes('rel="icon" href="data:'));
});
test("share crawlers receive static absolute image metadata and an appropriately sized JPEG",()=>{
  assert.equal(meta("og:type"),"website");assert.equal(meta("og:locale"),"th_TH");
  assert(meta("og:title").includes("03:33"));assert(meta("og:description").includes("2–10"));
  const url=new URL(meta("og:url")),image=new URL(meta("og:image"));
  assert.equal(url.protocol,"https:");assert.equal(image.origin,url.origin);
  assert.equal(meta("og:image:secure_url"),image.href);
  assert.equal(meta("twitter:card"),"summary_large_image");
  assert.equal(meta("twitter:image"),image.href);
  const bytes=file(image.pathname.slice(1));assert.deepEqual(jpegSize(bytes),[1200,630]);
  assert.equal(meta("og:image:width"),"1200");assert.equal(meta("og:image:height"),"630");
  assert(bytes.length<350000);
});
