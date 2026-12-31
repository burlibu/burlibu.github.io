// The 3D city: an orthographic isometric scene that mirrors the engine's state.
// World units are the engine's (x, y) laid on the ground as (x, z). `view` is the
// same pan and zoom the page keeps: screen = iso(world) * k + (x, y).
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/RoomEnvironment.js";
import { Kit, texture } from "./kit.js";
import * as T from "./models.js";

const ROAD = 14; // half width of the asphalt between two kerbs
const LANE = 8.6; // civilian cars keep right; fire trucks run down the middle
const C = Math.SQRT1_2, TILT = (43 * Math.PI) / 180, SIN = Math.sin(TILT), COS = Math.cos(TILT);
export const iso = (x, z, h = 0) => [(x - z) * C, (x + z) * C * SIN - h * COS];
// ground point (at height h) under an iso point
export const ground = (u, v, h = 0) => {
  const a = u / C, b = (v + h * COS) / (C * SIN);
  return [(a + b) / 2, (b - a) / 2];
};

export function createCity(canvas, D, { reduced }) {
  const WX = D.W * D.B, WZ = D.H * D.B;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 100, 5000);
  camera.position.set(COS * C, SIN, COS * C).multiplyScalar(2500);
  camera.lookAt(0, 0, 0);

  const sun = new THREE.DirectionalLight("#fff3dd", 2.6);
  sun.position.set(WX / 2 - 420, 900, WZ / 2 + 520);
  sun.target.position.set(WX / 2, 0, WZ / 2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(Math.min(4096, renderer.capabilities.maxTextureSize));
  Object.assign(sun.shadow.camera, { left: -640, right: 640, top: 480, bottom: -480, near: 100, far: 2200 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.5;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, new THREE.HemisphereLight("#dff1ff", "#c9b79a", 0.75));

  const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, map: texture, roughness: 0.34, metalness: 0 });
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, map: texture, roughness: 0.8, metalness: 0 });
  const mesh = (geo, mat = plastic, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  };

  // ---------- the board: asphalt, markings, kerbs, street furniture ----------
  let board = null, blocks = [], s = null;
  const isPark = (x, y) => D.PARKS.some(([a, b]) => a === x && b === y);
  const closed = (a, b) => D.CLOSED.some(([i, j, k, l]) => (D.nid(i, j) === a && D.nid(k, l) === b) || (D.nid(i, j) === b && D.nid(k, l) === a));

  function buildBoard() {
    const k = new Kit(), rim = 34;
    k.rbox(WX / 2, -14, WZ / 2, WX + rim * 2, 14, WZ + rim * 2, "#4b5160", 4, { seg: 3 });
    k.rbox(WX / 2, -20, WZ / 2, WX + rim * 2 + 6, 9, WZ + rim * 2 + 6, "#c98f56", 4, { seg: 3 });
    // outer pavement
    for (const [x, z, w, d] of [[WX / 2, -24, WX + 66, 18], [WX / 2, WZ + 24, WX + 66, 18], [-24, WZ / 2, 18, WZ + 30], [WX + 24, WZ / 2, 18, WZ + 30]]) k.rbox(x, 0, z, w, 1.2, d, "#ddd8cd", 0.4);
    for (let i = 0; i < 40; i++) {
      const t = (i + 0.5) / 40;
      T.tree(k, t * WX, 1.2, -26, i);
      if (i % 3 === 0) T.tree(k, t * WX, 1.2, WZ + 26, i, 0.7);
      if (i < 28) (T.tree(k, -26, 1.2, ((i + 0.5) / 28) * WZ, i + 1), i % 3 === 0 && T.tree(k, WX + 26, 1.2, ((i + 0.5) / 28) * WZ, i, 0.7));
    }
    // lane dashes and zebra crossings
    D.NEIGH.forEach((out, n) => out.forEach((m) => {
      if (m < n) return;
      const a = D.nodePoint(n), b = D.nodePoint(m), h = a.y === b.y;
      for (let t = 27; t < 76; t += 9) h ? k.box(a.x + t, 0, a.y, 5, 0.08, 0.9, "#f6f1e2") : k.box(a.x, 0, a.y + t, 0.9, 0.08, 5, "#f6f1e2");
      for (const t of [18.5, D.B - 18.5]) for (let i = -2; i <= 2; i++) h ? k.box(a.x + t, 0, a.y + i * 5, 5.4, 0.1, 2.7, "#ffffff") : k.box(a.x + i * 5, 0, a.y + t, 2.7, 0.1, 5.4, "#ffffff");
    }));
    // street names painted on the asphalt
    D.HSTREETS.forEach((n, j) => k.sign(n.toUpperCase(), ((j * 3) % 8) * D.B + D.B / 2, 0.14, j * D.B + LANE, 5, "top", "#ffffff", "#4b5160", 50));
    D.VSTREETS.forEach((n, i) => k.sign(n.toUpperCase(), i * D.B - LANE, 0.14, ((i * 2 + 1) % 7) * D.B + D.B / 2, 5, "side", "#ffffff", "#4b5160", 50));
    for (const n of s.hydrants) {
      const p = D.nodePoint(n);
      T.hydrant(k, p.x + 18, 1.2, p.y + 18);
    }
    D.NEIGH.forEach((out, n) => {
      const p = D.nodePoint(n);
      if (out.length === 4 && (p.x / D.B + p.y / D.B) % 2 === 0) T.trafficLight(k, p.x - 16, 1.2, p.y + 16);
    });
    return mesh(k.geometry(), matte);
  }

  // ---------- blocks: rebuilt when one of their buildings chars or falls ----------
  const soot = (l) => (l.state === "ruin" ? 9 : Math.floor((100 - l.integrity) / 20));
  function buildBlock(b) {
    const k = new Kit(), { x: bx, y: by } = b, x = bx * D.B, z = by * D.B, inner = D.B - 2 * ROAD;
    if (bx === D.HQ_BLOCK[0] && by === D.HQ_BLOCK[1]) T.station(k, x, z);
    else if (isPark(bx, by)) {
      if (isPark(bx - 1, by)) return null; // the double park is drawn by its left half
      T.park(k, x + ROAD, z + ROAD, (isPark(bx + 1, by) ? D.B : 0) + inner, inner, bx + by);
    } else {
      k.rbox(x + 50, 0, z + 50, inner, 1.2, inner, "#e4dfd4", 0.4);
      for (let i = 1; i < 9; i++) (k.box(x + ROAD + i * 8, 1.1, z + 50, 0.25, 0.14, inner - 1, "#cbc5b8"), k.box(x + 50, 1.1, z + ROAD + i * 8, inner - 1, 0.14, 0.25, "#cbc5b8"));
      for (const l of b.lots) {
        k.soot = l.state === "ruin" ? 0 : Math.min(0.75, soot(l) * 0.16);
        l.f.h = T.building(k, l, l.f);
        k.soot = 0;
      }
      if (b.lots.length > 1) {
        const v = bx * 5 + by * 3;
        T.tree(k, x + 50, 1.2, z + 83, v, 0.75);
        T.tree(k, x + 83, 1.2, z + 50, v + 1, 0.75);
        T.lamp(k, x + 83.5, 1.2, z + 83.5);
        k.rbox(x + 42, 1.2, z + 84, 2, 3.2, 2, v % 2 ? "#1d63d8" : "#17824c", 0.4);
        const shirts = ["#e8261c", "#3a86ea", "#f5b91d", "#8a5fd0", "#25a8a0"];
        for (let i = 0; i < 3; i++) T.person(k, x + 22 + ((v * 13 + i * 23) % 56), 1.2, z + 83.4, shirts[(v + i) % 5], ["#33415e", "#6b4a35"][i % 2]);
        T.person(k, x + 83.6, 1.2, z + 24 + ((v * 7) % 50), shirts[(v + 3) % 5], "#33415e");
      }
    }
    return mesh(k.geometry());
  }
  function refreshBlock(b) {
    if (b.mesh) (scene.remove(b.mesh), b.mesh.geometry.dispose());
    b.mesh = buildBlock(b);
    if (b.mesh) scene.add(b.mesh);
    b.key = b.lots.map(soot).join();
  }

  // ---------- fire trucks ----------
  const MODELS = { engine: T.engine(), ladder: T.ladderTruck(), quick: T.quick() };
  const FIREMAN = T.fireman();
  let trucks = [];
  function buildTruck(t) {
    const m = MODELS[t.type], g = new THREE.Group(), v = { g, dir: t.dir, lift: 0, yaw: 0, m };
    g.add(mesh(m.geo));
    v.lamp = new THREE.MeshStandardMaterial({ color: "#1e4fff", roughness: 0.2, emissive: "#2f6bff", emissiveIntensity: 0.3 });
    for (const [x, y, z, w, h, d] of m.lights) {
      const k = new Kit().rbox(0, 0, 0, w, h, d, "#ffffff", 0.5, { seg: 2 }), l = new THREE.Mesh(k.geometry(), v.lamp);
      l.position.set(x, y, z);
      g.add(l);
    }
    if (m.boom) {
      v.boom = new THREE.Group();
      v.boom.rotation.order = "YXZ";
      v.boom.position.set(...m.pivot);
      v.boom.add(mesh(m.boom));
      g.add(v.boom);
    }
    v.crew = [0, 1].map((i) => {
      const f = mesh(FIREMAN);
      f.visible = false;
      scene.add(f);
      return f;
    });
    scene.add(g);
    return v;
  }

  // ---------- civilian traffic: decoration only, the engine never sees it ----------
  const CARS = [T.car("#2f7de0"), T.car("#f5b91d", true), T.car("#17a05a"), T.car("#f4f5f7"), T.car("#ff8a1f"), T.car("#8a5fd0"), T.bus("#1d63d8"), T.car("#25a8c9")];
  let cars = [];
  function buildCars() {
    const r = D.rng(s.seed + 77), out = [], used = new Set();
    while (out.length < 40) {
      const n = Math.floor(r() * D.NEIGH.length), to = D.NEIGH[n][Math.floor(r() * D.NEIGH[n].length)], key = n + ":" + to;
      if (used.has(key)) continue;
      used.add(key);
      const m = mesh(CARS[out.length % CARS.length]);
      scene.add(m);
      out.push({ m, from: n, to, d: 26 + r() * 40, v: 18 + r() * 9, speed: 0, dir: null, wait: 0, r, half: out.length % CARS.length === 6 ? 13 : 7 });
    }
    return out;
  }
  const locks = new Map();
  function moveCars(dt) {
    const place = (c) => {
      const a = D.nodePoint(c.from), b = D.nodePoint(c.to), dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
      c.dx = dx;
      c.dy = dy;
      c.x = a.x + dx * c.d - dy * LANE;
      c.y = a.y + dy * c.d + dx * LANE;
    };
    for (const c of cars) if (c.x === undefined) place(c);
    for (const c of cars) {
      let go = true;
      // keep off the car or fire truck ahead
      for (const o of cars) {
        if (o === c || c.wait > 5) continue;
        const f = (o.x - c.x) * c.dx + (o.y - c.y) * c.dy, l = Math.abs((o.x - c.x) * c.dy) + Math.abs((o.y - c.y) * c.dx);
        if (f > 0 && f < c.half + o.half + 5 && l < 7) go = false;
      }
      for (const t of s.trucks) {
        if (t.state === "base" || t.state === "refill") continue;
        const f = (t.x - c.x) * c.dx + (t.y - c.y) * c.dy, l = Math.abs((t.x - c.x) * c.dy) + Math.abs((t.y - c.y) * c.dx);
        if (f > -4 && f < c.half + 24 && l < (t.route.length ? 7.5 : 12)) go = false;
      }
      // one car at a time through a crossing, and none while a truck is coming
      const toNode = D.B - c.d;
      if (toNode < 24 + c.half && toNode > 12 + c.half) {
        const p = D.nodePoint(c.to), held = locks.get(c.to);
        if ((held && held !== c && c.wait < 6) || s.trucks.some((t) => t.route.length && Math.hypot(t.x - p.x, t.y - p.y) < 46)) go = false;
        else locks.set(c.to, c);
      }
      c.speed += ((go ? c.v : 0) - c.speed) * Math.min(1, dt * 5);
      if (!go && c.speed < 0.5) c.speed = 0;
      c.wait = go ? 0 : c.wait + dt;
      c.d += c.speed * dt;
      if (c.d >= D.B) {
        const opts = D.NEIGH[c.to].filter((n) => n !== c.from && !s.trucks.some((t) => t.state === "engaged" && [n, c.to].includes(t.node) && !t.route.length));
        const list = opts.length ? opts : D.NEIGH[c.to].filter((n) => n !== c.from);
        c.left = c.to;
        const next = list[Math.floor(c.r() * list.length)];
        c.from = c.to;
        c.to = next;
        c.d -= D.B;
      }
      if (c.left !== undefined && c.d > 20 + c.half) {
        if (locks.get(c.left) === c) locks.delete(c.left);
        c.left = undefined;
      }
      place(c);
      // ease the pose, so a turn reads as a turn
      const dir = Math.atan2(c.dy, c.dx);
      if (c.dir === null) (c.dir = dir), (c.px = c.x), (c.py = c.y);
      const e = Math.min(1, dt * 6);
      c.dir += Math.atan2(Math.sin(dir - c.dir), Math.cos(dir - c.dir)) * e;
      c.px += (c.x - c.px) * e;
      c.py += (c.y - c.py) * e;
      c.m.position.set(c.px, 0, c.py);
      c.m.rotation.y = -c.dir;
    }
  }

  // ---------- fire, smoke, water, route markers: instanced and stateless ----------
  const pool = (geo, mat, n, cast) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.castShadow = cast;
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    return m;
  };
  const tongue = new THREE.LatheGeometry([[0, 0], [0.62, 0.06], [0.95, 0.3], [0.98, 0.55], [0.72, 1], [0.38, 1.5], [0.14, 1.95], [0, 2.2]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const ball = new THREE.IcosahedronGeometry(1, 2);
  const glow = (color, emissive, k) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: k, roughness: 0.4, envMapIntensity: 0.25 });
  const flames = pool(tongue, glow("#e63200", "#ff2a00", 0.42), 400, false);
  const cores = pool(tongue, glow("#ffb300", "#ff9a00", 0.4), 400, false);
  const smoke = pool(ball, new THREE.MeshStandardMaterial({ roughness: 0.7 }), 400, true);
  const water = pool(ball, new THREE.MeshStandardMaterial({ color: "#7fdcff", emissive: "#1aa7e8", emissiveIntensity: 0.35, roughness: 0.12 }), 700, false);
  const marks = pool(new THREE.BoxGeometry(5, 0.3, 2.2), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 900, false);
  const O = new THREE.Object3D(), tint = new THREE.Color();
  const put = (m, x, y, z, sx, sy = sx, sz = sx, ry = 0, color) => {
    if (m.count >= m.instanceMatrix.count) return;
    O.position.set(x, y, z);
    O.scale.set(sx, sy, sz);
    O.rotation.set(0, ry, 0);
    O.updateMatrix();
    m.setMatrixAt(m.count, O.matrix);
    if (color) m.setColorAt(m.count, tint.set(color));
    m.count++;
  };

  function drawFire(f, time) {
    const { cx, cz, w, h } = f.lot.f, p = f.hp / 100, big = w > 40 ? 1.5 : 1, n = 3 + Math.round(p * 6);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + f.id, r = i ? w * 0.36 * Math.sqrt(i / n) : 0;
      const k = (4 + p * 5) * big * (i ? 0.75 : 1.15) * (0.9 + 0.14 * Math.sin(time * 8 + i * 1.7));
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = 1.2 + h;
      put(flames, x, y, z, k, k * (1 + 0.16 * Math.sin(time * 11 + i * 2.3)));
      put(cores, x + k * 0.5, y - 0.4, z + k * 0.5, k * 0.56, k * (0.6 + 0.1 * Math.sin(time * 13 + i)));
    }
    // tongues out of the two walls in sight
    for (let i = 0; i < Math.round(p * 7); i++) {
      const a = (((i * 37 + f.id * 11) % 100) / 100 - 0.5) * w * 0.75, y = 4 + ((i * 53 + f.id * 7) % 100) / 100 * h * 0.6, k = (1.8 + p * 1.7) * (0.9 + 0.15 * Math.sin(time * 10 + i * 3));
      const x = i % 2 ? cx + a : cx + w / 2 + 1, z = i % 2 ? cz + w / 2 + 1 : cz + a;
      put(flames, x, y, z, k);
      put(cores, x + k * 0.5, y - 0.2, z + k * 0.5, k * 0.55);
    }
    for (let i = 0; i < 5 + f.level * 3; i++) {
      const ph = (time * 0.16 + i * 0.618) % 1, k = (2.4 + p * 5) * big * Math.sin(Math.min(1, ph * 1.5 + 0.2) * Math.PI * 0.62) * (ph > 0.8 ? (1 - ph) * 5 : 1);
      put(smoke, cx + ph * 16 + Math.sin(i * 4) * 5, 10 + h + p * 9 + ph * (36 + p * 34), cz - ph * 14 + Math.cos(i * 5) * 5, k, k, k, 0, f.lot.kind === "ind" ? (i % 2 ? "#5d6350" : "#7f8a5a") : i % 2 ? "#5b6069" : "#8a9099");
    }
  }

  const nozzle = new THREE.Vector3();
  function drawTruck(t, v, alpha, dt, time, k, hot) {
    const x = t.px + (t.x - t.px) * alpha, z = t.py + (t.y - t.py) * alpha, home = !t.route.length && (t.state === "base" || t.state === "refill");
    // parked at the station the trucks face the street; seen from afar they grow a little
    const want = home ? Math.PI / 2 : t.dir, size = Math.min(1.35, Math.max(1, 1.25 / k)), e = Math.min(1, dt * 7);
    v.dir += Math.atan2(Math.sin(want - v.dir), Math.cos(want - v.dir)) * (dt ? e : 1);
    v.g.position.set(x, home ? 1.3 : 0, home ? z - 2 : z);
    v.g.rotation.y = -v.dir;
    v.g.scale.setScalar(home ? Math.min(size, 1.25) : size);
    const busy = t.state === "enroute" || t.state === "engaged";
    v.lamp.emissiveIntensity = busy ? (Math.floor(time * 7 + t.id) % 2 ? 3.2 : 0.4) : hot ? 1.6 : 0.3;
    const f = D.fireById(s, t.fire), on = t.state === "engaged" && f;
    if (v.boom) {
      const goal = on ? 0.95 : 0;
      v.lift += (goal - v.lift) * (dt ? Math.min(1, dt * 2) : 1);
      if (on) v.aim = Math.atan2(f.lot.f.cz - z, f.lot.f.cx - x);
      v.boom.rotation.y = v.lift > 0.02 && v.aim !== undefined ? -(v.aim - v.dir) * Math.min(1, v.lift * 2) : 0;
      v.boom.rotation.z = 0.06 + v.lift;
    }
    v.crew.forEach((c, i) => {
      c.visible = !!on;
      if (!on) return;
      const side = f.lot.f.cz > z ? 1 : -1;
      c.position.set(x + (i ? -8 : 6), 0, z + side * (8.5 + i) * size);
      c.rotation.y = -Math.atan2(f.lot.f.cz - c.position.z, f.lot.f.cx - c.position.x);
      c.scale.setScalar(1.15);
    });
    if (!t.spraying || !f) return;
    v.g.updateMatrixWorld(true);
    if (v.boom) v.boom.localToWorld(nozzle.set(v.m.reach, 2, 0));
    else v.g.localToWorld(nozzle.set(v.m.lights[0][0] - 3, 11, 0));
    const b = f.lot.f, tx = b.cx, tz = b.cz, ty = 3 + b.h, n = 46, arc = v.boom ? 7 : 16 + b.h * 0.25;
    for (let i = 0; i < n; i++) {
      const p = (i / n + time * 0.9) % 1, r = 0.75 + p * 1.1, w = p * 1.6;
      put(water, nozzle.x + (tx - nozzle.x) * p + Math.sin(i * 7) * w, nozzle.y + (ty - nozzle.y) * p + 4 * arc * p * (1 - p) + Math.cos(i * 5) * w * 0.5, nozzle.z + (tz - nozzle.z) * p + Math.cos(i * 9) * w, r);
    }
    for (let i = 0; i < 12; i++) {
      const p = (time * 1.6 + i / 12) % 1, a = i * 2.4;
      put(water, tx + Math.cos(a) * p * 9, ty + Math.sin(p * Math.PI) * 5, tz + Math.sin(a) * p * 9, 1.1 * (1 - p) + 0.2);
    }
  }

  // moving dashes along what is left of a truck's route
  function drawRoute(t, color, time, strong) {
    let px = t.x, pz = t.y, off = 14 - ((time * 14) % 11);
    for (const p of t.route) {
      const len = Math.hypot(p.x - px, p.y - pz), ux = (p.x - px) / (len || 1), uz = (p.y - pz) / (len || 1);
      let d = off;
      for (; d < len; d += 11) put(marks, px + ux * d, 0.25, pz + uz * d, strong ? 1.25 : 1, 1, strong ? 1.4 : 1, -Math.atan2(uz, ux), color);
      off = d - len;
      px = p.x;
      pz = p.y;
    }
  }

  // ---------- public ----------
  let last = 0;
  return {
    setGame(state) {
      for (const b of blocks) if (b.mesh) (scene.remove(b.mesh), b.mesh.geometry.dispose());
      for (const v of trucks) scene.remove(v.g, ...v.crew);
      for (const c of cars) scene.remove(c.m);
      if (board) (scene.remove(board), board.geometry.dispose());
      s = state;
      locks.clear();
      for (const l of s.lots) l.f = T.footprint(l);
      scene.add((board = buildBoard()));
      blocks = [];
      for (let y = 0; y < D.H; y++) for (let x = 0; x < D.W; x++) blocks.push({ x, y, lots: s.lots.filter((l) => l.bx === x && l.by === y) });
      blocks.forEach(refreshBlock);
      trucks = s.trucks.map(buildTruck);
      cars = buildCars();
      moveCars(0);
    },
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    },
    draw({ view, w, h, now, alpha, speed, hot, colors }) {
      const time = reduced ? 0 : now / 1000, real = Math.min(0.1, last ? (now - last) / 1000 : 0), dt = real * Math.min(2, speed);
      last = now;
      if (dt && !reduced) moveCars(dt);
      for (const b of blocks) if (b.lots.length && b.lots.map(soot).join() !== b.key) refreshBlock(b);
      for (const m of [flames, cores, smoke, water, marks]) m.count = 0;
      for (const t of s.trucks) if (t.route.length) drawRoute(t, colors[t.type], time, hot === t.id);
      s.trucks.forEach((t, i) => drawTruck(t, trucks[i], alpha, reduced ? 0 : dt, time, view.k, hot === t.id));
      for (const f of s.fires) drawFire(f, time);
      for (const m of [flames, cores, smoke, water, marks]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
      camera.left = -view.x / view.k;
      camera.right = (w - view.x) / view.k;
      camera.top = view.y / view.k;
      camera.bottom = (view.y - h) / view.k;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    // a picture of each fire truck, for the console and the call card
    portraits() {
      const set = new THREE.Scene(), out = {}, cam = new THREE.OrthographicCamera(-16.5, 16.5, 10, -10, 1, 400);
      const key = sun.clone();
      key.castShadow = false;
      key.position.set(-60, 120, 90);
      key.target.position.set(0, 0, 0);
      set.environment = scene.environment;
      set.environmentIntensity = 0.55;
      set.add(key, key.target, new THREE.HemisphereLight("#ffffff", "#c9b79a", 0.8));
      cam.position.set(100, 78, 100);
      cam.lookAt(0, 5, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(330, 200, false);
      for (const type in MODELS) {
        const v = buildTruck({ type, dir: 0, id: 0 });
        v.g.rotation.y = -2.05;
        if (v.boom) v.boom.rotation.z = 0.06;
        set.add(v.g);
        renderer.render(set, cam);
        out[type] = canvas.toDataURL();
        set.remove(v.g);
        scene.remove(...v.crew);
      }
      return out;
    },
  };
}
