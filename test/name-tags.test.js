import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Sprite, Vector3 } from "three";
import { fitNameTag } from "../src/name-tags.js";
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
