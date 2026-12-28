import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonLens } from './lesson-lens.mjs';

function fixture() {
  const canvas = Object.assign(new EventTarget(), {
    clientWidth:400, clientHeight:800,
    getBoundingClientRect:() => ({left:10, top:30, width:400, height:800}),
    setAttribute(name, value) { this[name] = value; }
  });
  const eye = {
    position:{
      fromArray(v) { this.p = v; return this; },
      multiplyScalar() { return this; },
      add() { return this; }
    },
    up:{fromArray(v) { this.v = v; }},
    lookAt(target) { this.target = target; },
    copy(cam) { this.zoom = cam.zoom; this.view = {...cam.view}; },
    setViewOffset(w,h,x,y) { this.view = {offsetX:x,offsetY:y}; }
  };
  const camera = {
    clone:() => eye,
    view:{offsetX:60, offsetY:40},
    position:{distanceTo:() => 1}, zoom:1
  };
  const controls = {enabled:true, enableZoom:true, getAzimuthalAngle:() => 0, target:{}};
  let changes = 0;
  const lens = lessonLens({camera,controls,canvas,changed:() => { changes++; }});
  function send(type,props) {
    const event = Object.assign(new Event(type,{cancelable:true}), props);
    canvas.dispatchEvent(event);
    lens.update();
    return event.defaultPrevented;
  }
  const finger = (type,id,x) => send(type,{pointerType:'touch',pointerId:id,clientX:x,clientY:390});
  return {lens,controls,canvas,camera,eye,send,finger,count:() => changes};
}

test('over both poles, with the original pivot intact', () => {
  const {lens,eye,controls} = fixture();
  for (const [step,y,z] of [[200,1,0],[200,0,-1],[200,-1,0],[-400,1,0]]) {
    lens.turn(step);
    lens.update();
    assert.equal(eye.target,controls.target);
    assert.ok(Math.abs(eye.position.p[1]-y)<1e-10);
    assert.ok(Math.abs(eye.position.p[2]-z)<1e-10);
    assert.ok(Math.abs(eye.up.v[2]+y)<1e-10);
  }
  lens.reset();
  assert.equal(lens.active,false);
});

test('zoom stays at the wheel position beside the dock, without moving the base camera', () => {
  const {lens,eye,camera,send,controls} = fixture();
  assert.equal(controls.enableZoom,false);
  const event = {clientX:180,clientY:400,deltaY:-1500,deltaMode:0};
  assert.ok(send('wheel',event));
  assert.ok(eye.zoom>7 && lens.zoomed);
  assert.ok(Math.abs(eye.view.offsetX-60-30*(eye.zoom-1))<1e-8);
  assert.ok(Math.abs(eye.view.offsetY-40-10*(eye.zoom-1))<1e-8);
  assert.equal(camera.zoom,1);
  assert.equal(camera.view.offsetX,60);
  lens.reset();
  lens.update();
  assert.deepEqual(eye.view,camera.view);
  assert.equal(eye.zoom,1);
});

test('two fingers, keyboard and wheel share a scale and cancelled touches are forgotten', () => {
  const {finger,eye,send,count} = fixture();
  finger('pointerdown',1,110);
  finger('pointerdown',2,190);
  finger('pointermove',1,70);
  finger('pointermove',2,230);
  assert.equal(eye.zoom,2);
  assert.ok(Math.abs(eye.view.offsetX-60)<1e-8);
  finger('pointercancel',2,230);
  finger('pointermove',1,100);
  assert.equal(count(),2);
  send('keydown',{key:'+'});
  assert.equal(eye.zoom,2.4);
  send('wheel',{clientX:150,clientY:390,deltaY:-100,deltaMode:0});
  assert.ok(eye.zoom>2.4);
  assert.equal(eye.view.offsetX,60);
});

test('leave browser shortcuts and disabled controls alone', () => {
  const {send,count,controls,canvas} = fixture();
  assert.equal(canvas.tabIndex,0);
  assert.match(canvas['aria-label'],/Home/);
  assert.equal(send('wheel',{ctrlKey:true}),false);
  assert.equal(send('keydown',{key:'+',metaKey:true}),false);
  assert.equal(send('keydown',{key:'Tab'}),false);
  controls.enabled = false;
  assert.equal(send('keydown',{key:'ArrowUp'}),false);
  assert.equal(send('wheel',{deltaY:30}),false);
  assert.equal(count(),0);
});
