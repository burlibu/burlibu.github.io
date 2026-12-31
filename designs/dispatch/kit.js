// Toy-plastic modelling kit: every model is a pile of rounded solids merged into
// one vertex-coloured geometry, so a whole city block costs a single draw call.
// The texture atlas holds the lettering; plain parts sample its white corner.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";

const cache = new Map();
const flat = (key, make) => {
  if (!cache.has(key)) {
    const g = make(), n = g.index ? g.toNonIndexed() : g;
    cache.set(key, { p: n.attributes.position.array, n: n.attributes.normal.array, uv: n.attributes.uv && n.attributes.uv.array });
  }
  return cache.get(key);
};
const colors = new Map();
const rgb = (hex) => {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex));
  return colors.get(hex);
};

const ATLAS = 2048, ROW = 64;
const atlas = document.createElement("canvas");
atlas.width = atlas.height = ATLAS;
const actx = atlas.getContext("2d");
actx.fillStyle = "#fff";
actx.fillRect(0, 0, ATLAS, ATLAS);
const slots = new Map();
let ax = 16, ay = 0;
export const texture = new THREE.CanvasTexture(atlas);
texture.colorSpace = THREE.SRGBColorSpace;
texture.anisotropy = 8;

// a strip of lettering in the atlas; returns its uv box and aspect ratio
export function lettering(text, ink, paper) {
  const key = [text, ink, paper].join("|");
  if (slots.has(key)) return slots.get(key);
  actx.font = `${ROW * 0.6}px "Bowlby One", Impact, sans-serif`;
  const w = Math.ceil(actx.measureText(text).width + ROW * 0.5);
  if (ax + w > ATLAS) (ax = 16), (ay += ROW);
  actx.fillStyle = paper;
  actx.fillRect(ax, ay, w, ROW);
  actx.fillStyle = ink;
  actx.textAlign = "center";
  actx.textBaseline = "middle";
  actx.fillText(text, ax + w / 2, ay + ROW * 0.54);
  const slot = { u0: (ax + 1) / ATLAS, u1: (ax + w - 1) / ATLAS, v0: 1 - (ay + ROW - 1) / ATLAS, v1: 1 - (ay + 1) / ATLAS, ratio: w / ROW };
  ax += w + 4;
  slots.set(key, slot);
  texture.needsUpdate = true;
  return slot;
}

const WHITE_UV = [4 / ATLAS, 1 - 4 / ATLAS];
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();

export class Kit {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.soot = 0; // 0 clean, 1 black: darkens whatever is added next
  }
  add(src, color, x, y, z, sx = 1, sy = 1, sz = 1, o = {}, slot) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(sx, sy, sz));
    N.getNormalMatrix(M);
    const a = M.elements, b = N.elements, c = rgb(color), k = 1 - this.soot * 0.8, { p, n, uv } = src;
    for (let i = 0; i < p.length; i += 3) {
      const X = p[i], Y = p[i + 1], Z = p[i + 2], nx = n[i], ny = n[i + 1], nz = n[i + 2];
      this.p.push(a[0] * X + a[4] * Y + a[8] * Z + a[12], a[1] * X + a[5] * Y + a[9] * Z + a[13], a[2] * X + a[6] * Y + a[10] * Z + a[14]);
      const u = b[0] * nx + b[3] * ny + b[6] * nz, v = b[1] * nx + b[4] * ny + b[7] * nz, w = b[2] * nx + b[5] * ny + b[8] * nz, l = Math.hypot(u, v, w) || 1;
      this.n.push(u / l, v / l, w / l);
      this.c.push(c.r * k, c.g * k, c.b * k);
      if (slot) {
        const j = (i / 3) * 2;
        this.uv.push(slot.u0 + uv[j] * (slot.u1 - slot.u0), slot.v0 + uv[j + 1] * (slot.v1 - slot.v0));
      } else this.uv.push(WHITE_UV[0], WHITE_UV[1]);
    }
    return this;
  }
  // solids stand on y: x and z are their centre
  box(x, y, z, w, h, d, color, o) {
    return this.add(flat("box", () => new THREE.BoxGeometry(1, 1, 1)), color, x, y + h / 2, z, w, h, d, o);
  }
  rbox(x, y, z, w, h, d, color, r = 0.8, o = {}) {
    r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    const seg = o.seg || 1;
    return this.add(flat(["r", w, h, d, r, seg].map((v) => (+v ? (+v).toFixed(2) : v)).join(), () => new RoundedBoxGeometry(w, h, d, seg, r)), color, x, y + h / 2, z, 1, 1, 1, o);
  }
  cyl(x, y, z, r, h, color, o = {}) {
    const top = o.top === undefined ? 1 : o.top, seg = o.seg || 12;
    return this.add(flat("c" + top + "," + seg, () => new THREE.CylinderGeometry(top, 1, 1, seg)), color, x, y + h / 2, z, r, h, r, o);
  }
  ball(x, y, z, r, color, o = {}) {
    return this.add(flat("s" + (o.seg || 8), () => new THREE.SphereGeometry(1, (o.seg || 8) + 2, o.seg || 8)), color, x, y, z, r, r * (o.flat || 1), r, o);
  }
  // a triangular prism along z: gabled roofs, sawtooth sheds
  prism(x, y, z, w, h, d, color, o = {}) {
    const lean = o.lean || 0;
    return this.add(flat("p" + lean, () => {
      const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(lean, 1)]);
      return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    }), color, x, y, z, w, h, d, o);
  }
  // lettering on a face: "z" and "x" are the two walls the camera sees, "top" the ground
  sign(text, x, y, z, h, side, ink, paper, maxW = 99) {
    const s = lettering(text, ink, paper);
    let w = h * s.ratio;
    if (w > maxW) (h *= maxW / w), (w = maxW);
    const o = side === "z" ? {} : side === "x" ? { ry: Math.PI / 2 } : side === "top" ? { rx: -Math.PI / 2 } : { rx: -Math.PI / 2, rz: Math.PI / 2 };
    return this.add(flat("plane", () => new THREE.PlaneGeometry(1, 1)), "#ffffff", x, y, z, w, h, 1, o, s);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
