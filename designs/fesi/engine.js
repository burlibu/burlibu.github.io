// FESI Lab engine: everything numeric, no DOM. Loaded by the page, by the image
// worker (importScripts) and by scripts/fesi-check.js in node.
(function (root, make) {
  const api = make();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Fesi = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const TAU = 2 * Math.PI;

  // ---- FFT ---------------------------------------------------------------
  // Radix-2, in place, decimation in time: the even/odd split of eqs. 4.6-41..44
  // unrolled bottom-up. Forward kernel e^{-j2πkn/N}, 1/N on the inverse.
  const plans = new Map();
  function plan(n) {
    let p = plans.get(n);
    if (p) return p;
    if (n < 1 || n & (n - 1)) throw new Error("La FFT radix-2 vuole N potenza di 2");
    const rev = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
      rev[i] = r;
    }
    const cos = new Float64Array(n >> 1);
    const sin = new Float64Array(n >> 1);
    for (let i = 0; i < n >> 1; i++) {
      cos[i] = Math.cos((TAU * i) / n);
      sin[i] = Math.sin((TAU * i) / n);
    }
    p = { rev, cos, sin };
    plans.set(n, p);
    return p;
  }

  function fft(re, im, inverse) {
    const n = re.length;
    const { rev, cos, sin } = plan(n);
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    const sg = inverse ? 1 : -1;
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let s = 0; s < n; s += size) {
        for (let k = 0, w = 0; k < half; k++, w += step) {
          const a = s + k;
          const b = a + half;
          const wr = cos[w];
          const wi = sg * sin[w];
          const xr = re[b] * wr - im[b] * wi;
          const xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr;
          im[b] = im[a] - xi;
          re[a] += xr;
          im[a] += xi;
        }
      }
    }
    if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  // 2-D by separability: a 1-D transform on every row, then on every column.
  function fft2(re, im, n, inverse) {
    const r = new Float64Array(n);
    const q = new Float64Array(n);
    for (let y = 0; y < n; y++) {
      const o = y * n;
      for (let x = 0; x < n; x++) { r[x] = re[o + x]; q[x] = im[o + x]; }
      fft(r, q, inverse);
      for (let x = 0; x < n; x++) { re[o + x] = r[x]; im[o + x] = q[x]; }
    }
    for (let x = 0; x < n; x++) {
      for (let y = 0, i = x; y < n; y++, i += n) { r[y] = re[i]; q[y] = im[i]; }
      fft(r, q, inverse);
      for (let y = 0, i = x; y < n; y++, i += n) { re[i] = r[y]; im[i] = q[y]; }
    }
  }

  // ---- Windows and noise -------------------------------------------------
  function windowFn(type, n) {
    const w = new Float64Array(n).fill(1);
    if (n < 2 || type === "rect") return w;
    for (let i = 0; i < n; i++) {
      const c = Math.cos((TAU * i) / (n - 1));
      w[i] = type === "hann" ? 0.5 - 0.5 * c : 0.54 - 0.46 * c;
    }
    return w;
  }

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // White Gaussian noise, unit variance (Box-Muller).
  function noise(n, seed) {
    const r = rng(seed);
    const out = new Float64Array(n);
    for (let i = 0; i < n; i += 2) {
      const m = Math.sqrt(-2 * Math.log(1 - r()));
      const a = TAU * r();
      out[i] = m * Math.cos(a);
      if (i + 1 < n) out[i + 1] = m * Math.sin(a);
    }
    return out;
  }

  // ---- Formula parser ----------------------------------------------------
  // Recursive descent to closures: what the visitor types is never evaluated as
  // code. Names come from these maps only.
  const CONST = new Map([["pi", Math.PI], ["e", Math.E]]);
  const sinc = (x) => (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  const FN = new Map(Object.entries({
    sin: [1, Math.sin], cos: [1, Math.cos], tan: [1, Math.tan], atan: [1, Math.atan],
    exp: [1, Math.exp], log: [1, Math.log], ln: [1, Math.log], sqrt: [1, Math.sqrt],
    abs: [1, Math.abs], sign: [1, Math.sign], floor: [1, Math.floor],
    min: [2, Math.min], max: [2, Math.max], mod: [2, (a, b) => a - b * Math.floor(a / b)],
    sinc: [1, sinc],
    rect: [1, (x) => (Math.abs(x) < 0.5 ? 1 : Math.abs(x) === 0.5 ? 0.5 : 0)],
    tri: [1, (x) => Math.max(0, 1 - Math.abs(x))],
    gauss: [2, (x, s) => Math.exp(-(x * x) / (2 * s * s))],
    square: [1, (x) => { const s = Math.sin(x); return Math.abs(s) < 1e-9 ? 0 : Math.sign(s); }],
    saw: [1, (x) => { const p = x / TAU; const s = 2 * (p - Math.floor(p + 0.5)); return Math.abs(Math.abs(s) - 1) < 1e-9 ? 0 : s; }],
  }));
  const VARS = ["a1", "a2", "f1", "f2", "s"];
  const MAX_LEN = 240;

  class FormulaError extends Error {
    constructor(msg, at) { super(msg); this.at = at; }
  }

  function tokens(src) {
    const out = [];
    const re = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([a-zA-Zπ][a-zA-Z]*\d?)|([-+*/^(),]))/y;
    let i = 0;
    while (i < src.length) {
      if (/^\s*$/.test(src.slice(i))) break;
      re.lastIndex = i;
      const m = re.exec(src);
      if (!m) {
        const at = i + src.slice(i).search(/\S/);
        throw new FormulaError(`Carattere non previsto: "${src[at]}"`, at);
      }
      const at = m.index + m[0].search(/\S/);
      if (m[1]) out.push({ t: "num", v: parseFloat(m[1]), at });
      else if (m[2]) out.push({ t: "id", v: m[2] === "π" ? "pi" : m[2].toLowerCase(), at });
      else out.push({ t: m[3], at });
      i = re.lastIndex;
    }
    out.push({ t: "end", at: src.length });
    return out;
  }

  // Returns { f(t, vars, dt), vars: names used, impulse: uses delta }.
  function parse(src) {
    if (src.length > MAX_LEN) throw new FormulaError(`Formula troppo lunga (massimo ${MAX_LEN} caratteri)`, MAX_LEN);
    const tk = tokens(src);
    const used = new Set();
    let p = 0, depth = 0, impulse = false;
    const peek = () => tk[p];
    const eat = (t) => (tk[p].t === t ? tk[p++] : null);
    const need = (t) => eat(t) || fail(`Manca "${t}"`);
    function fail(msg) { throw new FormulaError(msg, peek().at); }

    function sum() {
      if (++depth > 60) fail("Troppe parentesi annidate");
      let a = product();
      for (;;) {
        if (eat("+")) { const l = a, r = product(); a = (t, v, d) => l(t, v, d) + r(t, v, d); }
        else if (eat("-")) { const l = a, r = product(); a = (t, v, d) => l(t, v, d) - r(t, v, d); }
        else { depth--; return a; }
      }
    }
    function product() {
      let a = unary();
      for (;;) {
        if (eat("*")) { const l = a, r = unary(); a = (t, v, d) => l(t, v, d) * r(t, v, d); }
        else if (eat("/")) { const l = a, r = unary(); a = (t, v, d) => l(t, v, d) / r(t, v, d); }
        else if (["id", "("].includes(peek().t)) { const l = a, r = power(); a = (t, v, d) => l(t, v, d) * r(t, v, d); }
        else return a;
      }
    }
    function unary() { // -t^2 is -(t^2); iterative so "-----" cannot blow the stack
      let neg = false;
      while (peek().t === "-" || peek().t === "+") if (tk[p++].t === "-") neg = !neg;
      const a = power();
      return neg ? (t, v, d) => -a(t, v, d) : a;
    }
    function power() {
      const base = atom();
      if (!eat("^")) return base;
      if (++depth > 60) fail("Troppi esponenti annidati");
      const ex = unary();
      depth--;
      return (t, v, d) => Math.pow(base(t, v, d), ex(t, v, d));
    }
    function atom() {
      const k = peek();
      if (eat("num")) return () => k.v;
      if (eat("(")) { const a = sum(); need(")"); return a; }
      if (eat("id")) {
        const name = k.v;
        if (name === "t") return (t) => t;
        if (CONST.has(name)) { const c = CONST.get(name); return () => c; }
        if (VARS.includes(name)) { used.add(name); return (t, v) => v[name]; }
        if (name === "delta") { // unit area in one sample: 1/dt where |x| < dt/2
          need("("); const a = sum(); need(")");
          impulse = true;
          return (t, v, d) => { const x = a(t, v, d); return x >= -d / 2 && x < d / 2 ? 1 / d : 0; };
        }
        if (FN.has(name)) {
          const [n, fn] = FN.get(name);
          if (!eat("(")) fail(`${name} vuole le parentesi: ${name}(…)`);
          const a = sum();
          let b = null;
          if (n === 2) { need(","); b = sum(); }
          need(")");
          return b ? (t, v, d) => fn(a(t, v, d), b(t, v, d)) : (t, v, d) => fn(a(t, v, d));
        }
        throw new FormulaError(`Nome sconosciuto: "${name}"`, k.at);
      }
      return fail(k.t === "end" ? "La formula è incompleta" : `"${k.t}" fuori posto`);
    }
    const f = sum();
    if (peek().t !== "end") fail(`"${peek().t}" fuori posto`);
    return { f, vars: VARS.filter((n) => used.has(n)), impulse };
  }

  // ---- 1-D spectrum ------------------------------------------------------
  // x sampled at t_n = t0 + n·dt. Zero-padded to `size`, shifted so that k = 0 is
  // in the middle, phase referred to t = 0. scale "amp" divides by the window sum
  // (a sinusoid of amplitude a reads a/2 at ±f), "ft" multiplies by dt (the
  // samples of the continuous transform).
  function spectrum(x, w, size, dt, t0, scale) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    let sw = 0;
    for (let i = 0; i < x.length; i++) { re[i] = x[i] * w[i]; sw += w[i]; }
    fft(re, im);
    const g = scale === "ft" ? dt : 1 / sw;
    const f = new Float64Array(size), mag = new Float64Array(size), phase = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const k = i - size / 2;
      const j = (k + size) % size;
      f[i] = k / (size * dt);
      const a = -TAU * f[i] * t0;
      const c = Math.cos(a), s = Math.sin(a);
      const xr = (re[j] * c - im[j] * s) * g;
      const xi = (re[j] * s + im[j] * c) * g;
      mag[i] = Math.hypot(xr, xi);
      phase[i] = Math.atan2(xi, xr);
    }
    return { f, mag, phase };
  }

  // ---- Sampling ----------------------------------------------------------
  // The frequency that ideal reconstruction gives back for a sinusoid at f.
  function alias(f, fs) {
    return f - fs * Math.round(f / fs);
  }
  // Ideal reconstruction of sin(2πft) from its samples at fs. At exactly fs = 2f
  // the two copies meet on the edge of the band and only sin(0) is left: nothing.
  function rebuilt(f, fs, t) {
    const fa = alias(f, fs);
    if (Math.abs(Math.abs(fa) - fs / 2) < 1e-9) return 0;
    return Math.sin(TAU * fa * t);
  }

  // ---- Series ------------------------------------------------------------
  // b_k of the odd waves (sine series), amplitude 1.
  function coeff(wave, k) {
    if (wave === "square") return k % 2 ? 4 / (Math.PI * k) : 0;
    if (wave === "saw") return (k % 2 ? 2 : -2) / (Math.PI * k);
    return k % 2 ? ((k % 4 === 1 ? 8 : -8) / (Math.PI * Math.PI * k * k)) : 0; // triangle
  }
  function partial(wave, n, t) {
    let s = 0;
    for (let k = 1; k <= n; k++) { const b = coeff(wave, k); if (b) s += b * Math.sin(TAU * k * t); }
    return s;
  }

  // ---- Filters -----------------------------------------------------------
  // Transfer function of a low-pass at distance d (eqs. 4.3-2, 4.3-6, 4.3-8).
  function lowpass(type, d, d0, n) {
    if (type === "ideal") return d <= d0 ? 1 : 0;
    if (d0 <= 0) return d === 0 ? 1 : 0;
    if (type === "butter") return 1 / (1 + Math.pow(d / d0, 2 * n));
    return Math.exp(-(d * d) / (2 * d0 * d0));
  }
  function transfer(pass, type, d, lo, hi, n) {
    if (pass === "low") return lowpass(type, d, hi, n);
    if (pass === "high") return 1 - lowpass(type, d, lo, n);
    return lowpass(type, d, hi, n) * (1 - lowpass(type, d, lo, n));
  }

  // Circular convolution written as the sum, for the theorem check.
  function convolve(x, h) {
    const n = x.length;
    const y = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      if (!h[k]) continue;
      for (let i = 0; i < n; i++) y[i] += h[k] * x[(i - k + n) % n];
    }
    return y;
  }
  function multiply(x, h) { // the other road: X·H, then back
    const n = x.length;
    const xr = Float64Array.from(x), xi = new Float64Array(n);
    const hr = Float64Array.from(h), hi = new Float64Array(n);
    fft(xr, xi); fft(hr, hi);
    for (let i = 0; i < n; i++) {
      const r = xr[i] * hr[i] - xi[i] * hi[i];
      xi[i] = xr[i] * hi[i] + xi[i] * hr[i];
      xr[i] = r;
    }
    fft(xr, xi, true);
    return xr;
  }

  // ---- Images ------------------------------------------------------------
  const KERNELS = {
    box: { m: [1, 1, 1, 1, 1, 1, 1, 1, 1], div: 9 },
    gauss: { m: [1, 2, 1, 2, 4, 2, 1, 2, 1], div: 16 },
    gauss5: { m: [1, 4, 6, 4, 1, 4, 16, 24, 16, 4, 6, 24, 36, 24, 6, 4, 16, 24, 16, 4, 1, 4, 6, 4, 1], div: 256 },
    sobelx: { m: [-1, 0, 1, -2, 0, 2, -1, 0, 1], div: 1 },
    sobely: { m: [-1, -2, -1, 0, 0, 0, 1, 2, 1], div: 1 },
    laplace: { m: [0, 1, 0, 1, -4, 1, 0, 1, 0], div: 1 },
    sharpen: { m: [0, -1, 0, -1, 5, -1, 0, -1, 0], div: 1 },
  };

  // True convolution (the kernel is flipped). edge: "copy", "zero" or "wrap".
  function convolve2(img, n, m, div, edge) {
    const k = Math.round(Math.sqrt(m.length));
    const r = k >> 1;
    const out = new Float32Array(n * n);
    const at = (y, x) => {
      if (x >= 0 && y >= 0 && x < n && y < n) return img[y * n + x];
      if (edge === "zero") return 0;
      if (edge === "wrap") return img[((y + n) % n) * n + ((x + n) % n)];
      return img[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))];
    };
    const taps = [];
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if (m[i * k + j]) taps.push([i - r, j - r, m[i * k + j] / div]);
    for (let y = 0; y < n; y++) {
      const inner = y >= r && y < n - r;
      for (let x = 0; x < n; x++) {
        let s = 0;
        if (inner && x >= r && x < n - r) for (const [i, j, c] of taps) s += c * img[(y - i) * n + x - j];
        else for (const [i, j, c] of taps) s += c * at(y - i, x - j);
        out[y * n + x] = s;
      }
    }
    return out;
  }

  // Signed difference sum over the kernel's transfer function, centred, |H|/max.
  function kernelTransfer(m, div, n) {
    const k = Math.round(Math.sqrt(m.length));
    const r = k >> 1;
    const re = new Float64Array(n * n), im = new Float64Array(n * n);
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) re[((i - r + n) % n) * n + ((j - r + n) % n)] += m[i * k + j] / div;
    fft2(re, im, n);
    const H = new Float32Array(n * n);
    let max = 0;
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
      const a = Math.hypot(re[v * n + u], im[v * n + u]);
      H[((v + n / 2) % n) * n + ((u + n / 2) % n)] = a;
      if (a > max) max = a;
    }
    if (max > 0) for (let i = 0; i < H.length; i++) H[i] /= max;
    return H;
  }

  // H(u,v) on the centred rectangle, D(u,v) from (N/2, N/2) as in eq. 4.3-3.
  function imageTransfer(n, pass, type, d0, order) {
    const H = new Float32Array(n * n);
    const c = n / 2;
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
      const l = lowpass(type, Math.hypot(u - c, v - c), d0, order);
      H[v * n + u] = pass === "high" ? 1 - l : l;
    }
    return H;
  }

  // Two real results from one inverse transform: G1 + jG2, with H1 and H2 real
  // and symmetric, comes back as g1 in the real part and g2 in the imaginary one.
  function filterPair(F, n, H1, H2) {
    const re = new Float64Array(n * n), im = new Float64Array(n * n);
    const c = n / 2;
    for (let v = 0; v < n; v++) {
      const cv = ((v + c) % n) * n;
      for (let u = 0; u < n; u++) {
        const i = v * n + u;
        const j = cv + ((u + c) % n);
        const a = H1[j], b = H2 ? H2[j] : 0;
        re[i] = F.re[i] * a - F.im[i] * b;
        im[i] = F.im[i] * a + F.re[i] * b;
      }
    }
    fft2(re, im, n, true);
    return [Float32Array.from(re), H2 ? Float32Array.from(im) : null];
  }

  // Middle row of h(x,y) = IDFT{H}. Summing H over v first gives the same row
  // with one 1-D transform instead of a whole 2-D one.
  function impulseRow(H, n) {
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) re[(u + n / 2) % n] += H[v * n + u] / n;
    fft(re, im, true);
    const out = new Float32Array(n);
    for (let x = 0; x < n; x++) out[(x + n / 2) % n] = re[x];
    return out;
  }

  // Test images, n x n, grey levels 0..255.
  const IMAGES = {
    forme(n) {
      const g = new Float32Array(n * n).fill(232);
      const u = n / 256;
      const box = (x, y, w, h, c) => {
        for (let j = Math.round(y * u); j < (y + h) * u; j++) for (let i = Math.round(x * u); i < (x + w) * u; i++) if (i >= 0 && j >= 0 && i < n && j < n) g[j * n + i] = c;
      };
      const disc = (x, y, r, c) => {
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(i / u - x, j / u - y) <= r) g[j * n + i] = c;
      };
      [6, 9, 13, 18, 24, 31].reduce((x, s) => (box(x, 46 - s, s, s, 12), x + s + 9), 18);
      [0, 45, 90, 140, 185].forEach((c, i) => disc(36 + i * 46, 82, 17, c));
      for (let i = 0; i < 10; i++) box(18 + i * 8, 122, 4, 46, 12);
      for (let i = 0; i < 5; i++) box(110 + i * 14, 122, 7, 46, 12);
      // a capital F in strokes: text-like edges without needing a font
      box(196, 122, 12, 70, 12); box(196, 122, 42, 12, 12); box(196, 150, 32, 11, 12);
      for (let j = Math.round(190 * u); j < 238 * u; j++) for (let i = Math.round(18 * u); i < 170 * u; i++) g[j * n + i] = 20 + (200 * (i / u - 18)) / 152;
      return g;
    },
    rettangolo(n) {
      const g = new Float32Array(n * n);
      const w = Math.round((20 * n) / 256), h = Math.round((40 * n) / 256);
      for (let y = (n - h) >> 1; y < (n + h) >> 1; y++) for (let x = (n - w) >> 1; x < (n + w) >> 1; x++) g[y * n + x] = 255;
      return g;
    },
    reticolo(n) {
      const g = new Float32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) g[y * n + x] = 128 + 62 * Math.sin((TAU * 12 * x) / n) + 60 * Math.sin((TAU * (20 * x + 28 * y)) / n);
      return g;
    },
    scacchiera(n) {
      const g = new Float32Array(n * n);
      const s = n / 8;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) g[y * n + x] = (Math.floor(x / s) + Math.floor(y / s)) % 2 ? 235 : 20;
      return g;
    },
    punti(n) {
      const g = new Float32Array(n * n);
      for (const [a, b] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) g[Math.round(b * n) * n + Math.round(a * n)] = 255;
      return g;
    },
    zona(n) {
      const g = new Float32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const r2 = (x - n / 2) ** 2 + (y - n / 2) ** 2;
        g[y * n + x] = 127.5 + 127.5 * Math.cos((Math.PI * r2) / n);
      }
      return g;
    },
    disturbo(n) { // the first image under two periodic interferences: erase their peaks
      const g = IMAGES.forme(n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x;
        g[i] = g[i] * 0.6 + 50 + 34 * Math.sin((TAU * (40 * x + 24 * y)) / n) + 22 * Math.sin((TAU * (-20 * x + 52 * y)) / n);
      }
      return g;
    },
  };

  return {
    TAU, fft, fft2, windowFn, noise, rng, parse, FormulaError, VARS, spectrum, alias, rebuilt, coeff, partial,
    lowpass, transfer, convolve, multiply, KERNELS, convolve2, kernelTransfer, imageTransfer, filterPair, impulseRow, IMAGES, sinc,
  };
});
