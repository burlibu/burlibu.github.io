// The toys: vehicles, people, trees and every kind of building, all built from
// kit.js solids. Vehicles point along +x; buildings show their +x and +z walls.
import { Kit } from "./kit.js";

const GLASS = "#7fd0ee", GLASS2 = "#4aa9d8", TYRE = "#23262e", STEEL = "#aab3bf", DARK = "#3a414e", WHITE = "#fbfaf5";
const RED = "#e8261c", BLUE = "#1d63d8";

// ---------- vehicles ----------
function wheel(k, x, z, r) {
  const s = Math.sign(z);
  k.cyl(x, r - 0.9, z, r, 1.8, TYRE, { rx: Math.PI / 2, seg: 18 });
  k.cyl(x, r - 0.3, z + s * 0.8, r * 0.58, 0.6, "#dfe4ea", { rx: Math.PI / 2, seg: 14 });
  k.cyl(x, r - 0.3, z + s * 1.1, r * 0.2, 0.6, STEEL, { rx: Math.PI / 2, seg: 8 });
}
const arch = (k, x, z, r, color) => k.cyl(x, r - 0.7, z * 0.94, r * 1.32, 1.4, color, { rx: Math.PI / 2, seg: 18 });

// flat ladder with two rails, rungs and the zigzag bracing; starts at x0 and runs along +x
function ladder(k, x0, y, len, w, color) {
  for (const s of [-1, 1]) {
    k.box(x0 + len / 2, y, (s * w) / 2, len, 0.45, 0.45, color);
    k.box(x0 + len / 2, y + 1.5, (s * w) / 2, len, 0.4, 0.4, color);
    const n = Math.round(len / 2);
    for (let i = 0; i < n; i++) k.box(x0 + (i + 0.5) * (len / n), y + 0.75, (s * w) / 2, 2.4, 0.3, 0.3, color, { rz: i % 2 ? 0.7 : -0.7 });
  }
  for (let x = x0 + 0.6; x < x0 + len; x += 1.6) k.box(x, y, 0, 0.4, 0.4, w, color);
}

function fireCab(k, x, len, h, w) {
  k.rbox(x, 1.6, 0, len, h, w, RED, 1.1, { seg: 3 });
  k.rbox(x + len / 2 - 0.2, h * 0.52, 0, 0.8, h * 0.42, w - 1.4, GLASS, 0.35, { seg: 2 }); // windscreen
  for (const s of [-1, 1]) {
    k.rbox(x + len * 0.2, h * 0.54, (s * w) / 2, len * 0.36, h * 0.38, 0.5, GLASS2, 0.24);
    k.rbox(x - len * 0.24, h * 0.54, (s * w) / 2, len * 0.36, h * 0.38, 0.5, GLASS2, 0.24);
    k.box(x, h * 0.42, (s * w) / 2, 1.2, 0.35, 0.5, DARK);
    k.rbox(x + len / 2 + 0.5, h * 0.55, s * (w / 2 + 0.5), 0.6, 2, 0.6, TYRE, 0.25);
    k.rbox(x + len / 2 + 0.1, 2.6, s * (w / 2 - 1.4), 0.7, 1.1, 1.6, "#fff3b0", 0.3); // headlights
  }
  k.rbox(x + len / 2 + 0.2, 1, 0, 1.6, 1.5, w + 0.4, WHITE, 0.5, { seg: 2 });
  k.box(x + len / 2 + 0.15, 3.9, 0, 0.4, 0.9, w * 0.5, STEEL);
}
function shutters(k, x, y, w, h, z) {
  for (const s of [-1, 1]) {
    k.box(x, y, s * z, w, h, 0.4, "#8e98a5");
    for (let i = 0; i < 5; i++) k.box(x, y + 0.2 + (i * h) / 5, s * z, w - 0.3, h / 5 - 0.35, 0.75, "#c9d0d8");
  }
}

export function engine() {
  const k = new Kit();
  k.box(-0.5, 1.4, 0, 23, 1.4, 7.4, DARK);
  fireCab(k, 7.6, 7.6, 8.2, 9);
  k.rbox(-4.2, 1.8, 0, 15.6, 7.6, 9, RED, 0.8, { seg: 2 });
  k.box(-4.2, 3.3, 0, 15.7, 0.9, 9.15, "#ffd21f");
  k.box(-4.2, 9.2, 0, 14.6, 0.5, 8, "#c81c14");
  shutters(k, -1, 4.6, 5, 4.2, 4.5);
  shutters(k, -7.4, 4.6, 5, 4.2, 4.5);
  ladder(k, -11, 10.1, 14.5, 2.6, "#d7dde4");
  k.cyl(-6, 9.6, 3, 1.1, 2.6, "#ffd21f", { rz: Math.PI / 2, seg: 14 });
  k.rbox(-12.1, 1.2, 0, 1, 1.4, 9.2, WHITE, 0.4);
  k.box(-12.05, 4, 0, 0.4, 3.6, 5, STEEL);
  for (const s of [-1, 1]) {
    for (const x of [7.8, -7]) (arch(k, x, s * 4.5, 2.2, WHITE), wheel(k, x, s * 4.4, 2.2));
    k.rbox(-12.05, 3, s * 3.7, 0.5, 1.4, 0.9, "#ff8a1f", 0.2);
  }
  return { geo: k.geometry(), lights: [[7.8, 10, 0, 1.8, 1.3, 6.6]] };
}

export function ladderTruck() {
  const k = new Kit();
  k.box(-0.5, 1.4, 0, 26, 1.4, 7.4, DARK);
  fireCab(k, 9.4, 7.4, 7.8, 9);
  k.rbox(3.2, 1.8, 0, 4.4, 7.6, 9, RED, 0.7, { seg: 2 });
  shutters(k, 3.2, 3.2, 3.2, 5, 4.5);
  k.rbox(-6.2, 1.8, 0, 14.8, 3.6, 9, RED, 0.7, { seg: 2 });
  k.box(-6.2, 4.1, 0, 14.9, 0.7, 9.15, "#ffd21f");
  k.box(-6.2, 5.4, 0, 14.2, 0.35, 8.2, "#c9d0d8");
  shutters(k, -10.4, 2.2, 3.6, 2.4, 4.5);
  k.cyl(-8, 5.6, 0, 3.2, 1.1, RED, { seg: 20 }); // turntable
  k.cyl(-8, 6.5, 0, 2.4, 0.7, STEEL, { seg: 20 });
  k.rbox(-13.7, 1.2, 0, 1, 1.5, 9.2, WHITE, 0.4);
  for (const s of [-1, 1]) {
    for (const x of [9.6, -8.6]) (arch(k, x, s * 4.5, 2.2, WHITE), wheel(k, x, s * 4.4, 2.2));
    k.box(-13.2, 5.2, s * 3, 0.45, 3.4, 0.45, STEEL);
    k.rbox(-0.6, 1.2, s * 4.7, 1.6, 1.4, 0.8, "#ffd21f", 0.3); // outrigger
  }
  // the boom, pivoting on the turntable
  const b = new Kit();
  b.rbox(0, -1.4, 0, 4, 3, 4.4, RED, 0.7, { seg: 2 });
  b.cyl(0.4, -1.1, 2.5, 1.6, 0.6, RED, { rx: Math.PI / 2, seg: 16 });
  ladder(b, -3, 1.4, 25, 3.4, "#b9c1cb");
  ladder(b, 2, 2.2, 22, 2.3, "#dde2e8");
  b.rbox(23.6, 1.2, 0, 2.4, 1.6, 4, RED, 0.4);
  return { geo: k.geometry(), boom: b.geometry(), pivot: [-8, 8.2, 0], reach: 24, lights: [[9.2, 9.6, 2.6, 1.8, 1.7, 1.8], [9.2, 9.6, -2.6, 1.8, 1.7, 1.8]] };
}

export function quick() {
  const k = new Kit();
  k.box(0, 1.3, 0, 16, 1.2, 6.4, DARK);
  k.rbox(0, 1.7, 0, 18, 3.4, 8, RED, 1, { seg: 3 });
  k.rbox(1.4, 4.4, 0, 8, 3.8, 7.2, RED, 1.1, { seg: 3 });
  k.rbox(5.2, 4.9, 0, 0.8, 2.5, 6, GLASS, 0.35, { rz: 0.16, seg: 2 });
  for (const s of [-1, 1]) {
    k.rbox(3.1, 5, s * 3.6, 2.9, 2.2, 0.5, GLASS2, 0.24);
    k.rbox(-0.4, 5, s * 3.6, 2.9, 2.2, 0.5, GLASS2, 0.24);
    k.box(-0.2, 2.9, s * 4, 17, 0.8, 0.4, WHITE);
    k.rbox(9, 2.8, s * 2.8, 0.5, 1, 1.4, "#fff3b0", 0.24);
    for (const x of [5.4, -5.4]) (arch(k, x, s * 4, 2, "#c81c14"), wheel(k, x, s * 3.9, 2));
  }
  k.rbox(-5.8, 5, 0, 6.2, 2.6, 7.2, WHITE, 0.6, { seg: 2 }); // equipment box
  shutters(k, -5.8, 5.3, 4.4, 1.7, 3.6);
  k.cyl(-5.8, 7.5, 0, 1.3, 3.4, "#ffd21f", { rx: Math.PI / 2, seg: 14 });
  k.rbox(9, 1.2, 0, 1, 1.4, 8.2, WHITE, 0.4);
  return { geo: k.geometry(), lights: [[1.8, 8.1, 0, 1.6, 1.1, 5]] };
}

export function car(color, taxi) {
  const k = new Kit();
  k.rbox(0, 1.1, 0, 13, 2.7, 6, color, 1.1, { seg: 3 });
  k.rbox(-0.7, 3.2, 0, 7, 2.5, 5.2, color, 1, { seg: 3 });
  k.rbox(2.6, 3.5, 0, 0.6, 1.7, 4.3, GLASS, 0.28, { rz: 0.35 });
  k.rbox(-4, 3.5, 0, 0.6, 1.7, 4.3, GLASS2, 0.28, { rz: -0.3 });
  for (const s of [-1, 1]) {
    k.rbox(0.8, 3.5, s * 2.6, 2.4, 1.5, 0.4, GLASS2, 0.18);
    k.rbox(-2.1, 3.5, s * 2.6, 2.4, 1.5, 0.4, GLASS2, 0.18);
    k.rbox(6.4, 2.1, s * 2, 0.4, 0.9, 1.2, "#fff3b0", 0.18);
    k.rbox(-6.4, 2.1, s * 2, 0.4, 0.9, 1.2, "#c81c14", 0.18);
    for (const x of [3.8, -3.8]) wheel(k, x, s * 2.7, 1.6);
  }
  k.rbox(6.4, 1, 0, 0.7, 0.8, 5.4, "#e6e9ee", 0.3);
  if (taxi) (k.rbox(-0.7, 5.6, 0, 1.4, 1, 2.8, WHITE, 0.3), k.box(0, 2, 0, 9, 0.5, 6.15, TYRE));
  return k.geometry();
}

export function bus(color) {
  const k = new Kit();
  k.rbox(0, 1.3, 0, 25, 9, 7, WHITE, 1, { seg: 3 });
  k.box(0, 2, 0, 25.1, 2, 7.1, color);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) k.rbox(-9.6 + i * 3.7, 5.2, s * 3.45, 3.1, 3, 0.4, GLASS2, 0.18);
    for (const x of [7.6, -7.6]) wheel(k, x, s * 3.1, 1.9);
    k.rbox(12.4, 2.4, s * 2.3, 0.4, 1, 1.3, "#fff3b0", 0.18);
  }
  k.rbox(12.35, 4.8, 0, 0.5, 3.9, 6, GLASS, 0.2);
  k.sign("7 STAZIONE", 12.68, 9.3, 0, 1.3, "x", "#ffd21f", "#20242e", 5.4);
  k.rbox(-3, 10.2, 0, 6, 1, 4, "#d5dbe2", 0.4);
  k.rbox(6, 10.2, 0, 3.4, 0.8, 3.4, "#d5dbe2", 0.3);
  return k.geometry();
}

export function person(k, x, y, z, shirt, trousers, hat) {
  k.rbox(x, y, z - 0.45, 0.75, 1.9, 0.75, trousers, 0.25);
  k.rbox(x, y, z + 0.45, 0.75, 1.9, 0.75, trousers, 0.25);
  k.rbox(x, y + 1.7, z, 1.2, 2.2, 2, shirt, 0.45);
  k.rbox(x + 0.2, y + 1.9, z - 1.25, 0.65, 1.7, 0.6, shirt, 0.25);
  k.rbox(x + 0.2, y + 1.9, z + 1.25, 0.65, 1.7, 0.6, shirt, 0.25);
  k.ball(x, y + 4.8, z, 0.95, "#f2c79c");
  if (hat) (k.ball(x, y + 5.2, z, 1.1, hat, { flat: 0.75 }), k.cyl(x, y + 4.95, z, 1.45, 0.25, hat));
  else k.ball(x - 0.15, y + 5.15, z, 0.95, "#4a2f22", { flat: 0.8 });
}
export function fireman() {
  const k = new Kit();
  person(k, 0, 0, 0, "#2b3242", "#2b3242", "#ffd21f");
  k.box(0, 2.5, 0, 1.3, 0.35, 2.1, "#ffe45c");
  return k.geometry();
}

// ---------- street furniture ----------
const GREENS = ["#3f9e35", "#58b63f", "#2f8a3c"];
export function tree(k, x, y, z, i, s = 1) {
  const g = GREENS[i % 3];
  k.cyl(x, y, z, 0.7 * s, 3 * s, "#8a5a33", { seg: 8 });
  if (i % 2) {
    for (const [r, h] of [[3.5, 2.4], [2.8, 5.2], [1.9, 7.8]]) k.cyl(x, y + h * s, z, r * s, 3.9 * s, g, { top: 0.25, seg: 9 });
  } else {
    k.ball(x, y + 5.4 * s, z, 3.3 * s, g, { seg: 7 });
    k.ball(x + 1.4 * s, y + 7.4 * s, z - 0.6 * s, 2.2 * s, g, { seg: 6 });
    k.ball(x - 1.5 * s, y + 6.8 * s, z + 0.9 * s, 2 * s, g, { seg: 6 });
  }
}
const bush = (k, x, y, z, w, d) => k.rbox(x, y, z, w, 2.2, d, "#4aa83a", 0.8);
export function lamp(k, x, y, z) {
  k.cyl(x, y, z, 0.9, 0.9, DARK, { seg: 8 });
  k.cyl(x, y, z, 0.32, 9.5, DARK, { seg: 6 });
  k.ball(x, y + 10.2, z, 1.2, "#fff6cf", { seg: 7 });
}
export function trafficLight(k, x, y, z) {
  k.cyl(x, y, z, 0.35, 9, DARK, { seg: 6 });
  k.rbox(x, y + 7.4, z, 1.7, 4.6, 1.7, "#2a2f3a", 0.4);
  [["#ff4030", 11], ["#ffc21f", 9.7], ["#39d353", 8.4]].forEach(([c, h]) => (k.ball(x + 0.8, y + h, z, 0.5, c, { seg: 5 }), k.ball(x, y + h, z + 0.8, 0.5, c, { seg: 5 })));
}
export function hydrant(k, x, y, z) {
  k.cyl(x, y, z, 2.3, 0.5, "#1fb6e8", { seg: 16 });
  k.cyl(x, y + 0.4, z, 1.35, 3.6, "#e8261c");
  k.cyl(x, y + 2, z, 1.65, 0.6, "#ffd21f");
  k.ball(x, y + 4.2, z, 1.35, "#e8261c");
  k.cyl(x, y + 5.2, z, 0.45, 0.8, "#ffd21f", { seg: 6 });
  k.cyl(x, y + 1.9, z, 0.7, 4, "#ffd21f", { rx: Math.PI / 2, seg: 8 });
  k.cyl(x, y + 1.9, z, 0.7, 4, "#ffd21f", { rz: Math.PI / 2, seg: 8 });
}

// ---------- buildings ----------
// draws on one of the two visible walls: a runs left to right as seen, out is away from the wall
const wall = (k, side, cx, cz, half) => ({
  rbox: (a, y, out, w, h, d, c, r = 0.25) => (side === "z" ? k.rbox(cx + a, y, cz + half + out, w, h, d, c, r) : k.rbox(cx + half + out, y, cz - a, d, h, w, c, r)),
  box: (a, y, out, w, h, d, c, tilt = 0) =>
    side === "z" ? k.box(cx + a, y, cz + half + out, w, h, d, c, { rx: tilt }) : k.box(cx + half + out, y, cz - a, d, h, w, c, { rz: -tilt }),
  sign: (text, a, y, out, h, ink, paper, maxW) => (side === "z" ? k.sign(text, cx + a, y, cz + half + out, h, "z", ink, paper, maxW) : k.sign(text, cx + half + out, y, cz - a, h, "x", ink, paper, maxW)),
});
function windowAt(w, a, y, ww, wh, frame = WHITE) {
  w.box(a, y - 0.4, 0.15, ww + 0.9, wh + 0.8, 0.5, frame);
  w.box(a, y, 0.3, ww, wh, 0.5, GLASS2);
  w.box(a - ww * 0.2, y + wh * 0.45, 0.36, ww * 0.34, wh * 0.45, 0.5, "#b8e9f8");
}
function awning(w, y, width, color) {
  const n = 8, s = width / n;
  for (let i = 0; i < n; i++) {
    const a = -width / 2 + (i + 0.5) * s, c = i % 2 ? WHITE : color;
    w.box(a, y, 1.9, s, 0.5, 4.6, c, 0.5);
    w.box(a, y - 1.9, 3.75, s, 1.2, 0.4, c);
  }
}
function roof(k, cx, cz, y, w, trim, i) {
  const t = 1.3, h = 1.9;
  k.box(cx, y - 0.1, cz, w - 0.6, 0.4, w - 0.6, i % 3 === 1 ? "#6d4a39" : "#5a616e");
  for (const s of [-1, 1]) (k.box(cx + (s * (w - t)) / 2 + s * 0.4, y - 0.6, cz, t, h + 0.6, w + 0.8, trim), k.box(cx, y - 0.6, cz + (s * (w - t)) / 2 + s * 0.4, w - t, h + 0.6, t, trim));
}
function airUnit(k, x, y, z) {
  k.rbox(x, y, z, 5.4, 3, 5, "#dfe3e8", 0.5);
  k.cyl(x, y + 3, z, 1.9, 0.25, "#7d8693", { seg: 14 });
  k.box(x, y + 3.2, z, 3.4, 0.15, 0.5, "#c3c9d1");
  k.box(x, y + 3.2, z, 0.5, 0.15, 3.4, "#c3c9d1");
}

const SHOPS = [
  ["LIBRI", "#17824c", "#0f6238", RED], ["CAFFÈ", "#a65a32", "#7d3f21", RED], ["BANCA", "#eddcb8", "#1f4e9c", BLUE],
  ["PIZZERIA", "#dd3a2a", "#8f1f17", "#1f9a4c"], ["FARMACIA", "#1f63c4", "#164a94", "#1f9a4c"], ["ALIMENTARI", "#f5b91d", "#c98a0c", "#1f9a4c"],
  ["GELATO", "#ff8fb0", "#e0648c", "#25a8c9"], ["FIORI", "#8a5fd0", "#6a43ac", "#ff7ab0"], ["FORNO", "#f08a2c", "#c4661a", "#a65a32"],
  ["SCARPE", "#25a8a0", "#17807a", "#f5b91d"], ["CINEMA", "#c9304f", "#8f1c36", "#f5b91d"], ["GIOCHI", "#3a86ea", "#2563b8", RED],
];
const HOUSES = [["#f7d774", "#d8472f"], ["#8fd0c4", "#8a4b32"], ["#f4a582", "#3f6fb5"], ["#dfe8f2", "#c43c2e"], ["#b6dd86", "#a65a32"], ["#f3c3d3", "#6c5bb0"]];

function shop(k, cx, cz, id, floors) {
  const [name, color, trim, shade] = SHOPS[(id * 5) % SHOPS.length], w = 27, fh = 8.6, h = floors * fh + 1.5, y0 = 1.2;
  k.rbox(cx, y0, cz, w, h, w, color, 0.7);
  for (const side of ["z", "x"]) {
    const f = wall(k, side, cx, cz, w / 2), main = side === "z" || id % 3 === 0;
    if (main) {
      f.rbox(-3.6, y0 + 0.8, 0.1, 15, 5.4, 0.8, "#5a4030");
      f.rbox(-3.6, y0 + 1.6, 0.35, 13.8, 4.2, 0.8, GLASS);
      f.rbox(8.6, y0, 0.2, 5, 6.4, 0.8, trim);
      f.rbox(8.6, y0 + 2.4, 0.45, 3.2, 3.2, 0.8, GLASS);
      awning(f, y0 + 6.8, 24, shade);
      f.rbox(0, y0 + 9, 0.3, 20, 3.4, 1, trim, 0.3);
      f.sign(name, 0, y0 + 10.7, 0.86, 3, "#ffffff", trim, 18.6);
    } else for (const a of [-7, 0, 7]) windowAt(f, a, y0 + 2.6, 3.6, 4.4);
    for (let j = 1; j < floors; j++) {
      const y = y0 + j * fh + (main && j === 1 ? 4.6 : 2.4);
      const n = main && j === 1 ? 3.6 : 4.6;
      if (y + n > y0 + h - 0.8) continue;
      for (const a of [-7.6, 0, 7.6]) windowAt(f, a, y, 3.8, n);
      if (id % 4 === 1 && j > 1) (f.box(0, y - 1.2, 1.8, 20, 0.5, 3.4, DARK), f.box(0, y + 1.2, 3.3, 20, 0.4, 0.4, DARK), [-9.6, -4.8, 0, 4.8, 9.6].forEach((a) => f.box(a, y - 0.8, 3.3, 0.35, 2.2, 0.35, DARK)));
    }
    f.rbox(10.5, y0, 1.8, 2.4, 2, 2.4, "#c96f3b", 0.4);
    if (main) f.rbox(10.5, y0 + 1.8, 1.8, 2.8, 2, 2.8, "#4aa83a", 0.8);
  }
  const top = y0 + h;
  roof(k, cx, cz, top, w, trim, id);
  if (id % 3 === 1) {
    // roof terrace
    for (const [dx, dz, c] of [[-5, 4, RED], [5, -4, "#25a8c9"]]) {
      k.cyl(cx + dx, top + 0.3, cz + dz, 0.25, 5.4, WHITE, { seg: 6 });
      k.cyl(cx + dx, top + 5, cz + dz, 4, 1.8, c, { top: 0.08, seg: 10 });
      k.cyl(cx + dx, top + 0.3, cz + dz, 1.8, 2, "#e9b872", { seg: 12 });
    }
    bush(k, cx - 6, top + 0.3, cz - 9, 11, 3);
    bush(k, cx + 9, top + 0.3, cz + 6, 3, 9);
  } else {
    airUnit(k, cx - 3 + (id % 5), top + 0.3, cz - 2);
    k.rbox(cx + 7.4, top + 0.3, cz + 6, 3.4, 2.6, 3.4, "#a8b0bb", 0.4);
    if (id % 2) k.cyl(cx - 8, top + 0.3, cz + 7, 0.9, 4.6, STEEL, { seg: 10 });
  }
  return h;
}

function house(k, cx, cz, id) {
  const [color, tiles] = HOUSES[(id * 7) % HOUSES.length], y0 = 1.2, h = 13.5, w = 20;
  k.rbox(cx, 1, cz, 28.5, 0.7, 28.5, "#86c850", 0.3);
  k.rbox(cx - 2, y0, cz - 2, w, h, w, color, 0.6);
  k.prism(cx - 2, y0 + h - 0.2, cz - 2, w + 3.4, 9, w + 3, tiles);
  k.prism(cx - 2, y0 + h - 0.3, cz - 2, w - 1, 7.4, w + 0.3, color);
  k.box(cx + 4, y0 + h + 1.5, cz - 7, 2.6, 8.4, 2.6, "#a65a32");
  k.box(cx + 4, y0 + h + 9.6, cz - 7, 3.3, 0.8, 3.3, WHITE);
  const z = wall(k, "z", cx - 2, cz - 2, w / 2), x = wall(k, "x", cx - 2, cz - 2, w / 2);
  z.rbox(0, y0, 0.2, 4, 6.4, 0.8, tiles);
  z.rbox(0, y0 + 6.8, 1.4, 6, 0.7, 3.4, WHITE);
  for (const a of [-6.4, 6.4]) windowAt(z, a, y0 + 2.4, 3.4, 3.8);
  for (const a of [-6, 0, 6]) windowAt(z, a, y0 + 9, 3, 3.4);
  for (const a of [-5.4, 5.4]) (windowAt(x, a, y0 + 2.4, 4, 3.8), windowAt(x, a, y0 + 9, 4, 3.4));
  k.box(cx - 2, 1.6, cz + 11, 3.4, 0.3, 6, "#e9e1d2");
  for (let i = 0; i < 8; i++) (i !== 3 && k.rbox(cx - 13 + i * 3.7, 1.6, cz + 13.4, 1, 2.6, 0.6, WHITE, 0.25), k.rbox(cx + 13.4, 1.6, cz - 13 + i * 3.7, 0.6, 2.6, 1, WHITE, 0.25));
  k.box(cx + 13.4, 2.8, cz, 0.35, 0.5, 26, WHITE);
  tree(k, cx + 10.4, 1.6, cz + 8.4, id, 0.8);
  return h + 7;
}

const TOWERS = [["#2f7de0", "#e9eef6"], ["#25a8a0", "#f2efe2"], ["#f08a2c", "#fff1d6"], ["#7d5fd0", "#ece6fa"], ["#e0483a", "#f8e6dc"], ["#f5b91d", "#fdf6df"]];
function tower(k, cx, cz, id, floors) {
  const [color, band] = TOWERS[(id * 5) % TOWERS.length], y0 = 1.2, w = 26, fh = 5.2, n = Math.min(12, Math.round(floors * 0.8)), h = n * fh + 8;
  k.rbox(cx, y0, cz, w + 1.6, 8, w + 1.6, band, 0.6);
  k.rbox(cx, y0 + 7.4, cz, w, h - 7.4, w, color, 0.8);
  for (const side of ["z", "x"]) {
    const f = wall(k, side, cx, cz, w / 2);
    f.rbox(0, y0, 0.7, 7, 6, 0.8, GLASS);
    for (const a of [-8.6, 8.6]) f.rbox(a, y0 + 1.2, 0.6, 6, 4.8, 0.8, GLASS2);
    f.box(0, y0 + 6.4, 2.2, 9, 0.7, 4, color);
    for (let j = 0; j < n; j++) {
      const y = y0 + 9 + j * fh;
      if (id % 2) (f.box(0, y, 0.15, w - 3, 3.2, 0.6, GLASS2), [-7.4, -2.5, 2.5, 7.4].forEach((a) => f.box(a, y, 0.3, 0.7, 3.2, 0.6, band)));
      else for (const a of [-9, -3, 3, 9]) (f.box(a, y - 0.3, 0.1, 4.6, 3.8, 0.5, band), f.box(a, y, 0.25, 3.7, 3.2, 0.5, GLASS2));
    }
  }
  const top = y0 + h;
  roof(k, cx, cz, top, w, band, id);
  if (id % 3 === 0) {
    k.cyl(cx, top + 0.3, cz, 9.4, 0.5, "#3c8f5a", { seg: 24 });
    k.cyl(cx, top + 0.5, cz, 8.2, 0.4, "#5a616e", { seg: 24 });
    k.box(cx - 2.4, top + 0.9, cz, 1.2, 0.15, 8, WHITE);
    k.box(cx + 2.4, top + 0.9, cz, 1.2, 0.15, 8, WHITE);
    k.box(cx, top + 0.9, cz, 4, 0.15, 1.2, WHITE);
  } else {
    k.rbox(cx - 3, top + 0.3, cz - 3, 12, 5, 12, color, 0.6);
    airUnit(k, cx + 7.6, top + 0.3, cz + 6);
    k.cyl(cx - 5, top + 5, cz - 5, 0.35, 12, "#dfe3e8", { seg: 6 });
    k.ball(cx - 5, top + 17.2, cz - 5, 0.9, RED, { seg: 6 });
  }
  return h;
}

function factory(k, cx, cz, id) {
  const y0 = 1.2, w = 27, h = 14, c = ["#e8a126", "#5b8fc7", "#c9673a", "#7f9c55"][id % 4];
  k.rbox(cx, y0, cz, w, h, w, c, 0.5);
  for (let i = 0; i < 3; i++) k.prism(cx - 9 + i * 9, y0 + h, cz, 8.8, 5.6, w - 0.4, ["#d8654a", "#dfe3e8", "#6f8fb5", "#8fb7a8"][(id >> 2) % 4], { lean: -0.45 });
  const z = wall(k, "z", cx, cz, w / 2), x = wall(k, "x", cx, cz, w / 2);
  z.rbox(-4.6, y0, 0.2, 12, 9, 0.8, "#8e98a5");
  for (let i = 0; i < 6; i++) z.box(-4.6, y0 + 0.4 + i * 1.45, 0.45, 11, 1, 0.8, "#dfe3e8");
  for (let i = 0; i < 9; i++) z.box(-10 + i * 1.35, y0 + 9.2, 0.4, 1.35, 1.2, 0.8, i % 2 ? "#23262e" : "#ffd21f");
  windowAt(z, 7.6, y0 + 4, 6, 4);
  for (const a of [-8, 0, 8]) windowAt(x, a, y0 + 6, 5.4, 4);
  x.box(0, y0 + 1.4, 0.2, w - 1, 1.6, 0.5, "#23262e");
  // chimneys and a solvent tank
  for (const [dx, r] of [[-8, 2.1], [-2, 1.7]]) {
    k.cyl(cx + dx, y0 + h, cz - 9, r, 20, "#e9e3d8", { top: 0.8, seg: 14 });
    k.cyl(cx + dx, y0 + h + 14.5, cz - 9, r * 0.92, 2.6, RED, { seg: 14 });
  }
  if (id % 2) {
    k.cyl(cx + 9, y0 + h + 1, cz + 7, 4, 6, "#f3f5f7", { seg: 18 });
    k.ball(cx + 9, y0 + h + 7, cz + 7, 4, "#f3f5f7", { flat: 0.4, seg: 10 });
    k.cyl(cx + 9, y0 + h + 3, cz + 7, 4.1, 1.2, "#ff8a1f", { seg: 18 });
  }
  return h + 5;
}

function hospital(k, cx, cz) {
  const y0 = 1.2;
  k.rbox(cx, 1, cz, 70, 0.6, 70, "#cfe6b8", 0.3);
  k.rbox(cx - 10, y0, cz - 12, 44, 38, 40, WHITE, 1);
  k.rbox(cx + 20, y0, cz - 6, 22, 24, 52, "#3a86ea", 0.9);
  k.rbox(cx - 10, y0, cz + 14, 44, 13, 16, "#3a86ea", 0.9);
  const a = wall(k, "z", cx - 10, cz - 12, 20), b = wall(k, "x", cx + 9, cz - 6, 22), c = wall(k, "z", cx + 20, cz - 6, 26), d = wall(k, "z", cx - 10, cz + 14, 8);
  for (let j = 0; j < 4; j++) {
    for (const p of [-18, -12, 12, 18]) windowAt(a, p, y0 + 15.5 + j * 5.6, 4, 3.4, "#cfe0f4");
    for (const p of [-20, -12, -4, 4, 12, 20]) if (j < 3) windowAt(b, p, y0 + 3 + j * 7, 5, 4);
  }
  for (let j = 0; j < 3; j++) for (const p of [-6, 0, 6]) windowAt(c, p, y0 + 3 + j * 7, 4, 4);
  a.rbox(0, y0 + 16, 0.5, 15, 15, 1, "#1f9a4c", 0.8);
  a.rbox(0, y0 + 17.8, 1, 3.8, 11.4, 1, WHITE);
  a.rbox(0, y0 + 21.6, 1, 11.4, 3.8, 1, WHITE);
  d.rbox(0, y0, 0.2, 12, 8, 0.8, GLASS);
  for (const p of [-15, 15]) d.rbox(p, y0 + 2, 0.2, 10, 5, 0.8, GLASS2);
  d.box(0, y0 + 8.4, 3, 16, 0.9, 6, WHITE);
  d.sign("OSPEDALE", 0, y0 + 11.1, 0.12, 3.2, "#ffffff", "#3a86ea", 30);
  k.box(cx - 10, y0 + 38, cz - 12, 42, 0.5, 38, "#c4ccd6");
  k.cyl(cx - 14, y0 + 38.4, cz - 12, 12, 0.7, "#5a616e", { seg: 28 });
  k.cyl(cx - 14, y0 + 38.6, cz - 12, 10.6, 0.8, "#ffd21f", { seg: 28 });
  k.cyl(cx - 14, y0 + 38.8, cz - 12, 9.6, 0.9, "#5a616e", { seg: 28 });
  for (const s of [-1, 1]) k.box(cx - 14 + s * 3, y0 + 39.7, cz - 12, 1.6, 0.2, 10, WHITE);
  k.box(cx - 14, y0 + 39.7, cz - 12, 5, 0.2, 1.6, WHITE);
  airUnit(k, cx + 6, y0 + 38.4, cz - 22);
  airUnit(k, cx + 20, y0 + 24, cz - 20);
  airUnit(k, cx + 20, y0 + 24, cz - 8);
  for (const p of [-30, -20, 4, 14, 26]) tree(k, cx + p, 1.6, cz + 29, p & 3, 0.8);
  return 38;
}

function ruin(k, cx, cz, w, id) {
  k.box(cx, 1.1, cz, w, 0.5, w, "#4a3f3a");
  for (let i = 0; i < 7; i++) {
    const h = 4 + ((id * 13 + i * 29) % 9), t = w / 7;
    k.box(cx - w / 2 + (i + 0.5) * t, 1.4, cz - w / 2 + 1, t, h, 1.6, "#8a6f60");
    k.box(cx - w / 2 + 1, 1.4, cz - w / 2 + (i + 0.5) * t, 1.6, h * 0.8, t, "#7a6255");
  }
  for (let i = 0; i < 22; i++) {
    const a = ((id * 7 + i * 37) % 100) / 100 - 0.5, b = ((id * 11 + i * 61) % 100) / 100 - 0.5, s = 1.4 + (i % 4);
    k.rbox(cx + a * w * 0.85, 1.3, cz + b * w * 0.85, s * 1.3, s * 0.8, s, ["#6b5a50", "#93847a", "#4d4642", "#b5643c"][i % 4], 0.3, { ry: i, rz: (i % 3) * 0.3 });
  }
  return 6;
}

// what a lot looks like on its block: centre, side and height, shared with the picking and the fire
export function footprint(l) {
  const ox = l.bx * 100, oz = l.by * 100;
  if (l.kind === "hosp") return { cx: ox + 50, cz: oz + 50, w: 70, h: 39 };
  return { cx: ox + (l.qx ? 67 : 33), cz: oz + (l.qy ? 67 : 33), w: 27, h: 0 };
}
// a seed per lot, so the four on a block don't repeat on the next one
const seedOf = (l) => (l.id * 31 + l.bx * 17 + l.by * 23 + l.qx * 5) >>> 1;
export function building(k, l, f) {
  const { cx, cz, w } = f, id = seedOf(l);
  if (l.state === "ruin") return ruin(k, cx, cz, w, id);
  if (l.kind === "hosp") return hospital(k, cx, cz);
  if (l.kind === "ind") return factory(k, cx, cz, id);
  if (l.kind === "tower") return tower(k, cx, cz, id, l.floors);
  return id % 5 < 2 ? house(k, cx, cz, id) : shop(k, cx, cz, id, 2 + (id % 3));
}

export function station(k, ox, oz) {
  const cx = ox + 50, y0 = 1.2, w = 72, cz = oz + 32;
  k.rbox(cx, 0.9, oz + 50, 74, 0.5, 74, "#c9ccd1", 0.2);
  k.rbox(cx, y0, cz, w, 20, 32, "#d9382a", 0.9);
  k.rbox(cx, y0 + 19, cz, w + 1.6, 2.4, 33.6, WHITE, 0.6);
  k.box(cx, y0 + 21, cz, w - 2, 0.6, 30, "#5a616e");
  k.rbox(ox + 23, y0 + 20, oz + 27, 15, 27, 15, "#d9382a", 0.8);
  k.rbox(ox + 23, y0 + 46, oz + 27, 17, 2, 17, WHITE, 0.6);
  k.cyl(ox + 23, y0 + 48, oz + 27, 11, 8, "#3a414e", { top: 0.04, seg: 4, ry: Math.PI / 4 });
  for (const side of ["z", "x"]) {
    const t = wall(k, side, ox + 23, oz + 27, 7.5);
    t.rbox(0, y0 + 35, 0.1, 9, 8, 0.8, WHITE);
    t.rbox(0, y0 + 36, 0.4, 7, 6, 0.8, "#ffd21f");
    t.rbox(0, y0 + 26, 0.1, 5, 6, 0.8, GLASS2);
  }
  const f = wall(k, "z", cx, cz, 16), e = wall(k, "x", cx, cz, 36);
  for (let i = 0; i < 5; i++) {
    const a = -28 + i * 14;
    f.rbox(a, y0, 0.1, 12.4, 13, 0.8, WHITE);
    f.box(a, y0, 0.4, 10.6, 12, 0.8, "#39404d");
    f.box(a, y0 + 9, 0.6, 10.6, 3, 0.8, "#ffd21f");
    k.box(ox + 22 + i * 14 - 6.8, 1.4, oz + 68, 0.5, 0.15, 32, "#ffd21f");
  }
  k.box(ox + 84.8, 1.4, oz + 68, 0.5, 0.15, 32, "#ffd21f");
  f.rbox(6, y0 + 14.2, 0.3, 46, 4.6, 1, "#a32418", 0.4);
  f.sign("CASERMA 01 · VIGILI DEL FUOCO", 6, y0 + 16.5, 0.86, 3.6, "#ffffff", "#a32418", 44);
  for (const a of [-9, 0, 9]) (windowAt(e, a, y0 + 3, 5, 4.6), windowAt(e, a, y0 + 11.6, 5, 4.6));
  airUnit(k, cx + 10, y0 + 21.4, cz - 4);
  airUnit(k, cx + 24, y0 + 21.4, cz + 4);
}

export function park(k, x0, z0, w, d, seed) {
  k.rbox(x0 + w / 2, 0.9, z0 + d / 2, w, 0.8, d, "#7cc447", 0.3);
  const cx = x0 + w / 2, cz = z0 + d / 2;
  k.box(cx, 1.3, cz, w - 2, 0.5, 6, "#ecdcb4");
  k.box(cx, 1.3, cz, 6, 0.52, d - 2, "#ecdcb4");
  k.cyl(cx, 1.3, cz, 14, 0.6, "#ecdcb4", { seg: 28 });
  k.cyl(cx, 1.6, cz, 9, 2.6, "#e4e7ea", { seg: 24 });
  k.cyl(cx, 3.6, cz, 7.8, 0.75, "#45c0ee", { seg: 24 });
  k.cyl(cx, 3.6, cz, 1.6, 5, "#e4e7ea", { seg: 12 });
  k.cyl(cx, 8, cz, 3.8, 1, "#e4e7ea", { seg: 18 });
  k.ball(cx, 9.6, cz, 1.8, "#9be0f7");
  for (let i = 0; i < w * d / 260; i++) {
    const x = x0 + 5 + ((i * 37 + seed * 17) % (w - 10)), z = z0 + 5 + ((i * 53 + seed * 29) % (d - 10));
    if (Math.abs(x - cx) < 6 || Math.abs(z - cz) < 6 || Math.hypot(x - cx, z - cz) < 18) continue;
    if (i % 5 === 4) (k.ball(x, 2, z, 0.7, "#ff7ab0", { seg: 5 }), k.ball(x + 1.6, 2, z + 0.9, 0.7, "#ffd21f", { seg: 5 }), k.ball(x - 1, 2, z + 1.5, 0.7, WHITE, { seg: 5 }));
    else tree(k, x, 1.6, z, i, 1 + (i % 3) * 0.15);
  }
  for (const s of [-1, 1]) {
    k.box(cx + s * 13, 2.8, cz + 8, 6, 0.5, 2, "#b0703c");
    k.box(cx + s * 13, 3.6, cz + 7, 6, 1.8, 0.4, "#b0703c");
    k.box(cx + s * 13, 1.6, cz + 8, 5, 1.2, 0.5, DARK);
  }
  const n = Math.round(w / 4), m = Math.round(d / 4);
  for (let i = 0; i <= n; i++) if (Math.abs(i / n - 0.5) > 0.06) for (const z of [z0 + 0.8, z0 + d - 0.8]) k.box(x0 + 0.8 + (i * (w - 1.6)) / n, 1.6, z, 0.4, 3, 0.4, DARK);
  for (let i = 0; i <= m; i++) if (Math.abs(i / m - 0.5) > 0.06) for (const x of [x0 + 0.8, x0 + w - 0.8]) k.box(x, 1.6, z0 + 0.8 + (i * (d - 1.6)) / m, 0.4, 3, 0.4, DARK);
  for (const s of [-1, 1]) {
    for (const z of [z0 + 0.8, z0 + d - 0.8]) k.box(cx + s * (w / 4 + 1.6), 3.8, z, w / 2 - 5, 0.4, 0.4, DARK);
    for (const x of [x0 + 0.8, x0 + w - 0.8]) k.box(x, 3.8, cz + s * (d / 4 + 1.6), 0.4, 0.4, d / 2 - 5, DARK);
  }
}
