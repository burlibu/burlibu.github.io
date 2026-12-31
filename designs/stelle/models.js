// Everything that stands in the world, as { geo, parts }: `geo` is the still body,
// `parts` are pieces that move (pivot + kind of motion), run by world.js. Figures
// face +z, feet at y = 0, about 16 units tall.
import { Kit, noise } from "./kit.js";

const INK = "#2a1533", WHITE = "#fffaf0", GOLD = ["#d9912b", "#ffd875"], WOOD = "#8a5638";
export const PAL = {
  anemo: ["#1fa58f", "#7ff0d2"], geo: ["#c9801c", "#ffd45e"], electro: ["#6b35c9", "#c79bff"], dendro: ["#4c9b2a", "#b5ea5c"],
  hydro: ["#1f63d8", "#73c6ff"], pyro: ["#d8361c", "#ff9a4a"], cryo: ["#5fb4e6", "#e6fbff"],
};
const done = (k, parts = []) => ({ geo: k.geometry(), parts });

// ---------- people ----------
function face(k, y, z, o = {}) {
  for (const s of [-1, 1]) {
    k.ball(s * 1.35, y, z, [0.52, 0.86, 0.3], o.eye || INK);
    k.ball(s * 1.35 + 0.18, y + 0.32, z + 0.24, [0.2, 0.26, 0.12], WHITE);
    if (!o.stern) k.ball(s * 2.2, y - 1.05, z - 0.35, [0.55, 0.3, 0.2], "#ff9c8f");
    k.box(s * 1.4, y + 1.25, z + 0.02, 1.15, 0.22, 0.25, o.brow || INK, [0, 0, o.stern ? s * 0.35 : -s * 0.12]);
  }
}
function person(o) {
  const k = new Kit(), w = o.wide || 1, skin = o.skin || "#ffd9b8";
  for (const s of [-1, 1]) k.ball(s * 1.3 * w, 0.8, 0.5, [1.2, 0.9, 1.7], o.boots || "#4a2c3f");
  k.lathe(0, 0.9, 0, [[0, 0], [3.5 * w, 0], [3.3 * w, 0.8], [2.4 * w, 4], [1.9 * w, 6.4], [1.3 * w, 7.6], [0, 7.8]], o.robe);
  k.lathe(0, 0.8, 0, [[3.4 * w, 0], [3.75 * w, 0.1], [3.6 * w, 1.1], [3.2 * w, 1.1]], o.trim || GOLD);
  k.cyl(0, 4.6, 0, 2.32 * w, 0.8, o.belt || o.trim || GOLD, 0.95);
  for (const s of [-1, 1]) {
    k.cyl(s * 1.7 * w, 7.7, 0.2, 0.95, 3.6, o.sleeve || o.robe, 1.25, [s === 1 ? -0.7 : -0.35, 0, -s * 2.45]);
    k.ball(s * (3.9 * w), s === 1 ? 5.5 : 5, s === 1 ? 2 : 1.1, 0.85, skin);
  }
  k.ball(0, 11.3, 0, [3.5, 3.3, 3.3], skin);
  face(k, 11, 3.05, o);
  return k;
}
// hair: a cap, a fringe of locks and whatever hangs behind
function hair(k, c, { fringe = 5, long = 0, spiky = 0 } = {}) {
  k.ball(0, 12.1, -0.55, [3.85, 3.5, 3.7], c);
  for (let i = 0; i < fringe; i++) {
    const a = ((i + 0.5) / fringe - 0.5) * 2.5;
    k.cone(Math.sin(a) * 2.9, 14.1, Math.cos(a) * 2.6, 1.2, 3 + (i % 2) * 0.6, c, [Math.PI - 0.35, a, 0], 7);
  }
  for (const s of [-1, 1]) k.cone(s * 3.25, 13, 0.9, 0.95, 4.4 + long * 0.3, c, [Math.PI, 0, s * 0.12], 7);
  if (long) k.lathe(0, 11.5 - long, -3, [[0, 0], [1.7, 0.4], [2.9, long * 0.5], [3.3, long]], c);
  for (let i = 0; i < spiky; i++) {
    const a = (i / spiky) * Math.PI * 2;
    k.cone(Math.sin(a) * 1.8, 14, Math.cos(a) * 1.8 - 0.8, 1.5, 3.6, c, [Math.cos(a) * 0.7 - 0.15, 0, -Math.sin(a) * 0.7], 7);
  }
}
const cape = (k, c, len = 7) => k.lathe(0, 8.5 - len, -0.9, [[4.1, 0], [3.4, len * 0.45], [2, len]], c);
function staff(k, c, len = 15) {
  k.cyl(4, 0.6, 2.2, 0.34, len, WOOD);
  k.ring(4, len + 1.6, 2.2, 1.5, 0.3, GOLD);
  k.crystal(4, len + 0.2, 2.2, 0.75, 2.7, c);
}

export const HEROES = {
  aria() {
    const k = person({ robe: ["#fff4e0", "#25b8a2"], sleeve: "#fff4e0", trim: "#1b8e80" });
    hair(k, ["#3c2a5e", "#6a4a94"], { long: 2 });
    cape(k, ["#0f8f82", "#4fe0c2"], 5.4);
    k.ball(0.6, 14.9, -0.4, [4, 1.2, 3.8], ["#0f8f82", "#4fe0c2"], [0.1, 0, -0.22]);
    k.cone(-2.6, 15, -0.6, 0.8, 5.2, WHITE, [-0.6, 0, 0.7], 6);
    // lyre
    k.ring(4.1, 6.4, 2.6, 1.9, 0.32, GOLD, [0, 0.5, 0]);
    for (const x of [-0.7, 0, 0.7]) k.box(4.1 + x * 0.88, 4.8, 2.6 - x * 0.48, 0.1, 3.4, 0.1, WHITE);
    return done(k);
  },
  brann() {
    const k = person({ robe: ["#7a2f22", "#e0532f"], sleeve: "#ffd9b8", wide: 1.12, trim: "#5b2a1e", brow: "#a32212" });
    k.box(0, 2, 2.4, 3.6, 5.4, 0.8, ["#5b3a2c", "#96603f"], [-0.17, 0, 0]);
    hair(k, ["#d5281a", "#ff8b3d"], { fringe: 6, spiky: 7 });
    k.cyl(4.5, 2.4, 2.4, 0.42, 10, WOOD);
    k.box(4.5, 11.2, 2.4, 5, 3.2, 3.2, ["#5a5368", "#a9a3bd"]);
    k.box(4.5, 11.8, 2.4, 5.4, 0.7, 3.5, GOLD);
    return done(k);
  },
  lin() {
    const k = person({ robe: ["#2f6fe0", "#d6f1ff"], sleeve: "#a8dcff" });
    hair(k, ["#143a8c", "#3f8ff0"], { long: 7 });
    for (const s of [-1, 1]) (k.ball(s * 2.7, 15.4, -1, 1.55, ["#143a8c", "#3f8ff0"]), k.ring(s * 2.5, 14.5, -0.8, 1, 0.26, GOLD, [1.2, 0, s * 0.4]));
    k.ball(4.6, 8.7, 2.8, 1.5, ["#2f8bff", "#c8f4ff"]);
    const p = new Kit();
    p.ring(0, 0, 0, 5.4, 0.36, ["#2f8bff", "#c8f4ff"], [1.35, 0, 0.12]);
    return done(k, [{ geo: p.geometry(), at: [0, 5.4, 0], move: "spin" }]);
  },
  noor() {
    const k = person({ robe: ["#2f6b2c", "#8cc94a"], skin: "#a9683f", trim: "#f3d27a", sleeve: "#f3e3b4" });
    hair(k, ["#33201c", "#5d3a2d"], { fringe: 5 });
    k.ball(0, 12.4, -0.9, [4.2, 3.9, 3.8], ["#2f6b2c", "#7cc244"]);
    for (const [x, r] of [[-1.6, 0.7], [1.4, -0.6], [0, 0.05]]) k.ball(x, 16.4, -0.4, [0.75, 1.9, 0.35], ["#5aa832", "#d6f58a"], [0, 0, r]);
    k.ball(-3.4, 13.4, 2, 1, "#ff8fb0");
    k.ball(-3.4, 13.4, 2.9, 0.4, "#ffd875");
    staff(k, ["#5aa832", "#d6f58a"], 13);
    return done(k);
  },
  sera() {
    const k = person({ robe: ["#f4fbff", "#5a93e0"], sleeve: "#dff2ff", trim: "#8fd6f7", belt: "#4d7fd0" });
    hair(k, ["#a9c8f0", "#ffffff"], { long: 9 });
    cape(k, ["#3f63bd", "#a5d3f7"], 7);
    for (let i = -2; i <= 2; i++) k.crystal(i * 1.15, 14.3 - Math.abs(i) * 0.35, 1.3 - Math.abs(i) * 0.5, 0.5, 3.4 - Math.abs(i) * 0.8, ["#7fd4ff", "#ffffff"], [0, 0, -i * 0.2]);
    staff(k, ["#7fd4ff", "#ffffff"]);
    return done(k);
  },
  kael() {
    const k = person({ robe: ["#33205e", "#7d4bd6"], sleeve: "#2a1a4d", trim: "#ffd45e", stern: true, brow: "#4c2a94" });
    hair(k, ["#5a2fb5", "#b98bff"], { fringe: 6, spiky: 4 });
    k.cone(0, 14.6, -3, 1.5, 9, ["#5a2fb5", "#b98bff"], [-2.4, 0, 0], 8);
    cape(k, ["#1f123d", "#4a2b8c"], 6);
    k.cyl(4.2, 0.4, 2.3, 0.32, 17, "#3a2a5c");
    k.crystal(4.2, 16.6, 2.3, 1, 6, ["#8f5bff", "#f0e2ff"]);
    for (const s of [-1, 1]) k.cone(4.2 + s * 0.5, 16.8, 2.3, 0.45, 3.4, GOLD, [0, 0, -s * 0.9], 6);
    return done(k);
  },
  tor() {
    const k = person({ robe: ["#6a4526", "#d99a3c"], wide: 1.4, sleeve: "#8f6034", stern: true, brow: "#6b3f22" });
    hair(k, ["#6b3f22", "#a86a38"], { fringe: 4 });
    k.lathe(0, 7.2, 1.3, [[0, 0], [1.6, 1], [2.7, 3], [2.6, 3.8]], ["#a86a38", "#6b3f22"]);
    face(k, 11, 3.15, { stern: true, brow: "#6b3f22" });
    for (const s of [-1, 1]) (k.rock(s * 4, 8.3, 0, [2.2, 1.8, 2.1], ["#8f6a3c", "#ffd45e"], s + 3), k.cone(s * 2.6, 14, 0, 0.9, 3.4, WHITE, [0, 0, -s * 0.8], 8));
    k.cyl(4.9, 5.6, 4, 4.3, 0.9, ["#a3651c", "#ffd45e"], 0.96, [Math.PI / 2, 0, 0], 6);
    k.crystal(4.9, 5.6, 4.7, 1.3, 1.8, ["#ff9c2b", "#fff0b0"], [Math.PI / 2, 0, 0]);
    return done(k);
  },
};

// the five weapons a wish can bring, drawn upright
export const WEAPONS = [
  (k) => (k.crystal(0, 4.6, 0, 1.1, 11, ["#8fa6c9", "#ffffff"]), k.box(0, 4, 0, 5, 0.9, 1.2, GOLD), k.cyl(0, 0.6, 0, 0.45, 3.6, "#5d3a7a"), k.ball(0, 0.6, 0, 0.8, "#ff5a4e")),
  (k) => (k.ring(-1.6, 8, 0, 6, 0.42, ["#8a5638", "#e0a35c"]), k.cyl(1.4, 1, 0, 0.12, 14, WHITE), k.cyl(-6, 8, 0, 0.2, 13, WOOD, 1, [0, 0, -Math.PI / 2]), k.crystal(6, 8, 0, 0.8, 2.6, ["#8fa6c9", "#ffffff"], [0, 0, -Math.PI / 2])),
  (k) => (k.crystal(0, 3, 0, 2.6, 9.6, ["#b05bff", "#ffd9f6"]), k.ring(0, 7.6, 0, 5, 0.42, GOLD, [1.2, 0, 0.3]), k.ring(0, 7.6, 0, 6, 0.24, GOLD, [1.5, 0, -0.5])),
  (k) => (k.cyl(0, 0, 0, 0.42, 12, "#2e2a3d"), k.crystal(0, 11, 0, 1.3, 5.4, ["#4d4a63", "#c9c6dd"]), k.ring(0, 11, 0, 1, 0.3, GOLD, [1.57, 0, 0]), k.cone(0, 10.6, 0, 1.5, 3.4, "#ff5a4e", [Math.PI, 0, 0])),
  (k) => (k.box(0, 4.6, 0, 3.6, 9.4, 1, ["#7a4d30", "#d39a5c"]), k.cone(0, 14, 0, 2.5, 2.4, "#d39a5c", [0, Math.PI / 4, 0], 4), k.box(0, 4, 0, 6, 1, 1.6, GOLD), k.cyl(0, 0, 0, 0.55, 4.2, "#4a2c3f"), k.ball(0, 8, 0.4, [0.9, 1.6, 0.6], "#8cc94a")),
].map((draw) => () => {
  const k = new Kit();
  draw(k);
  return done(k);
});

// ---------- foes ----------
const angry = (k, y, z, w, c = WHITE, glow = INK) => {
  for (const s of [-1, 1]) (k.ball(s * w, y, z, [1.15, 1.35, 0.5], c), k.ball(s * w * 0.9, y - 0.1, z + 0.4, [0.5, 0.75, 0.3], glow), k.box(s * w, y + 1.1, z + 0.35, 2.4, 0.5, 0.5, INK, [0, 0, s * 0.45]));
};
function slime(c, el) {
  const k = new Kit();
  k.lathe(0, 0, 0, [[0, 0], [7.4, 0], [8, 1.6], [7.6, 5], [5.8, 8.6], [3, 10.8], [0, 11.6]], c);
  k.ball(-2.6, 8.6, 3.6, [1.5, 1, 0.8], WHITE, [0, 0, 0.5]);
  angry(k, 5.4, 6.6, 2.4);
  k.ball(0, 2.8, 7.5, [1.4, 0.7, 0.4], INK);
  if (el === "pyro") for (const [x, r, h] of [[0, 2, 6], [-2.4, 1.4, 4], [2.4, 1.4, 4.4]]) k.cone(x, 10, 0, r, h, ["#ff7a2b", "#ffe27a"], [0, 0, -x * 0.12]);
  else k.cone(0, 11, 0, 1.6, 4.4, c, [-0.3, 0, 0.3]);
  return done(k);
}
function thorn(c) {
  const k = new Kit();
  k.lathe(0, 0, 0, [[0, 0], [5.6, 0], [4.2, 3], [3.6, 8], [5, 12], [3.4, 15.4], [0, 16.4]], ["#4d3524", "#8d6b3c"]);
  angry(k, 11.6, 4.3, 1.9, "#ffe27a");
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, y = 1.5 + i * 1.15;
    k.cone(Math.sin(a) * 4, y, Math.cos(a) * 4 - 0.6, 0.8, 3.8, c, [Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25], 6);
  }
  for (let i = 0; i < 7; i++) k.ball(Math.sin(i * 0.9) * 3.6, 16 + (i % 2), Math.cos(i * 0.9) * 3.6, [2.4, 1.7, 2.4], c);
  k.ball(2.5, 18.4, 2, 1.1, "#ff5a7c");
  const arm = (s) => {
    const a = new Kit();
    a.cyl(0, 0, 0, 1.2, 8, ["#6b4a2e", "#8d6b3c"], 0.8, [0, 0, -s * 1.1]);
    a.ball(s * 7.2, 3.6, 0, 2, c);
    for (let i = 0; i < 4; i++) a.cone(s * 7.6, 3.8, 0, 0.6, 3.6, WHITE, [i * 0.6 - 0.9, 0, -s * (0.9 + i * 0.25)], 6);
    return a.geometry();
  };
  return done(k, [{ geo: arm(-1), at: [-3.6, 8.4, 0], move: "swayL" }, { geo: arm(1), at: [3.6, 8.4, 0], move: "swayR" }]);
}
function mage(c, o = {}) {
  const k = new Kit();
  k.lathe(0, 2.4, 0, [[0, 0], [2, 0.6], [4.8, 2.4], [4.2, 5.4], [2.8, 9.4], [0, 10]], o.robe || ["#1d1440", "#4c3a94"]);
  for (let i = 0; i < 8; i++) k.cone(Math.sin(i * 0.785) * 3.4, 5.4, Math.cos(i * 0.785) * 3.4, 1.4, 4.2, o.robe ? o.robe[0] : "#1d1440", [Math.PI, 0, 0], 6);
  k.ball(0, 13.4, 0, [4.3, 4.2, 4.1], o.robe || ["#2a1d5c", "#5a45a8"]);
  k.cone(0, 15.6, -1.4, 3, 6, o.robe || ["#2a1d5c", "#5a45a8"], [-0.8, 0, 0]);
  k.ball(0, 13, 1.5, [3.2, 3.1, 3], "#140c26");
  for (const s of [-1, 1]) k.ball(s * 1.25, 13.2, 4.3, [0.6, 0.95, 0.3], c[1]);
  k.lathe(0, 10.4, 0, [[3.6, 0], [4.1, 0.6], [2.9, 1.4]], GOLD);
  const orbs = new Kit();
  for (let i = 0; i < 3; i++) orbs.ball(Math.sin(i * 2.094) * 7.4, Math.cos(i * 4) * 1.4, Math.cos(i * 2.094) * 7.4, 1.35, c);
  return done(k, [{ geo: orbs.geometry(), at: [0, 8.6, 0], move: "spin" }]);
}
function ghost(c) {
  const k = new Kit();
  k.lathe(0, 3, 0, [[0, 0], [1.6, 1], [4.6, 2.6], [5, 7], [4.2, 11.6], [2.2, 14], [0, 14.6]], ["#8fd6ff", "#ffffff"]);
  for (let i = 0; i < 7; i++) k.cone(Math.sin(i * 0.9) * 3.4, 6, Math.cos(i * 0.9) * 3.4, 1.6, 5, "#b9e6ff", [Math.PI, 0, 0], 7);
  for (const s of [-1, 1]) (k.ball(s * 1.7, 11.6, 3.9, [0.95, 1.6, 0.5], INK), k.ball(s * 1.7, 11.9, 4.4, [0.35, 0.5, 0.2], c[1]), k.cone(s * 4.4, 9.6, 1, 1.3, 5, "#cdefff", [0.5, 0, -s * 1.9], 8));
  k.ball(0, 8.6, 4.6, [0.8, 1.2, 0.4], INK);
  for (let i = -1; i <= 1; i++) k.crystal(i * 1.9, 16.4 - Math.abs(i), 0, 0.8, 4 - Math.abs(i), c, [0, 0, -i * 0.35]);
  return done(k);
}
function wisp(c) {
  const k = new Kit();
  k.ball(0, 11, 0, [6, 5.2, 5.4], ["#3a2170", "#7d57d6"]);
  for (const [x, y, r] of [[-5, 10, 3.2], [5, 10.4, 3.4], [-3, 14.6, 3], [3, 14.4, 3.3], [0, 7.6, 3.4]]) k.ball(x, y, -0.6, r, ["#3a2170", "#8f6be6"]);
  angry(k, 11.6, 4.8, 2.2, "#ffe45c");
  for (const [x, s] of [[-3.4, 1], [2.8, -1], [0, 1]]) (k.box(x, 3.6, 0, 1.1, 4, 1, "#ffe45c", [0, 0, 0.4 * s]), k.box(x + 1.1 * s, 0.6, 0, 1, 3.8, 0.9, "#ffe45c", [0, 0, -0.3 * s]));
  const r = new Kit();
  for (let i = 0; i < 6; i++) r.crystal(Math.sin(i * 1.047) * 8.4, -1, Math.cos(i * 1.047) * 8.4, 0.7, 3, c, [0.3, 0, 0.3]);
  return done(k, [{ geo: r.geometry(), at: [0, 11, 0], move: "spin" }]);
}
function wolf(c, body) {
  const k = new Kit();
  k.rock(0, 7.6, -2, [4.2, 4, 7], body, 2);
  k.rock(0, 9, 3, [4.6, 4.6, 4.4], body, 4);
  k.rock(0, 12.4, 7, [3.5, 3.3, 3.8], body, 5);
  k.rock(0, 11.2, 10.4, [1.9, 1.6, 2.6], body, 6);
  k.ball(0, 12, 12.6, 0.7, INK);
  for (const s of [-1, 1]) {
    k.cone(s * 2, 14.4, 6, 1.3, 4.4, body, [-0.2, 0, -s * 0.25], 5);
    k.ball(s * 1.7, 13.2, 9.8, [0.7, 0.55, 0.4], c[1]);
    k.cone(s * 0.9, 10.4, 11.4, 0.4, 1.6, WHITE, [Math.PI, 0, 0], 5);
    for (const z of [3.6, -6]) (k.cyl(s * 2.8, 0, z, 1.25, 7, body, 1.3, undefined, 6), k.rock(s * 2.8, 0.8, z + 0.8, [1.5, 1, 1.9], body, z));
  }
  for (let i = 0; i < 7; i++) k.crystal(((i % 3) - 1) * 1.7, 10.6 - i * 0.2, 4 - i * 1.8, 0.9, 4.4 - (i % 2), c, [-0.7, 0, ((i % 3) - 1) * -0.4]);
  const tail = new Kit();
  tail.cone(0, 0, 0, 1.8, 8, body, [-1.9, 0, 0], 6);
  tail.crystal(0, 2.4, -7, 1, 4, c, [-1.7, 0, 0]);
  return done(k, [{ geo: tail.geometry(), at: [0, 9, -7.6], move: "wag" }]);
}
function archer(c) {
  const k = person({ robe: ["#3b3340", "#8d8290"], skin: "#4a4150", sleeve: "#5f5564", trim: "#ff7a3a", eye: "#ffb03a", stern: true });
  k.ball(0, 12.3, -0.8, [4.1, 3.9, 3.8], ["#3b3340", "#6d6270"]);
  k.cone(0, 14.6, -2.6, 2, 5, "#6d6270", [-1.2, 0, 0]);
  k.ring(4.6, 6, 3, 4.6, 0.36, ["#ff5a1f", "#ffd45e"], [0, 1.1, 0]);
  for (let i = -1; i <= 1; i++) (k.cyl(-1.6 + i, 8, -3, 0.2, 7, WOOD), k.cone(-1.6 + i, 14.6, -3, 0.6, 1.8, c, undefined, 6));
  return done(k);
}
function knight(c) {
  const k = person({ robe: ["#2c2a4a", "#6e6aa8"], wide: 1.28, skin: "#1a1430", eye: c[1], stern: true, sleeve: "#4b4880", trim: c[0] });
  k.ball(0, 12.2, -0.3, [4, 3.9, 3.8], ["#3d3a68", "#9a97cf"]);
  k.box(0, 9, 3.2, 3.6, 1.8, 1, "#6e6aa8");
  k.box(0, 10.4, 3.3, 6.6, 2, 0.7, "#120d22");
  for (const s of [-1, 1]) (k.ball(s * 1.5, 11.4, 3.7, [0.8, 0.4, 0.3], c[1]), k.ball(s * 4, 8.2, 0, [2.2, 1.9, 2.1], ["#3d3a68", "#9a97cf"]), k.cone(s * 4.4, 9.4, 0, 0.8, 3.4, c, [0, 0, -s * 0.5], 6));
  k.cone(0, 15.4, -0.8, 1.2, 6, c, [-0.9, 0, 0], 8);
  k.crystal(5.4, 4.6, 3, 1, 15, c, [0.25, 0, -0.15]);
  k.box(5.4, 4.4, 3, 4.4, 0.9, 1.1, GOLD, [0.25, 0, -0.15]);
  return done(k);
}
function sentinel(c) {
  const k = new Kit();
  k.crystal(0, 1.4, 0, 3.6, 17, ["#4a4460", "#a59dc4"]);
  k.crystal(0, 0.6, 0, 1.7, 5, c, [Math.PI, 0, 0]);
  k.ball(0, 10.4, 2.9, [1.9, 1.9, 0.9], INK);
  k.ball(0, 10.4, 3.5, [1.1, 1.1, 0.5], c[1]);
  for (const y of [5.4, 14.2]) k.ring(0, y, 0, 3.5, 0.4, GOLD, [Math.PI / 2, 0, 0]);
  const r = new Kit(), r2 = new Kit();
  r.ring(0, 0, 0, 8, 0.5, c, [1.35, 0, 0]);
  for (let i = 0; i < 4; i++) r.rock(Math.sin(i * 1.57) * 8, 0, Math.cos(i * 1.57) * 8, [1.7, 2.6, 1.7], ["#4a4460", "#a59dc4"], i);
  r2.ring(0, 0, 0, 6, 0.4, GOLD, [0.4, 0.4, 0]);
  return done(k, [{ geo: r.geometry(), at: [0, 9.6, 0], move: "spin" }, { geo: r2.geometry(), at: [0, 9.6, 0], move: "back" }]);
}
function golem(c) {
  const k = new Kit(), s1 = ["#6f4a34", "#d39a66"], moss = "#8fb04a";
  k.rock(0, 11, 0, [6.6, 6, 5], s1, 1);
  k.rock(0, 4.8, 0, [4.4, 3.4, 3.8], s1, 2);
  k.rock(0, 19.4, 3, [3.8, 3.3, 3.5], s1, 3);
  k.ball(0, 16.2, 1.2, [6.4, 1.4, 4.6], moss);
  for (const s of [-1, 1]) (k.cyl(s * 3.2, 0, 0, 2.4, 4.6, s1, 0.9, undefined, 7), k.ball(s * 1.45, 19.8, 6, [0.95, 0.75, 0.5], c[1]), k.box(s * 1.5, 20.6, 6.1, 2, 0.6, 0.8, INK, [0, 0, s * 0.35]), k.crystal(s * 4.4, 15, -2, 1.3, 6, c, [-0.4, 0, -s * 0.5]));
  k.crystal(0, 10, 4.2, 2, 3, c, [Math.PI / 2, 0, 0]);
  k.box(0, 17.6, 6, 2.4, 0.5, 0.6, INK);
  k.cone(0, 21.6, 2.6, 1.8, 3.4, moss);
  const arm = (s) => {
    const a = new Kit();
    a.rock(s * 2, -1, 0, [2.6, 2.8, 2.6], s1, s + 7);
    a.rock(s * 3, -6.4, 1, [2.3, 3.6, 2.4], s1, s + 9);
    a.rock(s * 3.2, -10.6, 2, [3.1, 2.8, 3.1], s1, s + 4);
    return a.geometry();
  };
  return done(k, [{ geo: arm(-1), at: [-5.8, 13.8, 0], move: "swayL" }, { geo: arm(1), at: [5.8, 13.8, 0], move: "swayR" }]);
}
function dragon(c) {
  const k = new Kit(), b = ["#17786f", "#5fe0c4"], belly = "#fff0c9";
  k.ball(0, 9, -1, [5, 5.6, 6.4], b, [0.35, 0, 0]);
  k.ball(0, 8.4, 1.6, [3.7, 4.8, 4.8], belly, [0.35, 0, 0]);
  for (let i = 0; i < 5; i++) k.ball(0, 13 + i * 1.7, 2.6 + Math.sin(i * 0.8) * 1.4, 2.7 - i * 0.16, b);
  k.ball(0, 21.6, 4.6, [3.2, 2.7, 3.6], b);
  k.ball(0, 20.8, 8, [2.1, 1.6, 2.8], b);
  k.ball(0, 19.7, 7.6, [1.7, 0.7, 2.6], belly);
  for (const s of [-1, 1]) {
    k.cone(s * 1.6, 23, 3, 0.95, 6.4, WHITE, [-1, 0, -s * 0.35], 8);
    k.ball(s * 2.4, 22.4, 6.2, [0.5, 0.8, 0.9], "#ffe45c");
    k.ball(s * 2.7, 22.4, 6.6, [0.25, 0.6, 0.35], INK);
    k.ball(s * 0.9, 21.6, 10.4, 0.35, INK);
    k.ball(s * 3.4, 3.2, 1.6, [2.1, 3.2, 2.6], b);
    k.ball(s * 3.6, 0.8, 3.8, [1.8, 0.9, 2.4], b);
    for (const x of [-1, 0, 1]) k.cone(s * 3.6 + x, 0.5, 5.4, 0.42, 1.8, WHITE, [1.5, 0, 0], 6);
    k.cyl(s * 3.4, 10, 4, 0.9, 4, b, 0.8, [1, 0, s * 0.3]);
  }
  for (let i = 0; i < 9; i++) k.ball(Math.sin(i * 0.45) * i * 0.7, 5 - i * 0.35 + Math.max(0, i - 5) * 1.2, -6 - i * 1.7, 2.7 - i * 0.24, b);
  for (let i = 0; i < 8; i++) k.cone(0, 22.8 - i * 1.7, 2 - i * 0.95 - (i > 4 ? 1 : 0), 0.9, 2.6, c, [-1.1, 0, 0], 5);
  const wing = (s) => {
    const a = new Kit(), tip = [[17, 9, -3], [15, 1, -4], [10.4, -3.4, -4], [5, -4.6, -3.4]], q = [];
    const fix = (p) => [p[0] * s, p[1], p[2]];
    for (let i = 0; i < 3; i++) q.push([0, 0, 0], fix(tip[i]), fix(tip[i + 1]), [0, 0, 0], fix(tip[i + 1]), fix(tip[i]));
    a.tris(q, (p) => (Math.hypot(p[0], p[1]) > 8 ? "#c8fff0" : "#25a896"));
    a.cyl(0, 0, 0, 0.8, 19.4, b, 0.35, [-0.16, 0, -s * 1.08], 7);
    for (const p of tip.slice(1)) a.cyl(0, 0, 0, 0.45, Math.hypot(...p), b, 0.4, [-0.2, 0, -s * Math.atan2(p[0], p[1])], 6);
    return a.geometry();
  };
  return done(k, [{ geo: wing(-1), at: [-3, 13, -2], move: "flapL" }, { geo: wing(1), at: [3, 13, -2], move: "flapR" }]);
}
function witch(c) {
  const k = person({ robe: ["#27306b", "#8fb4f0"], sleeve: "#3d4a94", trim: "#d9f4ff", stern: true, eye: "#3f7fe0", skin: "#dff0ff" });
  hair(k, ["#7fa8e0", "#f0faff"], { long: 8 });
  k.cyl(0, 14, -0.4, 6.4, 0.7, "#27306b", 0.9, [-0.12, 0, 0.1], 20);
  k.cone(0.2, 14.4, -0.4, 3.7, 7, ["#27306b", "#5a6cc0"], [-0.18, 0, 0.12]);
  k.cone(0.4, 20, -2, 1.3, 3.4, "#5a6cc0", [-1.2, 0, -0.6]);
  k.cyl(0.05, 14.7, -0.5, 3.6, 1, c, 0.93, [-0.15, 0, 0.1]);
  staff(k, c);
  return done(k);
}
function queen(c) {
  const k = new Kit(), w = ["#6fb4f0", "#ffffff"];
  k.lathe(0, 0, 0, [[0, 0], [8.4, 0], [7.4, 1.6], [4.4, 7], [2.4, 11], [1.9, 12.8], [2.3, 15], [1.4, 16.4], [0, 16.6]], w);
  k.lathe(0, 0, 0, [[8.4, 0], [8.9, 0.2], [8, 1.7], [7.4, 1.6]], c);
  for (let i = 0; i < 14; i++) k.crystal(Math.sin(i * 0.449) * 7.6, 0, Math.cos(i * 0.449) * 7.6, 0.8, 3 + (i % 3), c, [Math.cos(i * 0.449) * 0.5, 0, -Math.sin(i * 0.449) * 0.5]);
  for (const s of [-1, 1]) (k.cyl(s * 1.9, 15.4, 0, 0.8, 5.4, "#ffffff", 0.9, [-0.5, 0, -s * 2.2]), k.ball(s * 6, 12.4, 2.4, 0.8, "#dff0ff"));
  k.ball(0, 19.4, 0, [3, 3.1, 2.9], "#e6f3ff");
  const eyes = new Kit();
  face(eyes, 11, 3.05, { stern: true, eye: "#2456c9" });
  for (let i = 0; i < eyes.p.length; i += 3) (k.p.push(eyes.p[i] * 0.88, eyes.p[i + 1] + 8.2, eyes.p[i + 2] * 0.92), k.n.push(eyes.n[i], eyes.n[i + 1], eyes.n[i + 2]), k.c.push(eyes.c[i], eyes.c[i + 1], eyes.c[i + 2]));
  k.ball(0, 20.4, -0.6, [3.4, 3, 3.2], ["#b5d6ff", "#ffffff"]);
  k.lathe(0, 5, -2, [[0, 0], [2, 1], [3.4, 8], [3.2, 15]], ["#8fbdf5", "#ffffff"]);
  for (let i = -3; i <= 3; i++) k.crystal(i * 0.95, 21.6 - Math.abs(i) * 0.3, 1 - Math.abs(i) * 0.4, 0.55, 5.4 - Math.abs(i) * 1.1, c, [0, 0, -i * 0.16]);
  const halo = new Kit();
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 3.6;
    halo.crystal(Math.sin(a) * 5, Math.cos(a) * 5, 0, 1.2, 9 - Math.abs(i - 4) * 0.7, ["#3f7fe0", "#d9f7ff"], [0, 0, -a]);
  }
  return done(k, [{ geo: halo.geometry(), at: [0, 13, -4], move: "bob" }]);
}
export function foe(name, el) {
  const c = PAL[el];
  if (name.startsWith("Melma")) return slime(c, el);
  switch (name) {
    case "Guardiano di rovi": return thorn(c);
    case "Mago dell'abisso": return mage(c);
    case "Drago dei venti": return dragon(c);
    case "Lupo di pietra": return wolf(c, ["#6b5548", "#c0a184"]);
    case "Lupo del gelo": return wolf(c, ["#5f86c4", "#f2fbff"]);
    case "Spirito del tuono": return wisp(c);
    case "Arciere di cenere": return archer(c);
    case "Sentinella runica": return sentinel(c);
    case "Golem antico": return golem(c);
    case "Spettro di brina": return ghost(c);
    case "Cavaliere del tuono": return knight(c);
    case "Strega del gelo": return witch(c);
    case "Regina dell'inverno": return queen(c);
    default: return slime(c, el);
  }
}

// ---------- places ----------
export function chest(k, x, z, open) {
  k.box(x, 0.6, z, 9, 5, 6, ["#7a3f28", "#c9743f"]);
  k.cyl(x - 4.5, 5.4, z, 3, 9, ["#7a3f28", "#c9743f"], 1, [0, 0, -Math.PI / 2], 14);
  for (const s of [-3.4, 0, 3.4]) (k.box(x + s, 0.5, z, 1.1, 5.2, 6.3, GOLD), k.cyl(x + s - 0.55, 5.4, z, 3.15, 1.1, GOLD, 1, [0, 0, -Math.PI / 2], 14));
  k.box(x, 3.8, z + 3, 2, 2.4, 0.9, GOLD);
  k.ball(x, 4.9, z + 3.5, 0.5, INK);
  if (open) for (const s of [-1, 1]) k.ring(x + s * 0.4, 4, z, 6, 0.4, ["#ffd875", "#fff6d0"], [0, s * 0.9, 0.5 * s]);
}
function fountain(k) {
  const st = ["#c2b6cf", "#fffaf0"];
  k.lathe(0, 0.6, 0, [[0, 0], [10, 0], [10.6, 2.6], [9.4, 3], [9, 1.8], [0, 1.8]], st);
  k.cyl(0, 2.3, 0, 9.2, 0.5, ["#2f9be8", "#8ff0ff"], 1);
  k.lathe(0, 2, 0, [[2, 0], [1.2, 3], [1.2, 6], [5, 8], [5.2, 8.8], [4.2, 8.8], [0, 8.2]], st);
  k.cyl(0, 10.4, 0, 4.3, 0.4, ["#2f9be8", "#8ff0ff"], 1);
  k.cone(0, 10.6, 0, 1, 5, ["#8ff0ff", "#ffffff"]);
  for (let i = 0; i < 6; i++) k.cone(Math.sin(i * 1.047) * 4.8, 10.6, Math.cos(i * 1.047) * 4.8, 0.7, 7.6, ["#ffffff", "#6fd4ff"], [Math.PI, 0, 0], 7);
}
const stone = ["#a298b8", "#e9e2f0"];
function banner(k, x, z, c, h = 20) {
  k.cyl(x, 0, z, 0.5, h, WOOD);
  k.ball(x, h, z, 1, GOLD);
  k.box(x + 3.4, h - 9.4, z, 6.2, 8.4, 0.4, c);
  for (const s of [-1, 1]) k.cone(x + 3.4 + s * 1.55, h - 9.4, z, 1.6, 3, c, [Math.PI, Math.PI / 4, 0], 4);
}
export const EVENT_PROPS = [
  (k) => { // statue of the seven winds
    k.cyl(0, 0.4, 0, 6, 2, stone, 0.92, undefined, 8);
    k.cyl(0, 2.4, 0, 4.6, 2, stone, 0.92, undefined, 8);
    k.lathe(0, 4.4, 0, [[0, 0], [3.8, 0], [2.5, 6], [1.6, 9], [0, 9.6]], stone);
    k.ball(0, 15.6, 0, 2.3, stone);
    k.lathe(0, 12, -0.6, [[3, 0], [3.2, 3.4], [1.6, 6.4], [0, 6.8]], stone);
    k.ball(0, 11.4, 3.4, 1.7, ["#25d0b0", "#e6fff6"]);
    for (const s of [-1, 1]) (k.cyl(s * 2, 12, 0.6, 0.9, 4, stone, 1, [1.9, 0, s * -0.3]), k.cone(s * 2.4, 11, -1.8, 2, 11, stone, [-0.3, 0, -s * 0.75], 7));
  },
  (k) => { // the wandering merchant and the cart
    k.box(3, 3.4, -2, 13, 4, 7, ["#8a4a2c", "#d08a4c"]);
    for (const s of [-1, 1]) for (const x of [-1.4, 7.4]) (k.cyl(x, 3, -2 + s * 4, 3, 0.9, WOOD, 1, [Math.PI / 2, 0, 0]), k.cyl(x, 3, -1.8 + s * 4.2, 1, 1.1, GOLD, 1, [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 6; i++) k.cyl(-3.4 + i * 2.2, 12.4, -2, 4.6, 2.2, i % 2 ? WHITE : "#ff5a4e", 1, [0, 0, -Math.PI / 2], 16);
    for (let i = 0; i < 5; i++) (k.ball(-1.6 + i * 2.4, 8.4, 1, 1, Object.values(PAL)[i]), k.cyl(-1.6 + i * 2.4, 9, 1, 0.4, 1.2, WHITE));
  },
  (k) => { chest(k, 0, 0, true); for (let i = 0; i < 4; i++) k.crystal(Math.sin(i * 1.57 + 0.8) * 9, 0, Math.cos(i * 1.57 + 0.8) * 9, 1, 7, ["#b05bff", "#ffd9f6"]); },
  (k) => { // the lake of stars
    k.cyl(0, 0.5, 0, 14, 0.8, "#c2b6cf", 0.98, undefined, 26);
    k.cyl(0, 0.9, 0, 12.6, 0.6, ["#1d1450", "#4a3aa8"], 1, undefined, 26);
    for (let i = 0; i < 22; i++) k.ball(Math.sin(i * 2.4) * 2.7 * Math.sqrt(i) * 0.9, 1.6, Math.cos(i * 2.4) * 2.7 * Math.sqrt(i) * 0.9, 0.24 + (i % 3) * 0.16, ["#ffe9a8", "#ffffff"]);
    for (let i = 0; i < 9; i++) k.rock(Math.sin(i * 0.7) * 14, 0.8, Math.cos(i * 0.7) * 14, 1.7, stone, i);
  },
  (k) => { // campfire of the wounded traveller
    for (let i = 0; i < 6; i++) k.rock(Math.sin(i * 1.05) * 3.4 + 8, 0.7, Math.cos(i * 1.05) * 3.4 + 2, 1.1, stone, i);
    k.cone(8, 0.8, 2, 2, 5.4, ["#ff5a1f", "#ffe27a"]);
    k.cone(-7, 0.4, -5, 8, 11, ["#ff8f5a", "#fff0c9"], [0, 0.4, 0], 5);
  },
];
export const traveller = () => {
  const k = person({ robe: ["#7a5a8c", "#d6b8e0"], trim: "#5b3a6c", sleeve: "#b594c4" });
  hair(k, ["#7d5a3a", "#b98a5c"]);
  k.box(1.3, 1, 2.6, 2, 1.6, 2, WHITE);
  return done(k);
};
export const merchant = () => {
  const k = person({ robe: ["#8a2f4c", "#ff9a5a"], wide: 1.25, skin: "#d79a6a", sleeve: "#ffcf7a" });
  k.ball(0, 14.4, -0.2, [4.2, 2.4, 4], ["#ff5a4e", "#ffd875"]);
  k.ball(0, 15.6, 3, 1, "#25d0b0");
  k.lathe(0, 8, 2.2, [[0, 0], [1.4, 1], [1.8, 2.4]], "#4a2c3f");
  return done(k);
};

// ---------- islands ----------
export const BIOMES = [
  { grass: ["#58b947", "#a4e35c"], lip: "#3f9c46", rock: ["#8a6a8f", "#b58a86", "#d9a987"], under: "#5b4a78" },
  { grass: ["#d9893f", "#f7c765"], lip: "#c46a34", rock: ["#b5493c", "#d96a43", "#f09a58"], under: "#6e2c4d" },
  { grass: ["#cfe4ff", "#ffffff"], lip: "#eaf6ff", rock: ["#5a6bb8", "#7d92d9", "#a5bdf0"], under: "#33397d" },
];
function land(k, R, b, seed) {
  const SEG = 26, wob = (i, j) => 1 + (noise(seed * 3.1 + (i % SEG) * 1.7) - 0.5) * 0.2 + (noise(seed + (i % SEG) * 5.3 + j * 11) - 0.5) * 0.12;
  const ring = (r, y, j) => Array.from({ length: SEG + 1 }, (_, i) => {
    const a = (i / SEG) * Math.PI * 2, q = r * R * wob(i, j > 2 ? j : 0);
    return [Math.sin(a) * q, y * (j > 2 ? 0.85 + noise(seed + i * 9 + j) * 0.3 : 1), Math.cos(a) * q];
  });
  const prof = [[0.55, 1], [0.96, 0.35], [1.02, -1.6], [0.93, -3], [0.84, -11], [0.6, -20], [0.42, -31], [0.18, -42], [0.02, -56]].map(([r, y], j) => ring(r, (y * (j > 2 ? R / 40 : 1)), j));
  // the lawn is smooth, so its normals point up
  const top = new Kit();
  const quad = (A, B, i) => [A[i], B[i], B[i + 1], A[i], B[i + 1], A[i + 1]];
  for (let i = 0; i < SEG; i++) top.tris([[0, 1.1, 0], prof[0][i], prof[0][i + 1], ...quad(prof[0], prof[1], i)], b.grass[1]);
  for (let i = 0; i < top.p.length; i += 3) {
    const x = top.p[i], z = top.p[i + 2];
    top.n[i] = (x / R) * 0.25;
    top.n[i + 1] = 0.97;
    top.n[i + 2] = (z / R) * 0.25;
  }
  for (const a of ["p", "n", "c"]) for (const v of top[a]) k[a].push(v);
  for (let j = 1; j < prof.length - 1; j++)
    for (let i = 0; i < SEG; i++) k.tris(quad(prof[j], prof[j + 1], i), j < 3 ? b.lip : j > 6 ? b.under : b.rock[(j + (noise(seed + i * 3 + j) > 0.7 ? 1 : 0)) % 3]);
  // turf hanging over the edge
  for (let i = 0; i < SEG * 2; i++) {
    const a = (i / (SEG * 2)) * Math.PI * 2, p = prof[2][Math.floor(i / 2)], q = prof[2][Math.floor(i / 2) + 1], m = i % 2 ? [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2] : p;
    k.cone(m[0] * 0.985, -0.9, m[2] * 0.985, 2.5 + noise(i + seed) * 1.6, 3.6 + noise(i * 3 + seed) * 5, b.lip, [Math.PI, a, 0], 7);
  }
}
function plant(k, region, x, z, i, s = 1) {
  const y = 0.6;
  if (region === 0) {
    const pink = i % 3 !== 0, c = pink ? ["#ff7fa6", "#ffd3dc"] : ["#3f9c46", "#a4e35c"];
    k.cyl(x, y, z, 1.1 * s, 7 * s, ["#6b3f4a", "#9c6a5c"], 0.7, [0.06, i, 0.08], 8);
    for (const [dx, dy, dz, r] of [[0, 10, 0, 4.4], [3, 8.6, 1, 3], [-3, 8.8, -0.8, 3.1], [0.6, 8, 3, 2.6], [-0.4, 13, -0.6, 2.8]]) k.ball(x + dx * s, y + dy * s, z + dz * s, r * s, c);
  } else if (region === 1) {
    if (i % 3 === 1) {
      k.crystal(x, y, z, 1.7 * s, 9 * s, ["#e08a1c", "#fff0b0"], [0.1, i, 0.1]);
      k.crystal(x + 2.4 * s, y, z + 1, 1.2 * s, 6 * s, ["#e08a1c", "#fff0b0"], [0.2, 0, -0.4]);
    } else {
      k.cyl(x, y, z, 1 * s, 9 * s, ["#5b2a3c", "#8f4a44"], 0.6, [0, 0, 0.14], 8);
      for (const [dx, dy, r] of [[-1, 10, 4.8], [3.2, 9, 3.4], [-4.4, 8.8, 3]]) k.ball(x + dx * s, y + dy * s, z, [r * s, r * 0.5 * s, r * s], ["#e0562b", "#ffc24a"]);
    }
  } else if (i % 4 === 1) {
    for (const [dx, h, t] of [[0, 9, 0], [2.4, 6, -0.4], [-2.2, 5, 0.4]]) k.crystal(x + dx * s, y, z, 1.4 * s, h * s, ["#4d9be8", "#eafcff"], [0.1, 0, t]);
  } else {
    k.cyl(x, y, z, 0.9 * s, 3 * s, "#4a3a66", 1, undefined, 8);
    [[4.4, 2.4, 6], [3.5, 5.6, 5.4], [2.4, 8.8, 5]].forEach(([r, h, t]) => (k.cone(x, y + h * s, z, r * s, t * s, ["#23508c", "#4d8fc4"], undefined, 9), k.cone(x, y + (h + t * 0.42) * s, z, r * 0.62 * s, t * 0.62 * s, "#ffffff", undefined, 9)));
  }
}
function tufts(k, region, R, seed, n) {
  for (let i = 0; i < n; i++) {
    const a = noise(seed + i * 7) * 6.283, d = R * (0.3 + noise(seed + i * 3) * 0.62), x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (region === 0 && i % 3 === 0) (k.cyl(x, 0.6, z, 0.12, 1.4, "#3f9c46"), k.ball(x, 2.2, z, 0.62, ["#ffffff", "#ffd875", "#ff8fb0"][i % 9 === 0 ? 0 : i % 2 ? 1 : 2]));
    else if (region === 2) k.ball(x, 0.4, z, [1.8, 0.8, 1.6], "#ffffff");
    else for (const s of [-1, 0, 1]) k.cone(x + s * 0.5, 0.4, z, 0.34, 2 + (i % 3) * 0.5, BIOMES[region].grass, [0, 0, -s * 0.35], 4);
  }
}
// the boss's seat: a castle per region
function keep(k, region, R) {
  const c = [["#b9a7cf", "#fffaf0"], ["#a8463a", "#f5b06a"], ["#5d86d6", "#eefaff"]][region], r = [["#178a7c", "#5fe8cb"], ["#5b2a4c", "#a8508c"], ["#2b3a94", "#8fb8ff"]][region], z = -R * 0.5;
  const tower = (x, dz, w, h) => {
    k.cyl(x, 0, z + dz, w, h, c, 0.9, undefined, 10);
    k.cyl(x, h, z + dz, w * 1.2, 2.4, c, 1.08, undefined, 10);
    k.cone(x, h + 2.2, z + dz, w * 1.4, h * 0.42, r, undefined, 10);
    k.ball(x, h * 1.42 + 2.4, z + dz, 1, GOLD);
    k.box(x, h * 0.62, z + dz + w * 0.84, w * 0.42, w * 0.8, 1, "#ffe9a8");
  };
  tower(0, -6, 9, 46);
  tower(-17, 0, 6, 30);
  tower(17, 0, 6, 33);
  tower(-29, 9, 4.4, 19);
  tower(29, 9, 4.4, 18);
  k.box(0, 0, z + 3, 38, 14, 7, c);
  for (let i = -4; i <= 4; i++) k.box(i * 4.3, 14, z + 5.6, 2.2, 2.4, 1.6, c);
  k.box(0, 0, z + 6.4, 9, 10, 1.4, INK);
  k.cyl(0, 10, z + 6, 4.5, 1.9, INK, 1, [Math.PI / 2, 0, 0]);
}
const clear = (x, z, R, type) => type === "boss" ? z > -R * 0.1 : Math.hypot(x, z) < R * 0.72;
export function island(type, region, seed) {
  const k = new Kit(true), R = type === "boss" ? 62 : type === "elite" ? 46 : type === "start" ? 42 : 39, b = BIOMES[region], parts = [];
  land(k, R, b, seed);
  tufts(k, region, R, seed, type === "boss" ? 46 : 26);
  // trees stand at the back, so the lawn stays free for whoever is on it
  for (let i = 0, n = 0; i < 40 && n < (type === "boss" ? 9 : 5); i++) {
    const a = Math.PI + (noise(seed + i * 13) - 0.5) * 3.6, d = R * (0.66 + noise(seed + i * 5) * 0.2), x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (type === "boss" && Math.abs(x) < 36) continue;
    if (n > 0 && noise(seed + i) < 0.3) continue;
    plant(k, region, x, z, i + Math.floor(seed), 0.85 + noise(i + seed * 2) * 0.5);
    n++;
  }
  for (let i = 0; i < 4; i++) {
    const a = noise(seed + i * 19) * 6.28, x = Math.sin(a) * R * 0.84, z = Math.cos(a) * R * 0.84;
    if (!clear(x, z, R, type)) k.rock(x, 1, z, [2.6 + (i % 2), 2, 2.3], b.rock, i + seed);
  }
  if (type === "chest") chest(k, 0, -10);
  if (type === "fountain") {
    const f = new Kit();
    fountain(f);
    for (let i = 0; i < f.p.length; i += 3) f.p[i + 2] -= 11;
    for (const a of ["p", "n", "c"]) for (const v of f[a]) k[a].push(v);
  }
  if (type === "battle") (banner(k, -24, -14, "#ff5a4e"), banner(k, 18, -14, "#ff5a4e"));
  if (type === "elite") {
    banner(k, -30, -14, "#7d3fd0", 26);
    banner(k, 24, -14, "#7d3fd0", 26);
    for (const s of [-1, 1]) (k.cyl(s * 14, 0, -26, 3, 17, stone, 0.85, undefined, 8), k.ball(s * 14, 19, -26, 2.2, ["#b05bff", "#ffd9f6"]));
    k.box(0, 16.4, -26, 34, 3, 5, stone);
  }
  if (type === "event") {
    for (const s of [-1, 1]) k.rock(s * 7, 6, -16, [2.4, 8, 2.4], stone, s + 4);
    k.rock(0, 14, -16, [10, 2.2, 3], stone, 3);
    const g = new Kit();
    g.crystal(0, -3, 0, 1.9, 6.4, ["#ff9c2b", "#fff6d0"]);
    parts.push({ geo: g.geometry(), at: [0, 7.6, -15], move: "gem" });
  }
  if (type === "start") {
    // a windmill in the meadows, a stone arch in the gorge, a beacon on the peaks
    if (region === 0) {
      k.cyl(0, 0, -20, 7, 22, ["#e6d6e6", "#fffaf0"], 0.66, undefined, 10);
      k.cone(0, 22, -20, 6, 7, ["#c9364a", "#ff7f6a"], undefined, 10);
      k.box(0, 0, -13.4, 3.6, 6, 1.4, WOOD);
      const v = new Kit();
      for (let i = 0; i < 4; i++) (v.box(0, 0, 0, 0.7, 17, 0.5, WOOD, [0, 0, i * 1.5708]), v.box(Math.cos(i * 1.5708) * 1.6 + Math.sin(-i * 1.5708) * 4, Math.sin(i * 1.5708) * 1.6 + Math.cos(i * 1.5708) * 4, 0.2, 3.4, 12, 0.3, "#fffaf0", [0, 0, i * 1.5708]));
      parts.push({ geo: v.geometry(), at: [0, 20, -14], move: "mill" });
    } else if (region === 1) {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.rock(s * (13 - i * 1.2), 3 + i * 6, -20, [5 - i * 0.4, 4.4, 4.6], b.rock, i + s);
      k.rock(0, 27, -20, [15, 4.4, 5], b.rock, 8);
    } else {
      k.cyl(0, 0, -20, 5, 24, ["#5d86d6", "#eefaff"], 0.7, undefined, 8);
      k.crystal(0, 24, -20, 3.2, 11, ["#5fd0ff", "#ffffff"]);
    }
  }
  if (type === "boss") keep(k, region, R);
  return { geo: k.geometry(), parts, R };
}
// a crumb of land with a tree or two, adrift in the background
export function islet(region, seed, R) {
  const k = new Kit(true);
  land(k, R, BIOMES[region], seed);
  for (let i = 0; i < 3; i++) plant(k, region, (noise(seed + i) - 0.5) * R, (noise(seed + i * 4) - 0.5) * R, i + Math.floor(seed), 0.9);
  tufts(k, region, R, seed, 8);
  return { geo: k.geometry(), parts: [] };
}
