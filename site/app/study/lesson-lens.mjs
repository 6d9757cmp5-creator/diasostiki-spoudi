// The standard atlas keeps its horizontal turntable. A lesson can orbit over
// either pole without changing how the atlas lays out or measures its parts.
import { orbitFrame, magnify } from '../../tools/anatomy-3d/orbit-frame.mjs?v=1';

export function lessonLens({camera, controls, canvas, changed}) {
  const eye = camera.clone();
  const fingers = new Map();
  let angle = 0;
  let scale = 1;
  let dx = 0, dy = 0;
  // Offsets are fractions of the viewport, measured from the atlas pivot.
  // Keep the detail under the pointer in place, even beside the desktop dock.
  const anchor = (x, y) => {
    const box = canvas.getBoundingClientRect();
    const view = camera.view;
    return {
      x:(x - box.left + (view?.offsetX || 0)) / box.width - 0.5,
      y:(y - box.top + (view?.offsetY || 0)) / box.height - 0.5
    };
  };
  const zoom = (factor, before = {x:0, y:0}, after = before) => {
    const next = magnify(scale, factor);
    if (next === scale && (before === after || factor !== 1)) return;
    dx = (dx + before.x) * factor - after.x;
    dy = (dy + before.y) * factor - after.y;
    scale = next;
    changed();
  };
  const rotate = delta => {
    angle = (angle + delta) % (2 * Math.PI);
    changed();
  };
  const pinch = () => {
    const [a,b] = fingers.values();
    return {
      distance:Math.hypot(a.x - b.x, a.y - b.y),
      center:anchor((a.x + b.x) / 2, (a.y + b.y) / 2)
    };
  };
  controls.enableZoom = false;
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || !controls.enabled) return;
    event.preventDefault();
    const unit = [1, 16, canvas.clientHeight][event.deltaMode] || 1;
    zoom(Math.exp(-event.deltaY * unit * 0.0015), anchor(event.clientX, event.clientY));
  }, {passive:false});
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') fingers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  });
  canvas.addEventListener('pointermove', e => {
    const point = fingers.get(e.pointerId);
    if (!point) return;
    const before = fingers.size === 2 ? pinch() : null;
    point.x = e.clientX;
    point.y = e.clientY;
    if (before?.distance && controls.enabled) {
      const after = pinch();
      zoom(after.distance / before.distance, before.center, after.center);
    }
  });
  for (const type of ['pointercancel','pointerup','lostpointercapture']) {
    canvas.addEventListener(type, e => fingers.delete(e.pointerId));
  }
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','Τρισδιάστατη ανατομία. Πάνω και κάτω βέλος για περιστροφή, συν και πλην για μεγέθυνση ή σμίκρυνση, Home για επαναφορά.');
  canvas.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !controls.enabled) return;
    switch (e.key) {
      case 'ArrowUp': rotate(-Math.PI / 12); break;
      case 'ArrowDown': rotate(Math.PI / 12); break;
      case '+': case '=': zoom(1.2); break;
      case '-': zoom(1 / 1.2); break;
      case 'Home': document.getElementById('resetBtn').click(); break;
      default: return;
    }
    e.preventDefault();
  });
  return {
    eye,
    get active() { return angle !== 0 || scale !== 1 || dx !== 0 || dy !== 0; },
    get zoomed() { return scale > 1.01; },
    turn(pixels) { if (pixels) rotate(2 * Math.PI * pixels / Math.max(1, canvas.clientHeight)); },
    reset() { angle = 0; scale = 1; dx = 0; dy = 0; },
    update() {
      eye.copy(camera, false);
      if (scale !== 1 || dx || dy) {
        eye.zoom *= scale;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        const x = (camera.view?.offsetX || 0) + dx * w;
        const y = (camera.view?.offsetY || 0) + dy * h;
        if (w && h) eye.setViewOffset(w, h, x, y, w, h);
      }
      if (!angle) return;
      const frame = orbitFrame(controls.getAzimuthalAngle(), Math.PI / 2 - angle);
      const target = controls.target;
      eye.position.fromArray(frame.radial).multiplyScalar(camera.position.distanceTo(target)).add(target);
      eye.up.fromArray(frame.up);
      eye.lookAt(target);
    }
  };
}
