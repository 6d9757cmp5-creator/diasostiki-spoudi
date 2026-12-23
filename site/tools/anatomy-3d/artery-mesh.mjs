// Schematic longitudinal cutaway. Coordinates have no clinical units.
export function arteryMesh() {
  const vertices = [];
  const rings = 80, arcs = 48;
  const wall = [0.76, 0.22, 0.24], lining = [0.95, 0.46, 0.4];
  const cut = [1, 0.67, 0.59], plaque = [1, 0.74, 0.24];
  function section(i, j) {
    const x = 4 * (i / rings - 0.5);
    const angle = Math.PI * (1 + j / arcs);
    const outer = 0.86;
    const healthy = 0.64;
    const thickness = 0.42 * Math.exp(-3.3 * x * x) * (0.65 + 0.35 * Math.cos(angle));
    const radius = healthy - thickness;
    const point = r => [x, r * Math.cos(angle), r * Math.sin(angle)];
    return [point(outer), point(healthy), point(radius)];
  }
  function triangle(a, b, c, color) {
    const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
    const n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
    const length = Math.hypot(...n);
    if (length < 1e-8) return;
    const normal = n.map(value => value / length);
    for (const p of [a, b, c]) vertices.push(...p, ...normal, ...color);
  }
  function quad(a, b, c, d, color) {
    triangle(a, b, c, color);
    triangle(a, c, d, color);
  }
  function rim(a, b) {
    quad(a[0], b[0], b[1], a[1], cut);
    quad(a[1], b[1], b[2], a[2], plaque);
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < arcs; j++) {
      const a = section(i, j), b = section(i + 1, j), c = section(i + 1, j + 1), d = section(i, j + 1);
      quad(a[0], b[0], c[0], d[0], wall);
      quad(a[2], d[2], c[2], b[2], lining);
      if (!j) rim(a, b);
      if (j === arcs - 1) rim(d, c);
      if (!i) rim(a, d);
      if (i === rings - 1) rim(b, c);
    }
  }
  return new Float32Array(vertices);
}
