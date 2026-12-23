import { arteryMesh } from './artery-mesh.mjs?v=1';
import { magnify } from './orbit-frame.mjs?v=1';

const vertex = `
attribute vec3 point, normal, pigment;
uniform vec2 angles, scale;
varying vec3 tint;
vec3 turn(vec3 p) {
  vec2 c = cos(angles), s = sin(angles);
  vec3 q = vec3(c.x*p.x + s.x*p.z, p.y, c.x*p.z - s.x*p.x);
  return vec3(q.x, c.y*q.y - s.y*q.z, c.y*q.z + s.y*q.y);
}
void main() {
  vec3 q = turn(point);
  vec3 n = turn(normal);
  if(n.z < 0.0) n = -n;
  vec3 light = normalize(vec3(-0.4,0.65,0.8));
  float diffuse = max(0.0,dot(n,light));
  float gloss = pow(max(0.0,dot(n,normalize(light+vec3(0.,0.,1.)))),20.0);
  tint = pigment*(0.66 + 0.38*diffuse) + vec3(0.085*gloss);
  gl_Position = vec4(q.xy*scale, -q.z*0.3, 1.);
}`;
const fragment = `
precision mediump float;
varying vec3 tint;
void main() { gl_FragColor = vec4(tint,1.); }`;

function renderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  const mesh = arteryMesh();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  ['point', 'normal', 'pigment'].forEach((key, index) => {
    const loc = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 36, 12 * index);
  });
  const angles = gl.getUniformLocation(program, 'angles'), scale = gl.getUniformLocation(program, 'scale');
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.075, 0.145, 0.208, 1);
  return (yaw, pitch, zoom) => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(angles, yaw, pitch);
    const unit = Math.min(w / 2.4, h / 1.65) * zoom;
    gl.uniform2f(scale, unit / w, unit / h);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 9);
  };
}
function bind(root) {
  const canvas = root.querySelector('canvas');
  const controls = root.querySelector('.vessel-tools');
  const hint = root.querySelector('.vessel-hint');
  const draw = renderer(canvas);
  function fallback() {
    controls.hidden = canvas.hidden = true;
    hint.textContent = 'Η τρισδιάστατη προβολή δεν είναι διαθέσιμη. Δες το σχήμα παραπάνω.';
  }
  if (!draw) { fallback(); return; }
  canvas.addEventListener('webglcontextlost', fallback, { once: true });
  const start = () => ({ yaw: -0.42, pitch: 0.26, zoom: 1 });
  let view = start();
  const paint = () => draw(view.yaw, view.pitch, view.zoom);
  const actions = {
    ArrowLeft() { view.yaw -= 0.25; },
    ArrowRight() { view.yaw += 0.25; },
    ArrowUp() { view.pitch -= 0.25; },
    ArrowDown() { view.pitch += 0.25; },
    '+'() { view.zoom = magnify(view.zoom, 1.25); },
    '-'() { view.zoom = magnify(view.zoom, 0.8); },
    Home() { view = start(); }
  };
  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    actions[button.dataset.move]();
    paint();
  });
  canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || !Object.hasOwn(actions, event.key)) return;
    event.preventDefault();
    actions[event.key]();
    paint();
  });
  const pointers = new Map();
  function distance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });
  canvas.addEventListener('pointermove', event => {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    const before = pointers.size === 2 ? distance() : null;
    const dx = event.clientX - point.x, dy = event.clientY - point.y;
    point.x = event.clientX;
    point.y = event.clientY;
    if (before === null) {
      view.yaw += dx / 85;
      view.pitch += dy / 85;
    } else if (before > 0) view.zoom = magnify(view.zoom, distance() / before);
    paint();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => pointers.delete(event.pointerId));
  }
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || document.activeElement !== canvas) return;
    event.preventDefault();
    view.zoom = magnify(view.zoom, Math.exp(-Math.sign(event.deltaY) * 0.15));
    paint();
  }, { passive: false });
  new ResizeObserver(paint).observe(canvas);
  paint();
}

const root = document.querySelector('.vessel-demo');
if (root) {
  const html = document.documentElement;
  let ready = false;
  function mode() {
    root.hidden = html.hasAttribute('data-lite');
    if (root.hidden) root.open = false;
  }
  mode();
  new MutationObserver(mode).observe(html, { attributes: true, attributeFilter: ['data-lite'] });
  root.addEventListener('toggle', () => {
    if (root.open && !root.hidden && !ready) {
      ready = true;
      bind(root);
    }
  });
}
