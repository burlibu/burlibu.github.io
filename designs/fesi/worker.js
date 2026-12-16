// Image lab worker: keeps the transform of the current image and filters it on
// request, so dragging a slider never blocks the page. One reply per request; the
// page sends the next only when the previous is back, so it always jumps to the
// latest settings.
importScripts("engine.js");
const E = self.Fesi;
let img = null; // { n, g: grey levels, F: {re, im}, log: centred log spectrum 0..1, P: centred power, total }

function load(n, g) {
  const re = Float64Array.from(g), im = new Float64Array(n * n);
  E.fft2(re, im, n);
  const log = new Float32Array(n * n), P = new Float64Array(n * n);
  let max = 0, total = 0;
  for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
    const i = v * n + u;
    const j = ((v + n / 2) % n) * n + ((u + n / 2) % n);
    const p = re[i] * re[i] + im[i] * im[i];
    P[j] = p;
    total += p;
    log[j] = Math.log(1 + Math.sqrt(p) / n); // s = c·log(1 + r)
    if (log[j] > max) max = log[j];
  }
  if (max > 0) for (let i = 0; i < log.length; i++) log[i] /= max;
  img = { n, g, F: { re, im }, log, P, total };
}

// Amber where the filter lets a frequency through, dim magenta where it stops it.
function paintSpectrum(H) {
  const { n, log } = img;
  const px = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < log.length; i++) {
    const v = log[i], h = H ? Math.min(1, H[i]) : 1, d = 1 - h, o = i * 4;
    const hot = Math.max(0, v - 0.62) * 2.2;
    px[o] = 255 * (h * Math.min(1, v * 1.25) + d * (0.16 + v * 0.42));
    px[o + 1] = 255 * h * (v * 0.62 + hot * 0.5);
    px[o + 2] = 255 * (h * hot * 0.75 + d * (0.1 + v * 0.22));
    px[o + 3] = 255;
  }
  return px;
}

function run(r) {
  const t0 = performance.now();
  const { n, g, F, P, total } = img;
  let out, H = null, trio = null, row = null;
  if (r.mode === "kernel") {
    if (r.kernel === "modulo") {
      const a = E.convolve2(g, n, E.KERNELS.sobelx.m, 1, r.edge);
      const b = E.convolve2(g, n, E.KERNELS.sobely.m, 1, r.edge);
      out = a.map((v, i) => Math.hypot(v, b[i]));
    } else {
      out = E.convolve2(g, n, r.m, r.div, r.edge);
      H = E.kernelTransfer(r.m, r.div, n);
    }
  } else {
    const make = (type) => {
      const h = r.pass === "none" ? new Float32Array(n * n).fill(1) : E.imageTransfer(n, r.pass, type, r.d0, r.order);
      if (r.mask) for (let i = 0; i < h.length; i++) h[i] *= r.mask[i];
      return h;
    };
    H = make(r.type);
    if (r.pass === "none") [out] = E.filterPair(F, n, H);
    else {
      const all = { ideal: null, butter: null, gauss: null };
      const hs = { ideal: make("ideal"), butter: make("butter"), gauss: make("gauss") };
      [all.ideal, all.butter] = E.filterPair(F, n, hs.ideal, hs.butter);
      [all.gauss] = E.filterPair(F, n, hs.gauss);
      out = all[r.type].slice();
      trio = all;
      row = {};
      for (const k in hs) row[k] = E.impulseRow(hs[k], n);
    }
  }
  let kept = null;
  if (H && r.mode === "freq") {
    kept = 0;
    for (let i = 0; i < P.length; i++) kept += P[i] * H[i] * H[i];
    kept /= total || 1;
  }
  return { n, out, H, spec: paintSpectrum(H), trio, row, kept, ms: performance.now() - t0 };
}

self.onmessage = ({ data }) => {
  try {
    if (data.load) load(data.load.n, data.load.g);
    const res = run(data.run);
    res.id = data.id;
    self.postMessage(res, [res.out.buffer, res.spec.buffer]);
  } catch (err) {
    self.postMessage({ id: data.id, error: String(err.message || err) });
  }
};
