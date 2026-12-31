// Modelling kit for the cel-shaded world: solids are baked into one vertex-coloured
// geometry per figure or island. A colour can be a [bottom, top] pair, which paints
// the solid with a vertical gradient. Solids stand on their base and turn around it.
import * as THREE from "three";

const cache = new Map();
const base = (key, make) => {
  if (!cache.has(key)) {
    const g = make(), n = g.index ? g.toNonIndexed() : g;
    n.computeBoundingBox();
    cache.set(key, { p: n.attributes.position.array, n: n.attributes.normal.array, y0: n.boundingBox.min.y, y1: n.boundingBox.max.y });
  }
  return cache.get(key);
};
const colors = new Map();
const rgb = (hex) => {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex));
  return colors.get(hex);
};
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();

export const noise = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export class Kit {
  // `lo` halves the triangles of round solids, for scenery
  constructor(lo) {
    this.lo = lo;
    this.p = [];
    this.n = [];
    this.c = [];
  }
  add(src, color, x, y, z, sx, sy, sz, r = [0, 0, 0]) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(r[0], r[1], r[2], "YXZ")), S.set(sx, sy, sz));
    N.getNormalMatrix(M);
    const a = M.elements, b = N.elements, { p, n, y0, y1 } = src;
    const lo = rgb(Array.isArray(color) ? color[0] : color), hi = rgb(Array.isArray(color) ? color[1] : color);
    for (let i = 0; i < p.length; i += 3) {
      const X = p[i], Y = p[i + 1], Z = p[i + 2], nx = n[i], ny = n[i + 1], nz = n[i + 2], t = (Y - y0) / (y1 - y0 || 1);
      this.p.push(a[0] * X + a[4] * Y + a[8] * Z + a[12], a[1] * X + a[5] * Y + a[9] * Z + a[13], a[2] * X + a[6] * Y + a[10] * Z + a[14]);
      const u = b[0] * nx + b[3] * ny + b[6] * nz, v = b[1] * nx + b[4] * ny + b[7] * nz, w = b[2] * nx + b[5] * ny + b[8] * nz, l = Math.hypot(u, v, w) || 1;
      this.n.push(u / l, v / l, w / l);
      this.c.push(lo.r + (hi.r - lo.r) * t, lo.g + (hi.g - lo.g) * t, lo.b + (hi.b - lo.b) * t);
    }
    return this;
  }
  ball(x, y, z, r, c, rot) {
    const [a, b, d] = Array.isArray(r) ? r : [r, r, r];
    return this.add(this.lo ? base("ball-", () => new THREE.SphereGeometry(1, 13, 9)) : base("ball", () => new THREE.SphereGeometry(1, 18, 13)), c, x, y, z, a, b, d, rot);
  }
  cone(x, y, z, r, h, c, rot, seg = 12) {
    return this.add(base("cone" + seg, () => new THREE.ConeGeometry(1, 1, seg).translate(0, 0.5, 0)), c, x, y, z, r, h, r, rot);
  }
  cyl(x, y, z, r, h, c, top = 1, rot, seg = 14) {
    return this.add(base("cyl" + top + "," + seg, () => new THREE.CylinderGeometry(top, 1, 1, seg).translate(0, 0.5, 0)), c, x, y, z, r, h, r, rot);
  }
  box(x, y, z, w, h, d, c, rot) {
    return this.add(base("box", () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), c, x, y, z, w, h, d, rot);
  }
  ring(x, y, z, r, t, c, rot) {
    return this.add(base("ring" + (t / r).toFixed(2), () => new THREE.TorusGeometry(1, t / r, 8, 28)), c, x, y, z, r, r, r, rot);
  }
  // a profile [[radius, height], ...] turned around the vertical axis
  lathe(x, y, z, pts, c, rot) {
    return this.add(base("l" + pts.join(), () => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 18)), c, x, y, z, 1, 1, 1, rot);
  }
  // a chipped boulder or crystal, flat-shaded
  rock(x, y, z, r, c, seed = 1, rot) {
    const [a, b, d] = Array.isArray(r) ? r : [r, r, r], k = Math.floor(noise(seed) * 6);
    return this.add(base("rock" + k, () => {
      const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const key = Math.round(p.getX(i) * 50) + Math.round(p.getY(i) * 50) * 7 + Math.round(p.getZ(i) * 50) * 13 + k * 31, f = 0.78 + noise(key) * 0.4;
        p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
      }
      g.computeVertexNormals();
      return g;
    }), c, x, y, z, a, b, d, rot);
  }
  crystal(x, y, z, r, h, c, rot) {
    return this.add(base("crystal", () => {
      const g = new THREE.CylinderGeometry(0.8, 0.55, 0.7, 6).translate(0, 0.35, 0).toNonIndexed(), t = new THREE.ConeGeometry(0.8, 0.3, 6).translate(0, 0.85, 0).toNonIndexed();
      const out = new THREE.BufferGeometry();
      out.setAttribute("position", new THREE.Float32BufferAttribute([...g.attributes.position.array, ...t.attributes.position.array], 3));
      out.computeVertexNormals();
      return out;
    }), c, x, y, z, r, h, r, rot);
  }
  // raw triangles with flat normals: islands and wings
  tris(points, color) {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < points.length; i += 3) {
      a.fromArray(points[i]);
      b.fromArray(points[i + 1]).sub(a);
      c.fromArray(points[i + 2]).sub(a);
      b.cross(c).normalize();
      for (let j = 0; j < 3; j++) {
        const col = rgb(typeof color === "function" ? color(points[i + j], i) : color);
        this.p.push(...points[i + j]);
        this.n.push(b.x, b.y, b.z);
        this.c.push(col.r, col.g, col.b);
      }
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}

// normals averaged over coincident points, so the ink outline doesn't split at the edges
export function outlineNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), out = new Float32Array(p.count * 3);
  const q = (v) => Math.round(v * 40) + 4096;
  const key = (i) => (q(p.getX(i)) * 8192 + q(p.getY(i))) * 8192 + q(p.getZ(i));
  for (let i = 0; i < p.count; i++) {
    const k = key(i), v = sum.get(k) || [0, 0, 0];
    v[0] += n.getX(i);
    v[1] += n.getY(i);
    v[2] += n.getZ(i);
    sum.set(k, v);
  }
  for (let i = 0; i < p.count; i++) {
    const v = sum.get(key(i)), l = Math.hypot(...v) || 1;
    out.set([v[0] / l, v[1] / l, v[2] / l], i * 3);
  }
  g.setAttribute("aOut", new THREE.BufferAttribute(out, 3));
  return g;
}
