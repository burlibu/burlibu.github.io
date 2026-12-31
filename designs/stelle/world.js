// The 3D world: a chain of floating islands under a tarot-card sky, drawn in cel
// shading with ink outlines. It never touches the rules: script.js tells it what
// happened (`setMap`, `travel`, `stage`, `strike`, `wish`) and asks where things are
// on screen (`where`). Everything that moves is a tween on the render loop's clock.
import * as THREE from "three";
import { Kit, noise, outlineNormals } from "./kit.js";
import { HEROES, WEAPONS, EVENT_PROPS, PAL, foe as foeModel, island, islet, merchant, traveller } from "./models.js";

const TAU = Math.PI * 2, FOV = 36;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const outBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const FLOATS = ["Mago dell'abisso", "Spettro di brina", "Spirito del tuono", "Sentinella runica", "Drago dei venti"];

// sky, light and cloud colours per region: [night, day]
const SKY = [
  [
    { top: "#0d1240", mid: "#27357f", low: "#2b8f9c", neb: "#7a56e0", cloud: ["#31508f", "#9fd8e0"], disc: "#ffeeb8", line: "#f0c674", key: "#fff0d8", hemi: ["#8ea2ff", "#51358c"], stars: 1 },
    { top: "#2f8fe0", mid: "#8fd2f2", low: "#fff2cc", neb: "#ffffff", cloud: ["#a9cdf0", "#ffffff"], disc: "#fff6cf", line: "#ffffff", key: "#fff6e2", hemi: ["#d5ecff", "#a8a0dc"], stars: 0 },
  ],
  [
    { top: "#1c0d38", mid: "#6b1f58", low: "#ee6f3c", neb: "#ff8a4c", cloud: ["#7a2a5c", "#ffa46b"], disc: "#ffd9a0", line: "#ffc46b", key: "#ffe6c8", hemi: ["#e08aff", "#7a2a5c"], stars: 1 },
    { top: "#e98644", mid: "#fbc27a", low: "#fff0c2", neb: "#fff3d6", cloud: ["#eaa06a", "#fff4da"], disc: "#fffbe0", line: "#fff6d8", key: "#fff2d6", hemi: ["#ffe6c2", "#c98a9c"], stars: 0 },
  ],
  [
    { top: "#0a0f3a", mid: "#22409c", low: "#6cc4ee", neb: "#54e0c0", cloud: ["#3b62b8", "#d6f2ff"], disc: "#f2fbff", line: "#bfe6ff", key: "#f2f6ff", hemi: ["#9fb8ff", "#3c3f9c"], stars: 1 },
    { top: "#5b9fe8", mid: "#b8dcfa", low: "#ffffff", neb: "#ffffff", cloud: ["#b4cff0", "#ffffff"], disc: "#ffffff", line: "#ffffff", key: "#ffffff", hemi: ["#e6f2ff", "#a5b4e6"], stars: 0 },
  ],
];
const RARE = { 3: "#7fb4ff", 4: "#c08bff", 5: "#ffd45e" };

const SKY_FRAG = `
uniform vec3 uTop, uMid, uLow, uNeb, uDisc, uLine, uMoon; uniform float uT, uStars; varying vec3 vD;
float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float band(float v, float at, float w){ float d = fwidth(v) * 1.2; return smoothstep(w + d, w, abs(v - at)); }
void main(){
  vec3 d = normalize(vD); float e = asin(clamp(d.y, -1., 1.));
  vec3 c = mix(uLow, uMid, smoothstep(-.85, -.2, e)); c = mix(c, uTop, smoothstep(-.28, .42, e));
  vec3 q = d * 2.6 + vec3(uT * .006, 0., 0.);
  float f = n(q + 1.6 * n(q * 1.7)) * .6 + n(q * 3.1) * .28 + n(q * 7.) * .12;
  c = mix(c, uNeb, (smoothstep(.5, .54, f) * .13 + smoothstep(.6, .63, f) * .13 + smoothstep(.69, .71, f) * .12));
  if (uStars > 0.) {
    for (int k = 0; k < 2; k++) {
      vec3 g = d * (k == 0 ? 34. : 70.), i = floor(g), p = fract(g) - .5; float r = h(i + 3.);
      if (r > (k == 0 ? .955 : .93)) c += uStars * vec3(1., .94, .82) * smoothstep(.16, .0, length(p)) * (.5 + .5 * sin(uT * 1.4 + r * 900.));
    }
  }
  // the great disc of a tarot card: rings, rays and dashes engraved around it
  vec3 rt = normalize(cross(vec3(0., 1., 0.), uMoon)), up = cross(uMoon, rt); float m = dot(d, uMoon);
  if (m > .3) {
    vec2 u = vec2(dot(d, rt), dot(d, up)) / m / .145; float r = length(u), a = atan(u.y, u.x) + uT * .012, aa = fwidth(r) * 1.3;
    float w = abs(fract(a / 6.2832 * 16.) - .5) * 2., w2 = abs(fract(a / 6.2832 * 16. + .5) - .5) * 2.;
    float ink = band(r, 1.16, .012) + band(r, 2.02, .008) + band(r, 2.1, .022) + band(r, 2.9, .006);
    ink += smoothstep(aa, -aa, r - (1.24 + .66 * w * w)) * step(1.2, r) * .8;
    ink += band(r, 1.24 + .42 * w2, .012) * step(1.22, r) * .6;
    ink += step(.8, fract(a / 6.2832 * 72.)) * smoothstep(aa, -aa, abs(r - 2.24) - .07) * .8;
    c = mix(c, uLine, clamp(ink, 0., 1.) * mix(.85, .62, uStars));
    c += uDisc * .2 * exp(-max(r - 1., 0.) * 1.5) * (.4 + .6 * uStars);
    float disc = smoothstep(aa, -aa, r - 1.);
    float shade = smoothstep(.0, .03, length(u - vec2(-.42, .2)) - .98) * uStars;
    float cr = smoothstep(.0, .02, .2 - length(u - vec2(.3, .42))) + smoothstep(.0, .02, .12 - length(u - vec2(-.1, -.36))) + smoothstep(.0, .02, .09 - length(u - vec2(-.45, .3)));
    vec3 face = mix(uDisc, uLine, cr * .35 * uStars); face = mix(face, mix(uMid, uLine, .35), shade * .72);
    c = mix(c, face, disc);
  }
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

const STAR_VERT = `attribute vec3 aCol; attribute vec3 aDat; uniform float uT, uPx; varying vec4 vC;
void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p;
  float tw = .72 + .28 * sin(uT * 3. + aDat.z); gl_PointSize = clamp(aDat.x * tw * uPx / -p.z, 1.5, uPx * .034); vC = vec4(aCol, aDat.y); }`;
const STAR_FRAG = `varying vec4 vC; void main(){ vec2 p = abs(gl_PointCoord * 2. - 1.); float a = sqrt(p.x) + sqrt(p.y), r = length(p);
  float core = smoothstep(1.06, .92, a), glow = exp(-r * 4.2) * .5 * smoothstep(1., .7, r);
  gl_FragColor = vec4(mix(vC.rgb, vec3(1.), core * .45), clamp(core + glow, 0., 1.) * vC.a); if (gl_FragColor.a < .01) discard;
  #include <colorspace_fragment>
}`;

export function createWorld(canvas, G, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 2, 6000);
  scene.fog = new THREE.Fog("#ffffff", 700, 2300);
  const time = { value: 0 }, px = { value: 1 };

  // ---------- light and materials ----------
  const hemi = new THREE.HemisphereLight("#fff", "#fff", 1.55), key = new THREE.DirectionalLight("#fff", 2.3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.7;
  scene.add(hemi, key, key.target);
  const ramp = new THREE.DataTexture(new Uint8Array([70, 70, 175, 255, 255].flatMap((v) => [v, v, v, 255])), 5, 1);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  const rim = { value: new THREE.Color("#ffffff") };
  const toon = () => {
    const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uRim = rim;
      sh.fragmentShader = sh.fragmentShader
        .replace("void main() {", "uniform vec3 uRim;\nvoid main() {")
        .replace("#include <opaque_fragment>", "float rimF = 1. - max(dot(normalize(vViewPosition), normal), 0.);\noutgoingLight += uRim * diffuseColor.rgb * smoothstep(.66, .7, rimF) * .32 * smoothstep(-.3, .4, normal.y);\n#include <opaque_fragment>");
    };
    m.customProgramCacheKey = () => "stelle-toon";
    return m;
  };
  const land = toon();
  const inkU = { uFog: { value: scene.fog.color }, uInk: { value: new THREE.Color("#2a1533") } };
  const ink = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: inkU,
    vertexShader: `attribute vec3 aOut; varying float vF; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * aOut);
      p.xyz += n * min(.42, -p.z * .0017); vF = smoothstep(500., 2300., -p.z); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 uFog, uInk; varying float vF; void main(){ gl_FragColor = vec4(mix(uInk, uFog, vF), 1.);
      #include <colorspace_fragment>
    }`,
  });

  const solid = (geo, mat) => {
    if (!geo.attributes.aOut) outlineNormals(geo);
    const m = new THREE.Mesh(geo, mat), o = new THREE.Mesh(geo, ink);
    m.castShadow = m.receiveShadow = true;
    m.add(o);
    return m;
  };
  // a model in the scene: `body` breathes, `parts` keep moving
  function build(model, mat) {
    const g = new THREE.Group(), body = new THREE.Group();
    body.add(solid(model.geo, mat));
    const parts = model.parts.map((p, i) => {
      const m = solid(p.geo, mat);
      m.position.set(...p.at);
      body.add(m);
      return { m, move: p.move, y: p.at[1], ph: i };
    });
    g.add(body);
    return Object.assign(g, { userData: { body, parts, mat, R: model.R, ph: Math.random() * 9 } });
  }
  function moveParts(u, t) {
    for (const { m, move, y, ph } of u.parts) {
      if (move === "spin") m.rotation.y = t * 0.9;
      else if (move === "back") m.rotation.y = -t * 0.7;
      else if (move === "mill") m.rotation.z = t * 0.6;
      else if (move === "gem") (m.rotation.y = t), (m.position.y = y + Math.sin(t * 1.6) * 1.1);
      else if (move === "bob") m.position.y = y + Math.sin(t * 1.3) * 0.5;
      else if (move === "wag") m.rotation.y = Math.sin(t * 3) * 0.4;
      else {
        const f = move.startsWith("flap"), a = Math.sin(t * (f ? 3.2 : 1.7) + ph * (f ? 0 : 1)) * (f ? 0.34 : 0.13);
        m.rotation.z = move.endsWith("L") ? -a : a;
      }
    }
  }
  const drop = (g) => g && (scene.remove(g), g.traverse((o) => o.isMesh && o.material === ink && o.geometry.dispose()));

  // ---------- sky ----------
  const skyU = Object.fromEntries(["uTop", "uMid", "uLow", "uNeb", "uDisc", "uLine"].map((k) => [k, { value: new THREE.Color() }]));
  Object.assign(skyU, { uT: time, uStars: { value: 1 }, uMoon: { value: new THREE.Vector3(0, 0, -1) } });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 32, 20),
    new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: skyU, vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: SKY_FRAG })
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  // cel clouds under and between the islands
  const cloudU = { uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uFog: inkU.uFog };
  const puff = new Kit(true);
  [[0, 0, 0, 13], [13, -2, 2, 10], [-14, -2, -1, 11], [24, -5, 0, 7], [-25, -5, 1, 7], [5, 5, -4, 9], [-6, 3, 5, 9]].forEach(([x, y, z, r]) => puff.ball(x, y, z, [r * 1.25, r * 0.8, r], "#fff"));
  const clouds = new THREE.InstancedMesh(
    puff.geometry(),
    new THREE.ShaderMaterial({
      uniforms: cloudU,
      vertexShader: `varying float vY; varying float vF; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vec4 p = viewMatrix * w; vY = normal.y * .75 + position.y * .022; vF = smoothstep(500., 1900., -p.z); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform vec3 uLow, uHigh, uFog; varying float vY, vF; void main(){ float a = fwidth(vY); float t = .34 * smoothstep(-.35 - a, -.35 + a, vY) + .33 * smoothstep(.12 - a, .12 + a, vY) + .33 * smoothstep(.55 - a, .55 + a, vY);
        gl_FragColor = vec4(mix(mix(uLow, uHigh, t), uFog, vF * .8), 1.);
        #include <colorspace_fragment>
      }`,
    }),
    110
  );
  clouds.frustumCulled = false;
  scene.add(clouds);
  let cloudSeats = [];
  const O = new THREE.Object3D();
  function placeClouds(t) {
    cloudSeats.forEach((c, i) => {
      O.position.set(c.x + Math.sin(t * 0.03 + i) * 26, c.y + Math.sin(t * 0.2 + i * 2) * 2, c.z);
      O.scale.setScalar(c.s);
      O.rotation.y = c.r;
      O.updateMatrix();
      clouds.setMatrixAt(i, O.matrix);
    });
    clouds.instanceMatrix.needsUpdate = true;
  }

  // ---------- star points: bridges, motes, sparks ----------
  const starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time, uPx: px }, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG });
  function starCloud(n) {
    const g = new THREE.BufferGeometry();
    for (const [k, s] of [["position", 3], ["aCol", 3], ["aDat", 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
    const p = new THREE.Points(g, starMat);
    p.frustumCulled = false;
    p.renderOrder = 5;
    scene.add(p);
    const [pos, col, dat] = ["position", "aCol", "aDat"].map((k) => g.attributes[k]);
    return {
      n,
      set(i, x, y, z, c, size, a, ph = i) {
        pos.setXYZ(i, x, y, z);
        if (c) col.setXYZ(i, c.r, c.g, c.b);
        dat.setXYZ(i, size, a, ph);
      },
      flush() {
        pos.needsUpdate = col.needsUpdate = dat.needsUpdate = true;
      },
    };
  }
  const bridges = starCloud(1400), motes = starCloud(160), sparks = starCloud(700);
  const GOLDC = new THREE.Color("#ffd875"), WHITEC = new THREE.Color("#fffaf0"), DIM = new THREE.Color("#b9b6f0");
  const seeds = Array.from({ length: 160 }, (_, i) => [noise(i) - 0.5, noise(i + 40) - 0.5, noise(i + 90) - 0.5, noise(i + 7)]);
  const pool = Array.from({ length: 700 }, () => ({ life: 0 }));
  let nextSpark = 0;
  function spark(at, v, c, size, life, g = -30) {
    const p = pool[(nextSpark = (nextSpark + 1) % pool.length)];
    Object.assign(p, { x: at.x, y: at.y, z: at.z, vx: v[0], vy: v[1], vz: v[2], c, size, life, max: life, g });
  }
  function burstOf(at, el, n = 40, power = 34) {
    const c = [new THREE.Color(el ? PAL[el][0] : "#ffd875"), new THREE.Color(el ? PAL[el][1] : "#ffffff")];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, b = Math.random() * 1.8 - 0.5, p = power * (0.35 + Math.random());
      spark(at, [Math.cos(a) * Math.cos(b) * p, Math.sin(b) * p + power * 0.4, Math.sin(a) * Math.cos(b) * p], c[i % 2], 2.6 + Math.random() * 3.4, 0.5 + Math.random() * 0.6);
    }
  }

  // ---------- tweens ----------
  let tweens = [], clock = 0;
  const tween = (ms, step, { delay = 0, end, ease = smooth } = {}) => void tweens.push({ t0: clock + delay / 1000, d: ms / 1000, step, end, ease });
  const after = (ms, fn) => tween(0, () => {}, { delay: ms, end: fn });
  function runTweens() {
    const now = tweens;
    tweens = [];
    const keep = now.filter((w) => {
      if (clock < w.t0) return true;
      const f = w.d ? clamp((clock - w.t0) / w.d, 0, 1) : 1;
      w.step(w.ease(f), f);
      if (f < 1) return true;
      if (w.end) w.end();
      return false;
    });
    tweens = keep.concat(tweens);
  }

  // ---------- the region ----------
  let s = null, region = -1, night = true, W = 1, H = 1, portrait = false, seats = [], isles = [], far = [];
  const heroModels = {}, foeModels = {}, islandCache = new Map();
  const heroGeo = (id) => heroModels[id] || (heroModels[id] = HEROES[id]());
  const seat = (n) => {
    const y = n.layer * 7 + (noise(n.id * 3.7 + s.seed % 97) - 0.5) * 26;
    return portrait ? new THREE.Vector3((n.y - 280) * 0.5, y, 300 - n.x) : new THREE.Vector3(n.x - 500, y, (n.y - 280) * 0.78);
  };
  function place() {
    seats = s.map.map(seat);
    isles.forEach((g, i) => g.position.copy(seats[i]));
    const span = portrait ? [700, 1500, -260] : [1700, 1100, -160];
    cloudSeats = Array.from({ length: clouds.count }, (_, i) => {
      const a = noise(i * 3 + region), b = noise(i * 7 + 2 + region), back = i % 4 === 0;
      return back
        ? { x: (a - 0.5) * 3200, y: -60 + b * 90, z: span[2] - 500 - b * 700, s: 3 + a * 3.4, r: b * 0.6 }
        : { x: (a - 0.5) * span[0], y: -118 - noise(i + 31) * 80, z: span[2] + (b - 0.5) * span[1], s: 1.3 + noise(i * 5) * 2, r: b * 0.8 };
    });
    far.forEach((g, i) => {
      const side = i % 2 ? 1 : -1;
      if (portrait) g.position.set(side * (230 + noise(i) * 160), -70 + noise(i * 3) * 130, -100 - i * 130);
      else g.position.set((i / (far.length - 1) - 0.5) * 1500, -50 + noise(i * 3 + 1) * 130, -390 - noise(i) * 330);
    });
    bridge();
  }
  function setMap(state) {
    s = state;
    [...isles, ...far].forEach(drop);
    const changed = region !== s.region;
    region = s.region;
    isles = s.map.map((n) => {
      const g = build(island(n.type, region, (s.seed % 50) + n.id * 2.3 + region * 9), land);
      scene.add(g);
      return g;
    });
    far = Array.from({ length: 7 }, (_, i) => {
      const g = build(islet(region, i * 3.1 + region + 2, 15 + noise(i) * 13), land);
      scene.add(g);
      return g;
    });
    place();
    if (changed) paintSky();
    clearStage();
    party();
    const h = seats[s.at];
    walkers(h);
    look("map", true);
  }
  function paintSky() {
    const c = SKY[region][night ? 0 : 1];
    skyU.uTop.value.set(c.top);
    skyU.uMid.value.set(c.mid);
    skyU.uLow.value.set(c.low);
    skyU.uNeb.value.set(c.neb);
    skyU.uDisc.value.set(c.disc);
    skyU.uLine.value.set(c.line);
    skyU.uStars.value = c.stars;
    cloudU.uLow.value.set(c.cloud[0]);
    cloudU.uHigh.value.set(c.cloud[1]);
    scene.fog.color.set(c.mid);
    hemi.color.set(c.hemi[0]);
    hemi.groundColor.set(c.hemi[1]);
    hemi.intensity = night ? 1.5 : 1.75;
    key.color.set(c.key);
    key.intensity = night ? 2.2 : 2.35;
    rim.value.set(night ? c.neb : "#ffffff");
  }

  // the star bridges, brighter where the company walked and where it can go
  function bridge() {
    let i = 0;
    const open = G.options(s), at = new THREE.Vector3();
    s.map.forEach((n) =>
      n.next.forEach((m) => {
        const a = seats[n.id], b = seats[m], walked = n.done && s.map[m].done, on = n.id === s.at && open.includes(m), L = a.distanceTo(b);
        const ra = isles[n.id].userData.R || 38, step = on ? 7 : 10;
        for (let d = ra; d < L - 38 && i < bridges.n; d += step) {
          const t = d / L;
          at.lerpVectors(a, b, t);
          at.y += Math.sin(t * Math.PI) * 9 + 1;
          bridges.set(i, at.x, at.y, at.z, on ? WHITEC : walked ? GOLDC : DIM, on ? 9 : walked ? 7 : 4.4, on ? 1 : walked ? 0.9 : 0.5, on ? -t * 16 : i * 1.7);
          i++;
        }
      })
    );
    for (; i < bridges.n; i++) bridges.set(i, 0, -9999, 0, null, 0, 0);
    bridges.flush();
  }

  // ---------- figures ----------
  const people = {}; // hero id -> figure
  function party() {
    for (const id in people) if (!s.party.includes(id)) (drop(people[id]), delete people[id]);
    for (const id of s.party)
      if (!people[id]) {
        const g = build(heroGeo(id), toon());
        people[id] = g;
        scene.add(g);
        const h = seats[s.at];
        g.position.copy(h);
        if (!mode.startsWith("wish")) burstOf(h.clone().setY(h.y + 10), G.HEROES[id].el, 24, 22);
      }
  }
  // the marching order on an island in the map view
  const post = (i) => [[9, 12], [-3, 17], [-14, 11], [2, 5]][i] || [0, 10];
  function walkers(h) {
    s.party.forEach((id, i) => {
      const [x, z] = post(i), g = people[id];
      g.position.set(h.x + x, h.y + 0.8, h.z + z);
      g.rotation.set(0, 0.35, 0);
      g.scale.setScalar(1.15);
    });
  }
  // hop along the bridge to another island; resolves when everybody has landed
  function travel(id, done) {
    const to = seats[id], start = s.party.map((p) => people[p].position.clone());
    bridge();
    if (reduced) return walkers(to), look("map", true), done();
    look("walk");
    const T = 1250;
    s.party.forEach((p, i) => {
      const g = people[p], [x, z] = post(i), end = new THREE.Vector3(to.x + x, to.y + 0.8, to.z + z), a = Math.atan2(end.x - start[i].x, end.z - start[i].z);
      tween(T, (e, f) => {
        g.position.lerpVectors(start[i], end, e);
        g.position.y += Math.sin(f * Math.PI) * 14 + Math.abs(Math.sin(f * Math.PI * 5)) * 7;
        g.rotation.y = a;
        if (f < 0.95 && Math.random() < 0.6) spark(g.position, [Math.random() * 8 - 4, 4, Math.random() * 8 - 4], GOLDC, 4, 0.8, -12);
      }, { delay: i * 90 });
    });
    after(T + s.party.length * 90, done);
  }

  // ---------- the stage: a fight or a meeting on the present island ----------
  let stageKind = null, enemy = null, props = [], fight = null;
  const heroSpot = (i, active) => (active ? [-11, 7] : [[-25, 14], [-27, 1], [-19, -7], [-34, 7]][i]);
  function clearStage() {
    drop(enemy);
    props.forEach(drop);
    enemy = null;
    props = [];
    fight = null;
    stageKind = null;
    [aura, ice, dome2, mark].forEach((m) => (m.visible = false));
  }
  const at = () => seats[s.at];
  function stand(id, i, active, quick) {
    const g = people[id], [x, z] = heroSpot(i, active), h = at(), a = g.position.clone(), b = new THREE.Vector3(h.x + x, h.y + 0.8, h.z + z);
    const ko = s.roster[id].hp <= 0, r0 = g.rotation.y, tilt = g.rotation.x;
    tween(quick ? 0 : 380, (e, f) => {
      g.position.lerpVectors(a, b, e);
      g.position.y += Math.sin(f * Math.PI) * (a.distanceTo(b) > 2 ? 4 : 0) + (ko ? 1.6 * e : 0);
      g.rotation.y = r0 + (0.8 - r0) * e;
      g.rotation.x = tilt + ((ko ? -1.45 : 0) - tilt) * e;
      g.scale.setScalar(1.15);
    });
  }
  function formation(active, quick) {
    let k = 0;
    s.party.forEach((id) => stand(id, id === active ? 0 : k++, id === active, quick));
  }
  function stage(kind, data, quick) {
    clearStage();
    stageKind = kind;
    const h = at();
    if (kind === "battle") {
      const f = data.foe, z = { battle: 1.15, elite: 1.3, boss: 1.35 }[data.kind];
      fight = data;
      enemy = build(foeModels[f.name] || (foeModels[f.name] = foeModel(f.name, f.el)), toon());
      enemy.userData.floats = FLOATS.includes(f.name);
      enemy.userData.z = z;
      const spot = new THREE.Vector3(h.x + (data.kind === "boss" ? 22 : 17), h.y + 0.8, h.z + (data.kind === "boss" ? 4 : 0));
      enemy.userData.home = spot;
      enemy.position.copy(spot);
      enemy.rotation.y = data.kind === "boss" ? -0.45 : -0.6;
      scene.add(enemy);
      tween(quick ? 0 : 620, (e) => {
        enemy.scale.setScalar(Math.max(0.001, z * e));
      }, { ease: outBack, delay: quick ? 0 : 250 });
      if (!quick) after(300, () => burstOf(spot.clone().setY(spot.y + 8), f.el, 60, 40));
      formation(data.active, quick);
      look(data.kind === "boss" ? "boss" : "battle", quick);
      status(data);
    } else {
      if (data >= 0) {
        const k = new Kit();
        EVENT_PROPS[data](k);
        props.push(build({ geo: k.geometry(), parts: [] }, land));
        props[0].position.set(h.x + 13, h.y + 0.6, h.z + 2);
        if (data === 1 || data === 4) {
          const who = build(data === 1 ? merchant() : traveller(), land);
          who.position.set(h.x + (data === 1 ? 5 : 4), h.y + (data === 1 ? 0.8 : -1.5), h.z + (data === 1 ? 11 : 9));
          who.rotation.y = -0.6;
          props.push(who);
        }
        props.forEach((p) => {
          scene.add(p);
          tween(quick ? 0 : 520, (e) => p.scale.setScalar(Math.max(0.001, e)), { ease: outBack, delay: quick ? 0 : 120 });
        });
      }
      formation(null, quick);
      look("scene", quick);
    }
  }

  // aura ring, ice, shield and the marker under whoever is in front
  const flat = (geo, color, opacity) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    m.visible = false;
    m.renderOrder = 3;
    scene.add(m);
    return m;
  };
  function starRing(r0, r1, n) {
    const v = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU, b = ((i + 1) / (n * 2)) * TAU, o = (j) => (j % 2 ? r1 * 0.82 : r1);
      const P = (t, r) => [Math.sin(t) * r, 0, Math.cos(t) * r];
      v.push(...P(a, r0), ...P(a, o(i)), ...P(b, o(i + 1)), ...P(a, r0), ...P(b, o(i + 1)), ...P(b, r0));
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  }
  const aura = flat(starRing(0.82, 1.12, 16), "#fff", 0.95), mark = flat(starRing(0.72, 1.2, 8), "#ffe08a", 0.9);
  const dome2 = flat(new THREE.IcosahedronGeometry(1, 1), "#ffd45e", 0.28);
  const iceKit = new Kit();
  for (let i = 0; i < 9; i++) iceKit.crystal(Math.sin(i * 0.7) * 0.75, -0.05, Math.cos(i * 0.7) * 0.75, 0.24, 0.9 + (i % 3) * 0.35, ["#5fc4f5", "#f2fdff"], [Math.cos(i * 0.7) * 0.22, 0, -Math.sin(i * 0.7) * 0.22]);
  const ice = new THREE.Mesh(iceKit.geometry(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, transparent: true, opacity: 0.82 }));
  ice.visible = false;
  scene.add(ice);
  function status(b) {
    if (!enemy) return;
    const f = b.foe, p = enemy.userData.home, z = enemy.userData.z;
    aura.visible = !!f.aura;
    if (f.aura) aura.material.color.set(G.EL[f.aura].color);
    aura.position.set(p.x, p.y + 0.5, p.z);
    aura.scale.setScalar(12 * z);
    const wasIce = ice.visible;
    ice.visible = !!f.frozen;
    ice.position.set(p.x, p.y, p.z);
    if (f.frozen && !wasIce) tween(260, (e) => ice.scale.setScalar(11 * z * Math.max(0.01, e)), { ease: outBack });
    dome2.visible = b.shield > 0;
    mark.visible = true;
  }

  // ---------- blows ----------
  const RISE = { cryo: 1, geo: 1, dendro: 1, pyro: 1 };
  const spikeGeo = {};
  function spikes(el) {
    if (spikeGeo[el]) return spikeGeo[el];
    const k = new Kit();
    if (el === "geo") k.rock(0, 0.5, 0, [0.42, 0.9, 0.42], PAL.geo, 3);
    else if (el === "dendro") (k.cone(0, 0, 0, 0.3, 1.2, PAL.dendro, [0.1, 0, 0.12], 7), k.ball(0.28, 0.5, 0, [0.34, 0.12, 0.2], PAL.dendro, [0, 0, 0.6]), k.ball(-0.24, 0.75, 0, [0.3, 0.1, 0.18], PAL.dendro, [0, 0, -0.6]));
    else if (el === "pyro") (k.cone(0, 0, 0, 0.42, 1.25, ["#ff4a1f", "#ffd45e"], [0, 0, 0.08]), k.cone(0.2, 0, 0.12, 0.24, 0.8, ["#ff8a2b", "#fff0a8"], [0, 0, -0.25]));
    else k.crystal(0, 0, 0, 0.3, 1.2, PAL[el]);
    return (spikeGeo[el] = outlineNormals(k.geometry()));
  }
  const shotMat = toon();
  function erupt(el, p, big) {
    const n = big ? 16 : 7;
    for (let i = 0; i < n; i++) {
      const m = solid(spikes(el), shotMat), a = i * 2.4, r = Math.sqrt(i / n) * (big ? 17 : 9), z = (big ? 13 : 9) * (1.15 - r / 30) * (0.8 + noise(i) * 0.5);
      m.position.set(p.x + Math.sin(a) * r, p.y, p.z + Math.cos(a) * r);
      m.rotation.set(Math.cos(a) * r * 0.025, a, -Math.sin(a) * r * 0.025);
      m.scale.setScalar(0.001);
      scene.add(m);
      tween(big ? 900 : 620, (e, f) => m.scale.set(z, z * Math.max(0.001, f < 0.25 ? outBack(f / 0.25) : f > 0.7 ? 1 - (f - 0.7) / 0.3 : 1), z), { delay: i * (big ? 22 : 12), ease: (t) => t, end: () => scene.remove(m) });
    }
  }
  function bolts(p, n) {
    for (let i = 0; i < n; i++) {
      const v = [], x0 = (noise(i + clock) - 0.5) * (n > 1 ? 26 : 2), z0 = (noise(i * 3 + clock) - 0.5) * 14;
      let x = x0 + 8, y = 70;
      while (y > 0) {
        const nx = y < 9 ? x0 : x + (Math.random() - 0.5) * 13, ny = Math.max(0, y - 9), w = 1.3;
        v.push(x - w, y, z0, x + w, y, z0, nx + w, ny, z0, x - w, y, z0, nx + w, ny, z0, nx - w, ny, z0);
        x = nx;
        y = ny;
      }
      const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      const m = flat(g, "#e3c9ff", 1);
      m.position.copy(p);
      tween(330, (e, f) => ((m.visible = true), (m.material.opacity = f < 0.5 ? 1 : 2 - 2 * f)), { delay: i * 110, end: () => (scene.remove(m), g.dispose()) });
      after(i * 110, () => burstOf(new THREE.Vector3(p.x + x0, p.y + 1, p.z + z0), "electro", 16, 26));
    }
  }
  function whirl(el, p, big) {
    for (let i = 0; i < (big ? 7 : 4); i++) {
      const m = flat(new THREE.TorusGeometry(1, 0.09, 6, 30, 4.7), PAL[el][i % 2], 0.95), r = (big ? 6 : 5) + i * (big ? 2.4 : 1.6);
      tween(big ? 1000 : 640, (e, f) => {
        m.visible = true;
        m.position.set(p.x, p.y + 1 + i * (big ? 4.2 : 3) * Math.min(1, f * 3), p.z);
        m.rotation.set(Math.PI / 2, 0, -f * 15 - i);
        m.scale.setScalar(r * (0.4 + 0.6 * Math.min(1, f * 4)) * (f > 0.75 ? 1 + (f - 0.75) * 2 : 1));
        m.material.opacity = f > 0.75 ? (1 - f) * 4 : 0.95;
      }, { delay: i * 40, ease: (t) => t, end: () => (scene.remove(m), m.geometry.dispose()) });
    }
  }
  function wave(p, el, r) {
    const m = flat(starRing(0.86, 1, 24), G.EL[el].color, 0.9);
    tween(560, (e, f) => {
      m.visible = true;
      m.position.set(p.x, p.y + 0.7, p.z);
      m.scale.setScalar(4 + e * r);
      m.material.opacity = 0.9 * (1 - f);
    }, { end: () => (scene.remove(m), m.geometry.dispose()) });
  }
  function element(el, p, big) {
    if (!el) return burstOf(p.clone().setY(p.y + 8), null, 22, 30);
    if (RISE[el]) erupt(el, p, big);
    else if (el === "electro") bolts(p, big ? 6 : 2);
    else whirl(el, p, big);
    wave(p, el, big ? 40 : 22);
    burstOf(p.clone().setY(p.y + 8), el, big ? 90 : 44, big ? 52 : 36);
  }
  let shake = 0;
  function flash(g, c = "#ffffff") {
    const m = g.userData.mat;
    m.emissive.set(c);
    tween(260, (e) => (m.emissiveIntensity = 0.85 * (1 - e)));
  }
  const knock = (g, dx) => {
    const x = g.position.x;
    tween(300, (e, f) => (g.position.x = x + Math.sin(f * Math.PI) * dx));
  };
  // play one exchange. `hits` are the engine's fx; `on(hit, i)` fires as each lands
  function strike({ actor, action, el, hits, killed }, on, end) {
    if (reduced) return hits.forEach(on), after(250, end);
    const g = people[actor], home = g.position.clone(), p = enemy.userData.home, big = action === "burst";
    const mine = hits.filter((x) => x.to === "foe"), theirs = hits.filter((x) => x.to !== "foe");
    let t = action === "attack" ? 300 : big ? 780 : 460;
    if (action === "attack") {
      const near = new THREE.Vector3(p.x - 13 * enemy.userData.z, home.y, p.z + 4);
      tween(t, (e, f) => (g.position.lerpVectors(home, near, e), (g.position.y += Math.sin(f * Math.PI) * 5)));
      tween(320, (e, f) => (g.position.lerpVectors(near, home, e), (g.position.y += Math.sin(f * Math.PI) * 5)), { delay: t + 120 });
      const arc = flat(new THREE.TorusGeometry(1, 0.13, 4, 26, 2.6), "#fff6d8", 1);
      tween(230, (e, f) => {
        arc.visible = true;
        arc.position.set(p.x - 4, p.y + 9, p.z + 9);
        arc.rotation.set(0.3, 0.2, 2.4 - e * 3.4);
        arc.scale.set(11, 11, 11 * (1 - f));
        arc.material.opacity = 1 - f * f;
      }, { delay: t - 60, end: () => (scene.remove(arc), arc.geometry.dispose()) });
    } else {
      // gather, leap, let go
      const from = home.clone().setY(home.y + 13);
      if (big) look("burst");
      tween(t - 160, (e, f) => {
        g.position.y = home.y + Math.sin(Math.min(1, f * 1.4) * Math.PI * 0.5) * (big ? 9 : 4);
        g.rotation.y = 0.8 + (big ? e * TAU : 0);
        const a = f * 30;
        spark(from.clone().add(new THREE.Vector3(Math.cos(a) * 7 * (1 - f), (1 - f) * 8 - 3, Math.sin(a) * 7 * (1 - f))), [0, 6, 0], new THREE.Color(PAL[el][1]), 5, 0.35, 0);
      });
      tween(170, (e) => {
        const q = from.clone().lerp(new THREE.Vector3(p.x, p.y + 8, p.z), e);
        q.y += Math.sin(e * Math.PI) * 6;
        for (let i = 0; i < 3; i++) spark(q, [Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5], new THREE.Color(PAL[el][i % 2]), 8, 0.35, 0);
      }, { delay: t - 170 });
      tween(260, (e) => (g.position.y = home.y + (big ? 9 : 4) * (1 - e)), { delay: t + 60, end: () => (g.rotation.y = 0.8) });
      if (big) after(t + 620, () => mode === "burst" && look(fight && fight.kind === "boss" ? "boss" : "battle"));
    }
    mine.forEach((x, i) =>
      after(t + i * 340, () => {
        on(x, hits.indexOf(x));
        if (i === 0) element(action === "attack" ? null : el, p, big);
        else burstOf(p.clone().setY(p.y + 8), "pyro", 30, 26);
        if (x.re && i === 0) burstOf(p.clone().setY(p.y + 12), x.el, 50, 60);
        flash(enemy);
        knock(enemy, big ? 5 : 3);
        shake = Math.max(shake, big ? 2.4 : x.re ? 1.7 : 0.8);
      })
    );
    t += (mine.length - 1) * 340 + (big ? 900 : 480);
    if (theirs.length) {
      const start = p.clone();
      t += 120;
      tween(420, (e, f) => {
        const k = f < 0.6 ? -Math.sin((f / 0.6) * Math.PI * 0.5) * 0.25 : Math.sin(((f - 0.6) / 0.4) * Math.PI) * 1;
        enemy.position.x = start.x - k * 12;
        enemy.position.y = start.y + Math.max(0, k) * 5;
      }, { delay: t - 330, ease: (v) => v, end: () => enemy && enemy.position.copy(start) });
      theirs.forEach((x, i) =>
        after(t + i * 90, () => {
          on(x, hits.indexOf(x));
          const h = people[x.to];
          if (!h) return;
          const q = h.position.clone();
          burstOf(q.setY(q.y + 8), x.dmg ? x.el : "geo", 26, 26);
          if (i === 0) wave(h.position.clone(), x.el, theirs.length > 1 ? 44 : 16);
          flash(h, x.dmg ? G.EL[x.el].color : "#ffd45e");
          knock(h, -3);
          shake = Math.max(shake, 1.3);
        })
      );
      t += 420;
    }
    if (killed) {
      const e0 = enemy;
      after(t - 200, () => burstOf(p.clone().setY(p.y + 9), null, 120, 46));
      tween(520, (e) => (e0.scale.setScalar(e0.userData.z * (1 - e) + 0.001), (e0.rotation.y += 0.25), (e0.position.y = p.y + e * 16)), { delay: t - 260 });
      t += 380;
    }
    after(t, end);
  }

  // ---------- wishes: a stage of their own, high above the islands ----------
  const altar = new THREE.Vector3(0, 1500, 0);
  const rays = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 150),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: time, uC: { value: new THREE.Color() }, uA: { value: 0 } },
      vertexShader: "varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform float uT, uA; uniform vec3 uC; varying vec2 vU; void main(){ float r = length(vU), a = atan(vU.y, vU.x) / 6.2832;
        float w = fract(a * 14. + uT * .05), v = fract(a * 7. - uT * .03), d = fwidth(a * 14.);
        float k = smoothstep(.5 + d, .5 - d, abs(w - .5) * 2.) * .55 + smoothstep(.3 + d, .3 - d, abs(v - .5) * 2.) * .35;
        k *= smoothstep(1., .25, r); float ring = smoothstep(.012, .004, abs(r - .34)) + smoothstep(.006, .002, abs(r - .37)) + smoothstep(.02, .012, abs(r - .44)) * step(.7, fract(a * 60.));
        gl_FragColor = vec4(mix(uC, vec3(1.), .25 + .5 * smoothstep(.4, 0., r)), clamp(k + ring * .9 + .5 * smoothstep(.5, .0, r), 0., 1.) * uA);
        #include <colorspace_fragment>
      }`,
    })
  );
  rays.visible = false;
  rays.position.set(0, 1511, -24);
  scene.add(rays);
  const pedKit = new Kit();
  pedKit.cyl(0, -3.4, 0, 10, 1.6, ["#d9912b", "#ffe7a3"], 0.96, undefined, 8).cyl(0, -1.8, 0, 8, 1.8, ["#e9dcf5", "#fffaf0"], 0.96, undefined, 8).cone(0, -3.4, 0, 9, 16, ["#6b4ab8", "#3a2470"], [Math.PI, 0, 0], 8);
  const pedestal = build({ geo: pedKit.geometry(), parts: [] }, land);
  pedestal.position.copy(altar);
  scene.add(pedestal);
  let prize = null;
  function wish(o, done) {
    drop(prize);
    prize = null;
    const c = new THREE.Color(RARE[o.stars]);
    rays.material.uniforms.uC.value.copy(c);
    rays.material.uniforms.uA.value = 0;
    rays.visible = true;
    look("wish", mode === "wish");
    const reveal = () => {
      prize = build(o.id ? heroGeo(o.id) : WEAPONS[G.ITEMS.indexOf(o.item)](), toon());
      prize.position.copy(altar);
      prize.userData.floats = !o.id;
      scene.add(prize);
      burstOf(altar.clone().setY(altar.y + 10), null, 60 + o.stars * 24, 46);
      shake = o.stars - 2;
      tween(600, (e) => (prize && prize.scale.setScalar(Math.max(0.001, e * (o.id ? 1.25 : 1.05))), (rays.material.uniforms.uA.value = clamp(e, 0, 1) * (o.stars === 3 ? 0.55 : 0.85))), { ease: outBack });
      if (o.id) tween(900, (e) => prize && (prize.rotation.y = (1 - e) * -7));
    };
    if (reduced) return reveal(), done();
    // the shooting star
    const a = new THREE.Vector3(70, 1580, -60), b = new THREE.Vector3(0, 1510, 0);
    tween(850, (e, f) => {
      const q = a.clone().lerp(b, f * f);
      for (let i = 0; i < 7; i++) spark(q, [Math.random() * 14 - 3, Math.random() * 14 - 3, Math.random() * 8 - 4], i % 3 ? c : WHITEC, 9 * (0.5 + f), 0.7, 0);
    }, { delay: 420, ease: (t) => t, end: () => (reveal(), after(420, done)) });
  }
  function endWish() {
    drop(prize);
    prize = null;
    rays.visible = false;
  }

  // ---------- camera ----------
  let mode = "map", pan = { x: 0, z: 0 }, zoom = 1, inset = [0, 0];
  const eye = { x: 0, y: 0, z: 0, d: 400, e: 0.4, a: 0, mx: 0.3, my: 0.6 };
  function shot() {
    const asp = W / H, h = at(), wide = (w) => w / (0.65 * asp);
    if (mode === "wish") return { x: 0, y: 1500 + (asp < 0.8 ? 3 : 4), z: 0, d: Math.max(74, wide(38)), e: 0.06, a: 0, mx: 0.55, my: 0.62 };
    if (mode === "map" || mode === "walk") {
      const next = G.options(s).map((i) => seats[i]), n = next.length || 1, m = next.reduce((q, p) => ({ x: q.x + p.x / n, z: q.z + p.z / n }), { x: 0, z: 0 });
      const c = next.length ? { x: (h.x + m.x) / 2, z: (h.z + m.z) / 2 } : h;
      if (portrait) return { x: c.x * 0.5 + pan.x, y: h.y + 34, z: c.z - 10 + pan.z, d: Math.max(400, wide(250)) * zoom, e: 0.62, a: 0, mx: 0.35, my: 0.8 };
      return { x: c.x + 60 + pan.x, y: h.y + 22, z: c.z * 0.5 - 10 + pan.z, d: Math.max(610, wide(640)) * zoom, e: 0.5, a: -0.1, mx: 0.52, my: 0.72 };
    }
    const boss = mode === "boss" || (mode === "burst" && fight && fight.kind === "boss"), k = mode === "burst" ? 0.84 : 1, w = boss ? 88 : 66;
    return { x: h.x - (mode === "scene" ? 1 : boss ? 1 : 2), y: h.y + (boss ? 19 : 8.5), z: h.z + 3, d: Math.max(boss ? 138 : mode === "scene" ? 104 : 98, wide(w)) * k, e: mode === "burst" ? 0.1 : 0.17, a: mode === "burst" ? -0.12 : 0.05, mx: boss ? 0.02 : 0.42, my: portrait ? 0.62 : 0.5 };
  }
  function look(m, snap) {
    mode = m;
    if (m === "map" || m === "walk") pan = { x: 0, z: 0 };
    if (snap) Object.assign(eye, shot());
  }
  const v3 = new THREE.Vector3();
  function aim(dt) {
    const want = shot(), k = 1 - Math.exp(-dt * (mode === "burst" ? 6 : 3.4));
    // a long flight (to the altar and back) would cross the void: cut instead
    if (Math.abs(want.y - eye.y) > 600) Object.assign(eye, want, { d: want.d * 1.25 });
    for (const f in want) eye[f] += (want[f] - eye[f]) * k;
    const t = reduced ? 0 : clock, sway = mode === "map" ? 0.02 : 0.03, a = eye.a + Math.sin(t * 0.23) * sway, e = eye.e + Math.sin(t * 0.31) * sway * 0.35;
    shake *= Math.exp(-dt * 7);
    const j = () => (Math.random() - 0.5) * shake;
    cam.position.set(eye.x + Math.sin(a) * Math.cos(e) * eye.d + j(), eye.y + Math.sin(e) * eye.d + j(), eye.z + Math.cos(a) * Math.cos(e) * eye.d);
    cam.lookAt(eye.x, eye.y, eye.z);
    // the interface covers the bottom or the right of the screen: move the scene by half of it
    cam.setViewOffset(W, H, inset[1] / 2, inset[0] / 2, W, H);
    cam.updateMatrixWorld();
    dome.position.copy(cam.position);
    skyU.uMoon.value.copy(v3.set(eye.mx, eye.my, 0.5).unproject(cam).sub(cam.position).normalize());
    const r = mode === "map" || mode === "walk" ? Math.min(420, eye.d * 0.8) : 75, sc = key.shadow.camera;
    if (sc.right !== r) (Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 1600 }), sc.updateProjectionMatrix());
    key.target.position.set(eye.x, eye.y, eye.z);
    key.position.set(eye.x - 60, eye.y + 520, eye.z + 520);
  }

  // ---------- frame ----------
  function frame(dt) {
    dt = Math.min(dt, 0.05);
    clock += dt;
    const t = (time.value = reduced ? 4 : clock);
    runTweens();
    aim(dt);
    placeClouds(t);
    for (const g of [...isles, ...far]) moveParts(g.userData, t);
    const alive = [...Object.values(people), enemy, prize, ...props].filter(Boolean);
    for (const g of alive) {
      const u = g.userData, still = g === enemy && ice.visible, q = still || reduced ? 0 : Math.sin(t * 2.4 + u.ph);
      u.body.scale.set(1 - q * 0.012, 1 + q * 0.018, 1 - q * 0.012);
      u.body.position.y = u.floats ? 1.6 + (still ? 0 : Math.sin(t * 1.5) * 1.1) : 0;
      if (!still) moveParts(u, t);
      if (u.floats && g === prize) u.body.rotation.y = t * 0.8;
    }
    if (fight && enemy) {
      const a = people[fight.active];
      if (a) {
        mark.position.set(a.position.x, at().y + 1.3, a.position.z);
        mark.rotation.y = t * 0.5;
        mark.scale.setScalar(6.4);
        dome2.position.set(a.position.x, a.position.y + 8, a.position.z);
        dome2.scale.setScalar(12);
        dome2.rotation.y = t * 0.4;
      }
      aura.rotation.y = -t * 0.8;
      if (fight.foe.aura && Math.random() < 0.3) {
        const p = enemy.userData.home, r = Math.random() * TAU, z = 10 * enemy.userData.z;
        spark({ x: p.x + Math.sin(r) * z, y: p.y + 1, z: p.z + Math.cos(r) * z }, [0, 11, 0], aura.material.color, 4, 1.1, 0);
      }
      if (fight.foe.burn && Math.random() < 0.6) {
        const p = enemy.position;
        spark({ x: p.x + Math.random() * 14 - 7, y: p.y + Math.random() * 12, z: p.z + 6 }, [0, 16, 0], new THREE.Color("#ff8a3a"), 6, 0.6, 0);
      }
      if (fight.foe.intent !== "strike" && !fight.foe.frozen && Math.random() < 0.4) {
        const p = enemy.position, r = Math.random() * TAU;
        spark({ x: p.x + Math.sin(r) * 20, y: p.y + 14 + Math.cos(r) * 14, z: p.z + 6 }, [-Math.sin(r) * 30, -Math.cos(r) * 21, 0], new THREE.Color("#ff5a7c"), 5, 0.6, 0);
      }
    }
    const span = clamp(eye.d * 1.1, 90, 620);
    seeds.forEach(([a, b, c, d], i) => motes.set(i, eye.x + a * span * 1.7, eye.y + ((b + 0.5 + t * 0.012 * (0.5 + d)) % 1 - 0.4) * span * 0.6, eye.z + c * span + Math.sin(t * 0.4 + i) * 4, i % 5 ? GOLDC : WHITEC, span * (0.003 + d * 0.0045), 0.75, i * 2.1));
    motes.flush();
    pool.forEach((p, i) => {
      if (p.life <= 0) return sparks.set(i, 0, -9999, 0, null, 0, 0);
      p.life -= dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      sparks.set(i, p.x, p.y, p.z, p.c, p.size * (0.4 + 0.6 * Math.max(0, p.life / p.max)), clamp((p.life / p.max) * 2, 0, 1), i);
    });
    sparks.flush();
    renderer.render(scene, cam);
  }

  function resize(dpr) {
    W = innerWidth;
    H = innerHeight;
    const p = W / H < 0.85;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    px.value = (H * dpr) / (2 * Math.tan((FOV * Math.PI) / 360));
    if (p !== portrait) {
      portrait = p;
      if (s) {
        const old = at().clone();
        place();
        const d = at().clone().sub(old);
        [...Object.values(people), enemy, ...props].filter(Boolean).forEach((g) => g.position.add(d));
        if (enemy) enemy.userData.home.add(d), status(fight);
      }
    }
    if (s) look(mode, true);
  }
  // CSS pixels of an island, the foe or a hero
  function where(what, lift = 0) {
    const p = typeof what === "number" ? seats[what] : what === "foe" ? enemy && enemy.position : people[what] && people[what].position;
    if (!p) return null;
    v3.set(p.x, p.y + lift, p.z).project(cam);
    return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, k: 1 / eye.d, off: v3.z > 1 };
  }

  // the pictures on the cards: each hero's bust on a clear ground
  function portraits() {
    const sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 0.8, 1, 200), l = new THREE.DirectionalLight("#fff4e0", 2.4), out = {};
    l.position.set(-20, 30, 40);
    sc.add(new THREE.HemisphereLight("#fff", "#b79be0", 1.7), l);
    renderer.setPixelRatio(1);
    renderer.setSize(320, 400, false);
    for (const id in HEROES) {
      const g = build(heroGeo(id), land);
      g.rotation.y = -0.22;
      g.traverse((o) => (o.castShadow = o.receiveShadow = false));
      moveParts(g.userData, 0.4);
      sc.add(g);
      c.position.set(0, 13.4, 41);
      c.lookAt(0.6, 11, 0);
      renderer.render(sc, c);
      out[id] = canvas.toDataURL("image/webp", 0.92);
      sc.remove(g);
    }
    return out;
  }

  return {
    setMap, travel, stage, strike, wish, endWish, frame, resize, where, portraits, after, status, party,
    clearStage: () => (clearStage(), walkers(at()), bridge(), look("map")),
    refresh: () => (party(), s.party.forEach((id) => (people[id].rotation.x = 0)), mode === "map" && walkers(at())),
    active: (id) => (formation(id), fight && status(fight)),
    setNight: (v) => ((night = v), region >= 0 && paintSky()),
    setInset: (bottom, right) => (inset = [bottom, right]),
    pan: (dx, dy) => {
      const k = eye.d / H;
      pan.x = clamp(pan.x - dx * k * 0.7, -900, 900);
      pan.z = clamp(pan.z - dy * k * 1.3, portrait ? -900 : -320, portrait ? 500 : 320);
    },
    zoom: (f) => (zoom = clamp(zoom * f, 0.55, 1.9)),
    get mode() { return mode; },
  };
}
