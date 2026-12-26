import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Sprite, Vector3 } from "three";
import { fitNameTag, drawNameTag } from "../src/name-tags.js";
test("whole projected name plate stays inside all viewport edges; offscreen heads are hidden",()=>{
  for(const aspect of [360/640,568/320,844/390,1280/720]){
    const camera=new PerspectiveCamera(70,aspect,.045,52),sprite=new Sprite();
    camera.updateMatrixWorld();
    for(const [w,h] of [[1.42,.31],[1.7,.56]])for(const [x,y] of [[.99,.98],[-.99,-.98],[0,0]]){
      const anchor=new Vector3(x,y,-.8).unproject(camera);
      assert(fitNameTag(camera,anchor,sprite,w,h));
      const center=sprite.position.clone().project(camera);
      const depth=-sprite.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
      assert(Math.abs(center.x)+sprite.scale.x*camera.projectionMatrix.elements[0]/(2*depth)<1);
      assert(Math.abs(center.y)+sprite.scale.y*camera.projectionMatrix.elements[5]/(2*depth)<1);
    }
    assert(!fitNameTag(camera,new Vector3(1.1,0,-.8).unproject(camera),sprite));
    assert(!fitNameTag(camera,new Vector3(0,0,1),sprite));
  }
});

// Simulate wide glyph ink, including Thai stacked marks and negative
// bearing. This verifies the actual drawing contract, not only NDC bounds.
test("name and callout use explicitly aligned scaled ink within their painted plate",()=>{
 const canvas={width:512,height:112};
 const draws=[],clips=[];
 let tx=0,ty=0,scale=1,clip=null;
 const ctx={
  clearRect(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
  save(){tx=ty=0;scale=1;},restore(){tx=ty=0;scale=1;clip=null;},
  rect(x,y,w,h){clip={x,y,w,h};},clip(){},
  translate(x,y){tx=x;ty=y;},scale(x,y){assert.equal(x,y);scale=x;},
  measureText(){assert.equal(this.textAlign,"left");assert.equal(this.textBaseline,"alphabetic");assert.equal(this.direction,"ltr");return {width:950,actualBoundingBoxLeft:7,actualBoundingBoxRight:960,actualBoundingBoxAscent:85,actualBoundingBoxDescent:25};},
  fillText(text,x,y,...rest){
   assert.equal(rest.length,0,"no native fillText maxWidth fallback");
   assert.ok(clip);clips.push(clip);
   draws.push({text,x0:tx+(x-7)*scale,x1:tx+(x+960)*scale,y0:ty+(y-85)*scale,y1:ty+(y+25)*scale});
  }
 };
 const border=drawNameTag(ctx,canvas,"ผู้เฝ้าชั้นน้ำท่วมมาก",{kind:"danger",text:"ผู้ล่าอยู่ตรงนี้"},true);
 assert.equal(draws.length,2);
 for(let i=0;i<draws.length;i++){
  const d=draws[i],c=clips[i],eps=1e-8;
  assert(d.x0>=c.x-eps&&d.x1<=c.x+c.w+eps);
  assert(d.y0>=c.y-eps&&d.y1<=c.y+c.h+eps);
  assert(c.x>=border.left+18&&c.x+c.w<=border.right-18);
  assert(c.y>=border.top&&c.y+c.h<=border.bottom);
 }
 assert(clips[0].x+clips[0].w<=border.right-82,"speech icon gets a dedicated area");
 assert(Math.abs((draws[0].x0+draws[0].x1)/2-(clips[0].x+clips[0].w/2))<1e-8);
});
