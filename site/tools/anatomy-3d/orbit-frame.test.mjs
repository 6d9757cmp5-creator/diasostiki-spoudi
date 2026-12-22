import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitFrame, magnify } from './orbit-frame.mjs';

const near = (a,b) => assert.ok(Math.abs(a-b)<1e-10, a+' vs '+b);
test('camera stays upright at the front and passes both poles continuously', () => {
  const {radial,up}=orbitFrame(0,Math.PI/2);
  near(radial[2],1);
  near(up[1],1);
  for (const a of [0,0.2,Math.PI/2,Math.PI,-3]) {
    for(let i=-48;i<=48;i++) {
      const polar=i*Math.PI/12;
      const frame=orbitFrame(a,polar);
      near(Math.hypot(...frame.radial),1);
      near(Math.hypot(...frame.up),1);
      near(frame.radial.reduce((acc,x,j)=>acc+x*frame.up[j],0),0);
      const next=orbitFrame(a,polar+1e-6);
      assert.ok(Math.hypot(...next.up.map((x,j)=>x-frame.up[j]))<2e-6);
    }
  }
});
test('pinch, buttons and wheel preserve the current scale and recover from invalid input',()=>{
  let zoom=1;
  for(let i=0;i<32;i++)zoom=magnify(zoom,4/3);
  assert.ok(zoom>1000);
  for (const bad of [NaN,Infinity,-2,0,1e100,1e-100])assert.equal(magnify(zoom,bad),zoom);
  for(let i=0;i<32;i++)zoom=magnify(zoom,.75);
  near(zoom,1);
  near(magnify(magnify(zoom,1.8),1/1.8),1);
});
