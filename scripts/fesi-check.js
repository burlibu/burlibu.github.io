// Checks the FESI Lab engine against definitions and closed forms.
// Run: node scripts/fesi-check.js (after any change to public/designs/fesi/engine.js)
const assert = require("node:assert");
const E = require("../public/designs/fesi/engine.js");
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} invece di ${b}`);
const tests = {
  "FFT uguale alla DFT per definizione, e ritorno esatto"() {
    for (const n of [1, 2, 8, 64, 256]) {
      const x = E.noise(n, 3), y = E.noise(n, 4);
      const re = Float64Array.from(x), im = Float64Array.from(y);
      E.fft(re, im);
      for (let k = 0; k < n; k++) {
        let r = 0, i = 0;
        for (let m = 0; m < n; m++) {
          const a = (-E.TAU * k * m) / n;
          r += x[m] * Math.cos(a) - y[m] * Math.sin(a);
          i += x[m] * Math.sin(a) + y[m] * Math.cos(a);
        }
        near(re[k], r, 1e-9, `re N=${n}`); near(im[k], i, 1e-9, `im N=${n}`);
      }
      E.fft(re, im, true);
      for (let m = 0; m < n; m++) near(re[m], x[m], 1e-12, "ritorno");
    }
    assert.throws(() => E.fft(new Float64Array(12), new Float64Array(12)));
  },
  "FFT 2D: coseno, media e ritorno"() {
    const n = 32, re = new Float64Array(n * n), im = new Float64Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) re[y * n + x] = 5 + Math.cos((E.TAU * (3 * x + 7 * y)) / n);
    const src = re.slice();
    E.fft2(re, im, n);
    near(re[0] / (n * n), 5, 1e-12, "F(0,0)/MN è la media");
    near(re[7 * n + 3] / (n * n), 0.5, 1e-12, "impulso 1/2");
    near(re[(n - 7) * n + n - 3] / (n * n), 0.5, 1e-12, "impulso coniugato");
    E.fft2(re, im, n, true);
    src.forEach((v, i) => near(re[i], v, 1e-12, "ritorno 2D"));
  },
  "Formule: precedenze, prodotti impliciti, errori"() {
    const v = { a1: 2, a2: 3, f1: 5, f2: 7, s: 0.5 };
    const at = (src, t = 0.3) => E.parse(src).f(t, v, 0.01);
    near(at("-t^2"), -0.09, 1e-12, "-t^2"); near(at("2^-1"), 0.5, 0, "2^-1"); near(at("2^3^2"), 512, 0, "associa a destra");
    near(at("8/2/2"), 2, 0, "associa a sinistra"); near(at("1-2-3"), -4, 0, "differenze");
    near(at("2pi t"), 0.6 * Math.PI, 1e-12, "2pi t"); near(at("2(t+1)"), 2.6, 1e-12, "2(t+1)"); near(at("1e-2 + 2e"), 0.01 + 2 * Math.E, 1e-12, "1e-2 + 2e");
    near(at("sin(2*pi*5*t) + 0.5*cos(2*pi*12*t) + exp(-t^2)", 0.13), Math.sin(E.TAU * 0.65) + 0.5 * Math.cos(E.TAU * 1.56) + Math.exp(-0.0169), 1e-12, "esempio");
    assert.deepStrictEqual(E.parse("a1*sin(2*pi*f1*t)").vars, ["a1", "f1"]);
    near(at("gauss(t, s)"), Math.exp(-0.18), 1e-12, "gauss");
    near(at("delta(t-0.3)"), 100, 0, "delta ha area 1");
    for (const bad of ["", "sin t", "sin(", "2+", "foo(t)", "constructor", "__proto__", "t)", "min(1)", "1..2", "alert(1)", "t;1", "(".repeat(100), "t".repeat(300)]) {
      assert.throws(() => E.parse(bad), E.FormulaError, `doveva fallire: ${bad.slice(0, 20)}`);
    }
    assert.throws(() => E.parse("2^".repeat(70) + "2"), E.FormulaError);
  },
  "Spettro: ampiezze, fase riferita a t = 0, trasformate note"() {
    const N = 1024, dt = 1 / 128, t0 = (-N / 2) * dt;
    const sample = (f) => Float64Array.from({ length: N }, (_, i) => f(t0 + i * dt));
    const at = (s, f) => s.f.findIndex((v) => Math.abs(v - f) < 1e-9);
    let s = E.spectrum(sample((t) => 3 * Math.cos(E.TAU * 10 * t + 0.7)), E.windowFn("rect", N), N, dt, t0, "amp");
    near(s.mag[at(s, 10)], 1.5, 1e-9, "a/2 in +f"); near(s.mag[at(s, -10)], 1.5, 1e-9, "a/2 in -f");
    near(s.phase[at(s, 10)], 0.7, 1e-9, "fase"); near(s.phase[at(s, -10)], -0.7, 1e-9, "fase dispari");
    const g = (t) => Math.exp(-t * t); // → √π e^{-π²f²}
    s = E.spectrum(sample(g), E.windowFn("rect", N), 4096, dt, t0, "ft");
    for (const f of [0, 0.25, 0.5, 1]) near(s.mag[at(s, f)], Math.sqrt(Math.PI) * Math.exp(-((Math.PI * f) ** 2)), 1e-6, `gaussiana in ${f}`);
    const d = E.parse("delta(t)");
    s = E.spectrum(sample((t) => d.f(t, {}, dt)), E.windowFn("rect", N), N, dt, t0, "ft");
    s.mag.forEach((m) => near(m, 1, 1e-9, "la delta ha spettro 1"));
    s.phase.forEach((p) => near(p, 0, 1e-9, "la delta in 0 ha fase 0"));
  },
  "Aliasing: i campioni della frequenza fantasma sono gli stessi"() {
    for (const [f, fs] of [[5, 12], [5, 8], [5, 6], [7, 3.3], [4, 4]]) {
      for (let n = -20; n <= 20; n++) near(E.rebuilt(f, fs, n / fs), Math.sin((E.TAU * f * n) / fs), 1e-9, `f=${f} fs=${fs}`);
      assert.ok(Math.abs(E.alias(f, fs)) <= fs / 2 + 1e-12);
      if (fs > 2 * f) near(E.alias(f, fs), f, 0, "sopra Nyquist resta f");
    }
    near(E.rebuilt(5, 10, 0.013), 0, 0, "fs = 2f: il seno sparisce");
    // le formule chiuse contro l'interpolazione con le sinc
    for (const [f, fs] of [[2, 9], [5, 7]]) {
      let s = 0;
      for (let n = -40000; n <= 40000; n++) s += Math.sin((E.TAU * f * n) / fs) * E.sinc(0.137 * fs - n);
      near(s, E.rebuilt(f, fs, 0.137), 1e-3, "sinc");
    }
  },
  "Gibbs: sovraelongazione del 9% del salto"() {
    let peak = 0;
    for (let i = 0; i < 20000; i++) peak = Math.max(peak, E.partial("square", 399, i / 80000));
    near((peak - 1) / 2, 0.0895, 2e-4, "9% del salto");
    for (const t of [0.1, 0.2, 0.3]) {
      near(E.partial("square", 4001, t), 1, 2e-3, "quadra"); near(E.partial("saw", 4001, t), 2 * t, 2e-3, "dente");
      near(E.partial("tri", 4001, t), t < 0.25 ? 4 * t : 2 - 4 * t, 1e-4, "triangolo");
    }
  },
  "Teorema di convoluzione"() {
    const x = E.noise(256, 1), h = E.noise(256, 2);
    const a = E.convolve(x, h), b = E.multiply(x, h);
    a.forEach((v, i) => near(b[i], v, 1e-9, "x*h = IDFT(XH)"));
  },
  "Filtri immagine: nucleo contro H, coppia, riga dell'impulso"() {
    const n = 64, g = E.IMAGES.forme(n);
    const F = { re: Float64Array.from(g), im: new Float64Array(n * n) };
    E.fft2(F.re, F.im, n);
    // il nucleo gaussiano (H reale e positiva) filtrato in frequenza = nello spazio con bordo circolare
    const k = E.KERNELS.gauss;
    const [viaF] = E.filterPair(F, n, E.kernelTransfer(k.m, k.div, n));
    E.convolve2(g, n, k.m, k.div, "wrap").forEach((v, i) => near(viaF[i], v, 1e-3, "spazio = frequenza"));
    const A = E.imageTransfer(n, "low", "ideal", 9), B = E.imageTransfer(n, "high", "butter", 12, 2);
    const [p, q] = E.filterPair(F, n, A, B);
    E.filterPair(F, n, A)[0].forEach((v, i) => near(p[i], v, 1e-3, "coppia 1"));
    E.filterPair(F, n, B)[0].forEach((v, i) => near(q[i], v, 1e-3, "coppia 2"));
    const re = new Float64Array(n * n), im = new Float64Array(n * n);
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) re[((v + 32) % n) * n + ((u + 32) % n)] = A[v * n + u];
    E.fft2(re, im, n, true);
    E.impulseRow(A, n).forEach((v, x) => near(v, re[(x + 32) % n], 1e-6, "riga di h"));
    // ideale: ringing (lobi negativi); gaussiano e Butterworth di ordine 1: nessuno
    const dip = (type, o) => { const r = E.impulseRow(E.imageTransfer(256, "low", type, 20, o), 256); return Math.min(...r) / Math.max(...r); };
    assert.ok(dip("ideal") < -0.1); assert.ok(dip("gauss") > -1e-4); assert.ok(dip("butter", 1) > -1e-3);
    assert.ok(dip("butter", 20) < dip("butter", 2), "il Butterworth di ordine alto torna a ondeggiare");
  },
  "Convoluzione, non correlazione: il nucleo è ribaltato"() {
    const g = new Float32Array(49); g[24] = 1;
    const out = E.convolve2(g, 7, [1, 2, 3, 4, 5, 6, 7, 8, 9], 1, "zero");
    assert.deepStrictEqual([16, 17, 18, 23, 24, 25, 30, 31, 32].map((i) => out[i]), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  },
  "Immagini di prova nel campo 0..255"() {
    for (const k in E.IMAGES) { const g = E.IMAGES[k](128); assert.ok(g.every((v) => v >= 0 && v <= 255), k); }
  },
  "Tempi"() {
    const n = 512, re = Float64Array.from(E.IMAGES.forme(n)), im = new Float64Array(n * n);
    E.fft2(re, im, n);
    const t = performance.now(); E.fft2(re, im, n); console.log(`     FFT 2D 512x512: ${(performance.now() - t).toFixed(1)} ms`);
  },
};
let bad = 0;
for (const [name, run] of Object.entries(tests)) {
  try { run(); console.log("ok  ", name); } catch (e) { bad++; console.log("FAIL", name, "\n    ", e.message); }
}
process.exit(bad ? 1 : 0);
