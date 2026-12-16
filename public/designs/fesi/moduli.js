// The four teaching modules. Each block owns its canvases, controls and steps.
if (!Lab.preview) (() => {
  "use strict";
  const { $, C, E, still, num, clamp, view, canvas, axes, curve, dot, clip, slider, segment, scrub, progress, steps } = Lab;
  const TAU = E.TAU;
  const hz = (v) => `${num(v, 1)} Hz`;
  const verdict = (id, text, bad) => { const el = $(id); if (el.textContent !== text) el.textContent = text; el.classList.toggle("is-bad", !!bad); };

  // ---- 1. Sampling and aliasing -----------------------------------------
  {
    const T = 2, FM = 45;
    let p = 1;
    const vt = view($("sampTime"), drawTime), vf = view($("sampFreq"), drawFreq);
    const st = canvas($("sampTime"), () => vt.mark()), sf = canvas($("sampFreq"), () => vf.mark());
    const change = () => { say(); vt.mark(); vf.mark(); };
    const fs = slider("fs", hz, change), fm = slider("fm", hz, change);
    const edge = () => Math.abs(fs.v - 2 * fm.v) < 1e-6;

    function say() {
      const f = fm.v, s = fs.v;
      if (edge()) verdict("sampVerdict", `Soglia esatta: f_s = 2f = ${hz(s)}. Tutti i campioni di questo seno valgono zero.`, true);
      else if (s > 2 * f) verdict("sampVerdict", `Soglia ${hz(2 * f)}, campioni a ${hz(s)}. La ricostruzione coincide con l'originale.`);
      else verdict("sampVerdict", `Aliasing. L'onda a ${hz(f)} viene ricostruita a ${hz(Math.abs(E.alias(f, s)))}. Servono più di ${hz(2 * f)}.`, true);
    }
    function drawTime() {
      const c = st.start(), f = fm.v, s = fs.v;
      const a = axes(st, { x0: 0, x1: T, y0: -1.25, y1: 1.25, ux: "t (s)", yTicks: [-1, 0, 1], fy: (v) => num(v, 0) });
      const n = Math.round(a.R - a.L) * 2;
      const t = (i) => (i / (n - 1)) * T;
      clip(c, a, () => {
        c.save(); c.beginPath(); c.rect(a.L, 0, (a.R - a.L) * p, st.h); c.clip();
        curve(c, n, (i) => a.X(t(i)), (i) => a.Y(Math.sin(TAU * f * t(i))), C.time, 2, 0.75);
        curve(c, n, (i) => a.X(t(i)), (i) => a.Y(E.rebuilt(f, s, t(i))), C.white, 2.5, 1, [7, 6]);
        for (let k = 0; k <= T * s + 1e-6; k++) {
          const x = a.X(k / s), y = a.Y(Math.sin((TAU * f * k) / s));
          c.strokeStyle = "rgba(0,240,255,.45)"; c.lineWidth = 1;
          c.beginPath(); c.moveTo(x, a.Y(0)); c.lineTo(x, y); c.stroke();
          dot(c, x, y, 6, C.bg); dot(c, x, y, 4.2, C.time);
        }
        c.restore();
      });
    }
    function drawFreq() {
      const c = sf.start(), f = fm.v, s = fs.v;
      const F = sf.w < 520 ? 26 : FM;
      const a = axes(sf, { x0: -F, x1: F, y0: 0, y1: 1.25, ux: "f (Hz)", yTicks: [0], fy: () => "0" });
      const bad = s <= 2 * f;
      clip(c, a, () => {
        // ideal reconstruction filter: one period of the spectrum
        c.fillStyle = "rgba(255,0,127,.1)"; c.strokeStyle = C.phase; c.lineWidth = 2;
        c.beginPath(); c.rect(a.X(-s / 2), a.Y(1.12), a.X(s / 2) - a.X(-s / 2), a.Y(0) - a.Y(1.12)); c.fill(); c.stroke();
        const K = Math.ceil((F + f) / s);
        for (let k = -K; k <= K; k++) {
          const m = k * s, main = k === 0;
          c.beginPath(); c.moveTo(a.X(m - f), a.Y(0)); c.lineTo(a.X(m), a.Y(0.92)); c.lineTo(a.X(m + f), a.Y(0)); c.closePath();
          c.fillStyle = main ? "rgba(255,158,0,.26)" : "rgba(255,158,0,.09)"; c.fill();
          c.strokeStyle = main ? "rgba(255,158,0,.8)" : "rgba(255,158,0,.3)"; c.lineWidth = 1; c.stroke();
          for (const e of [m - f, m + f]) {
            const inside = Math.abs(e) < s / 2 - 1e-9;
            const ghost = inside && !main;
            c.globalAlpha = main || ghost ? 1 : 0.4;
            c.strokeStyle = ghost ? C.white : C.freq; c.lineWidth = main || ghost ? 3 : 2;
            c.beginPath(); c.moveTo(a.X(e), a.Y(0)); c.lineTo(a.X(e), a.Y(0.6 * p)); c.stroke();
            dot(c, a.X(e), a.Y(0.6 * p), 4, c.strokeStyle);
            c.globalAlpha = 1;
          }
        }
        c.font = '500 13px "IBM Plex Mono", monospace'; c.textBaseline = "bottom"; c.textAlign = "center";
        if (bad && !edge()) { const al = Math.abs(E.alias(f, s)); c.fillStyle = C.white; c.fillText(`fantasma ${hz(al)}`, clamp(a.X(al), a.L + 70, a.R - 70), a.Y(0.68)); }
        else { c.fillStyle = C.freq; c.fillText(hz(f), a.X(f), a.Y(0.68)); }
      });
    }
    say();
    progress($("campionamento"), (v) => { p = v; vt.mark(); vf.mark(); }, "top 75%", "top 5%");
    steps($("campionamento"), (o) => { fm.to(+o.fm); fs.to(+o.fs); });
  }

  // ---- 2a. Winding ------------------------------------------------------
  {
    const T = 4, N = 1600, FM = 8, M = 801;
    const SIG = {
      uno: (t) => Math.cos(TAU * 3 * t),
      due: (t) => (Math.cos(TAU * 3 * t) + 0.6 * Math.cos(TAU * 5 * t)) / 1.6,
      fase: (t) => Math.cos(TAU * 3 * t - Math.PI / 3),
    };
    let g, mags, play = false, p = 1;
    const vt = view($("windTime"), drawTime), vp = view($("windPlane"), drawPlane), vs = view($("windSpec"), drawSpec);
    const st = canvas($("windTime"), () => vt.mark()), sp = canvas($("windPlane"), () => vp.mark()), ss = canvas($("windSpec"), () => vs.mark());
    const mark = () => { vt.mark(); vp.mark(); vs.mark(); };
    const wf = slider("wf", (v) => `${num(v, 2)} Hz`, () => { say(); mark(); });
    const sig = segment("windSig", build);
    const btn = $("windPlay");

    // centre of mass = (1/T) ∫ g e^{-j2πft} dt
    function centre(f) {
      let x = 0, y = 0;
      for (let i = 0; i < N; i++) { const a = (-TAU * f * i * T) / N; x += g[i] * Math.cos(a); y += g[i] * Math.sin(a); }
      return [x / N, y / N];
    }
    function build() {
      g = Float64Array.from({ length: N }, (_, i) => SIG[sig.v]((i * T) / N));
      mags = Float64Array.from({ length: M }, (_, i) => Math.hypot(...centre((i / (M - 1)) * FM)));
      say(); mark();
    }
    function say() {
      const [x, y] = centre(wf.v), m = Math.hypot(x, y);
      verdict("windVerdict", m > 0.02 ? `Distanza dall'origine ${num(m, 3)}, angolo ${num((Math.atan2(y, x) * 180) / Math.PI, 0)}°.` : `Distanza dall'origine ${num(m, 3)}: i contributi si annullano.`);
    }
    function drawTime() {
      const c = st.start();
      const a = axes(st, { x0: 0, x1: T, y0: -1.15, y1: 1.15, ux: "t (s)", yTicks: [-1, 0, 1], fy: (v) => num(v, 0) });
      clip(c, a, () => {
        c.strokeStyle = "rgba(255,158,0,.55)"; c.lineWidth = 1;
        if (wf.v > 0.05) for (let t = 0; t <= T; t += 1 / wf.v) { c.beginPath(); c.moveTo(a.X(t), a.T); c.lineTo(a.X(t), a.B); c.stroke(); }
        const n = Math.max(2, Math.round(N * p));
        curve(c, n, (i) => a.X((i * T) / N), (i) => a.Y(g[i]), C.time, 2);
      });
    }
    function drawPlane() {
      const c = sp.start(), { w, h } = sp;
      const R = Math.min(w, h) / 2 - 14, cx = w / 2, cy = h / 2;
      c.lineWidth = 1;
      for (const r of [0.25, 0.5, 0.75, 1]) { c.strokeStyle = r === 1 ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.08)"; c.beginPath(); c.arc(cx, cy, R * r, 0, 7); c.stroke(); }
      c.strokeStyle = "rgba(255,255,255,.2)";
      c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
      c.font = '400 12px "IBM Plex Mono", monospace'; c.fillStyle = C.dim; c.textBaseline = "middle";
      c.textAlign = "left"; c.fillText("Re", cx + R - 18, cy - 11); c.fillText("Im", cx + 7, cy - R + 8);
      const n = Math.max(2, Math.round(N * p));
      curve(c, n, (i) => cx + R * g[i] * Math.cos((-TAU * wf.v * i * T) / N), (i) => cy - R * g[i] * Math.sin((-TAU * wf.v * i * T) / N), C.time, 1.6, 0.8);
      const [x, y] = centre(wf.v);
      c.strokeStyle = C.phase; c.lineWidth = 3;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * x, cy - R * y); c.stroke();
      dot(c, cx + R * x, cy - R * y, 10, C.bg); dot(c, cx + R * x, cy - R * y, 7.5, C.phase);
    }
    let plot;
    function drawSpec(now, dt) {
      if (play) {
        const v = wf.v + dt * 0.55 * (mags[Math.round((wf.v / FM) * (M - 1))] > 0.12 ? 0.35 : 1); // linger on the peaks
        if (v >= FM) { stop(); wf.set(FM); } else wf.set(v);
      }
      const c = ss.start();
      const a = (plot = axes(ss, { x0: 0, x1: FM, y0: 0, y1: 0.56, ux: "f (Hz)", yTicks: [0, 0.25, 0.5], fy: (v) => num(v, 2) }));
      const at = Math.round((wf.v / FM) * (M - 1));
      const X = (i) => a.X((i / (M - 1)) * FM), Y = (i) => a.Y(mags[i]);
      curve(c, M, X, Y, C.freq, 1.5, 0.35);
      curve(c, at + 1, X, Y, C.freq, 3);
      c.beginPath(); c.moveTo(X(0), a.Y(0)); for (let i = 0; i <= at; i++) c.lineTo(X(i), Y(i)); c.lineTo(X(at), a.Y(0)); c.closePath();
      c.fillStyle = "rgba(255,158,0,.16)"; c.fill();
      c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(X(at), a.T); c.lineTo(X(at), a.B); c.stroke();
      dot(c, X(at), Y(at), 6, C.phase);
    }
    vs.live = () => play;
    function stop() { play = false; btn.textContent = "Fai scorrere la frequenza"; }
    btn.addEventListener("click", () => {
      if (play) return stop();
      if (wf.v >= FM - 0.01) wf.set(0);
      play = true; btn.textContent = "Ferma"; vs.mark();
    });
    $("wf").addEventListener("pointerdown", stop);
    scrub(ss, (x) => { stop(); wf.set(plot.inv(x)); });
    build();
    progress($("fourier"), (v) => { p = v; mark(); }, "top 75%", "top 5%");
    steps($("fourier"), (o) => { stop(); if (sig.v === "uno" && +o.wf === 5) sig.set("due"); wf.to(+o.wf); });
  }

  // ---- 2b. Harmonics ----------------------------------------------------
  {
    let grow = 1;
    const vt = view($("harmTime"), drawTime), vs = view($("harmSpec"), drawSpec), vz = view($("harmZoom"), drawZoom);
    const st = canvas($("harmTime"), () => vt.mark()), ss = canvas($("harmSpec"), () => vs.mark()), sz = canvas($("harmZoom"), () => vz.mark());
    const mark = () => { vt.mark(); vs.mark(); vz.mark(); };
    const hk = slider("hk", (v) => num(v, 0), () => { say(); mark(); });
    const wave = segment("harmWave", () => { say(); mark(); });
    const ideal = { square: (t) => { const x = t - Math.floor(t); return x === 0 || x === 0.5 ? 0 : x < 0.5 ? 1 : -1; }, saw: (t) => 2 * (t - Math.floor(t + 0.5)), tri: (t) => 1 - 4 * Math.abs(((((t - 0.25) % 1) + 1.5) % 1) - 0.5) };

    function say() {
      const k = Math.round(hk.v);
      let used = 0;
      for (let i = 1; i <= k; i++) if (E.coeff(wave.v, i)) used++;
      const terms = `${used} ${used === 1 ? "termine diverso" : "termini diversi"} da zero fino a k = ${k}.`;
      if (wave.v === "tri") {
        return verdict("harmVerdict", `${terms} Nessun salto: i pesi calano come 1/k² e bastano pochi termini.`);
      }
      const at = wave.v === "square" ? 0 : 0.5, side = wave.v === "square" ? 1 : -1;
      let over = -Infinity;
      for (let i = 1; i <= 600; i++) { const t = at + (side * i * Math.min(0.25, 1.6 / k)) / 600; over = Math.max(over, E.partial(wave.v, k, t) - ideal[wave.v](t)); }
      verdict("harmVerdict", `${terms} Sovraelongazione: ${num((over / 2) * 100, 1)}% del salto.`);
    }
    function sum(c, a, n, k, t) {
      curve(c, n, (i) => a.X(t(i)), (i) => a.Y(ideal[wave.v](t(i))), C.white, 1.5, 0.45, [5, 5]);
      curve(c, n, (i) => a.X(t(i)), (i) => a.Y(E.partial(wave.v, k, t(i))), C.time, 2.6);
    }
    function drawTime() {
      const c = st.start(), k = Math.round(hk.v);
      const a = axes(st, { x0: -0.1, x1: 1.6, y0: -1.45, y1: 1.45, ux: "t / T", yTicks: [-1, 0, 1], fy: (v) => num(v, 0) });
      const n = Math.round(a.R - a.L) + 1, t = (i) => -0.1 + (i / (n - 1)) * 1.7;
      clip(c, a, () => {
        c.save(); c.beginPath(); c.rect(a.L, 0, (a.R - a.L) * grow, st.h); c.clip();
        for (let i = Math.min(k, 15); i >= 1; i--) { const b = E.coeff(wave.v, i); if (b) curve(c, n, (j) => a.X(t(j)), (j) => a.Y(b * Math.sin(TAU * i * t(j))), C.freq, 1.2, 0.5); }
        sum(c, a, n, k, t);
        c.restore();
      });
    }
    function drawZoom() {
      const c = sz.start(), k = Math.round(hk.v);
      const m = { square: 0, saw: 0.5, tri: 0.25 }[wave.v], r = 0.07;
      const a = axes(sz, { x0: m - r, x1: m + r, y0: wave.v === "tri" ? 0.6 : -1.35, y1: 1.35, yTicks: wave.v === "tri" ? [0.75, 1, 1.25] : [-1, 0, 1], fy: (v) => num(v, wave.v === "tri" ? 2 : 0) });
      const n = Math.round(a.R - a.L) + 1, t = (i) => m - r + (i / (n - 1)) * 2 * r;
      clip(c, a, () => {
        if (wave.v !== "tri") { const y = a.Y(1.179); c.strokeStyle = C.phase; c.setLineDash([3, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(a.L, y); c.lineTo(a.R, y); c.stroke(); c.setLineDash([]); }
        sum(c, a, n, k, t);
      });
    }
    function drawSpec() {
      const c = ss.start(), k = Math.round(hk.v), K = Math.max(15, k);
      const a = axes(ss, { x0: 0, x1: K + 0.9, y0: -0.36, y1: 0.7, yTicks: [0, 0.3, 0.6], fy: (v) => num(v, 1), ux: "k" });
      const bw = clamp(((a.R - a.L) / K) * 0.5, 2, 16);
      const py = (b) => a.Y(b > 0 ? -0.26 : -0.1);
      for (let i = 1; i <= K; i++) {
        const b = E.coeff(wave.v, i), on = i <= k;
        if (!b) continue;
        const y = a.Y((Math.abs(b) / 2) * grow);
        c.globalAlpha = on ? 1 : 0.22;
        c.fillStyle = C.freq; c.fillRect(a.X(i) - bw / 2, y, bw, a.Y(0) - y);
        dot(c, a.X(i), py(b), clamp(bw / 3, 1.5, 4), C.phase);
        c.globalAlpha = 1;
      }
      c.font = '400 12px "IBM Plex Mono", monospace'; c.fillStyle = C.dim; c.textAlign = "right"; c.textBaseline = "middle";
      c.fillText("90°", a.L - 7, py(-1)); c.fillText("−90°", a.L - 7, py(1));
    }
    say();
    progress($("armoniche"), (v) => { grow = v; mark(); }, "top 75%", "top 5%");
    steps($("armoniche"), (o) => { if (wave.v !== o.wave) wave.set(o.wave); hk.to(+o.hk); });
  }

  // ---- 3. Convolution and filtering -------------------------------------
  {
    const N = 256, FS = 128, noise = E.noise(N, 11);
    const x = Float64Array.from({ length: N }, (_, i) => {
      const t = i / N;
      const s = t > 0.14 && t < 0.4 ? 1 : t > 0.58 && t < 0.72 ? -0.8 : t >= 0.72 && t < 0.9 ? -0.8 + ((t - 0.72) / 0.18) * 0.8 : 0;
      return s + 0.17 * noise[i] + 0.16 * Math.sin(TAU * 40 * 2 * t);
    });
    const X = { re: Float64Array.from(x), im: new Float64Array(N) };
    E.fft(X.re, X.im);
    const mag = Float64Array.from(X.re, (v, i) => Math.hypot(v, X.im[i]) / N);
    let h, y, yi, Hk, Hi, pos = 30, play = !still;
    const vi = view($("convIn"), drawIn, () => play), vo = view($("convOut"), drawOut, () => play), vs = view($("convSpec"), drawSpec);
    const si = canvas($("convIn"), () => vi.mark()), so = canvas($("convOut"), () => vo.mark()), ss = canvas($("convSpec"), () => vs.mark());
    const kw = slider("kw", (v) => `${Math.round(v)} campioni`, build);
    const lo = slider("lo", (v) => `${num(v, 0)} Hz`, () => { if (pass.v === "band" && hi.v <= lo.v) hi.set(lo.v + 1, true); build(); });
    const hi = slider("hi", (v) => `${num(v, 0)} Hz`, () => { if (pass.v === "band" && lo.v >= hi.v) lo.set(hi.v - 1, true); build(); });
    const kern = segment("convKernel", build);
    const pass = segment("convPass", () => { if (pass.v === "band" && lo.v >= hi.v) hi.set(Math.min(63, lo.v + 12), true); build(); });
    const btn = $("convPlay");
    const F = (i) => ((i <= N / 2 ? i : i - N) * FS) / N;

    function build() {
      const W = Math.round(kw.v) | 1, r = W >> 1, sg = W / 6;
      h = new Float64Array(N);
      let s = 0;
      for (let k = -r; k <= r; k++) {
        const g = Math.exp(-(k * k) / (2 * sg * sg));
        const v = kern.v === "box" ? 1 : kern.v === "gauss" ? g : -k * g;
        h[(k + N) % N] = v;
        s += kern.v === "dgauss" ? Math.max(0, v) : v;
      }
      for (let i = 0; i < N; i++) h[i] = h[i] / s + 0; // unit area; for the derivative, unit answer to a unit step
      y = E.convolve(x, h);
      const viaF = E.multiply(x, h);
      let err = 0;
      for (let i = 0; i < N; i++) err = Math.max(err, Math.abs(y[i] - viaF[i]));
      const hr = Float64Array.from(h), hm = new Float64Array(N);
      E.fft(hr, hm);
      Hk = hr.map((v, i) => Math.hypot(v, hm[i]));
      const top = Math.max(...Hk);
      Hk = Hk.map((v) => v / top);
      Hi = Float64Array.from({ length: N }, (_, i) => E.transfer(pass.v, "ideal", Math.abs(F(i)), lo.v, hi.v));
      const re = X.re.map((v, i) => v * Hi[i]), im = X.im.map((v, i) => v * Hi[i]);
      E.fft(re, im, true);
      yi = re;
      $("loWrap").hidden = pass.v === "low"; $("hiWrap").hidden = pass.v === "high";
      verdict("convVerdict", `Teorema verificato sui dati: tra la somma nel tempo e il prodotto X·H la differenza massima è ${err.toExponential(0).replace("e-", " · 10^−").replace("e+0", "")}.`);
      vi.mark(); vo.mark(); vs.mark();
    }
    const opts = { x0: 0, x1: 2, y0: -1.6, y1: 1.6, yTicks: [-1, 0, 1], fy: (v) => num(v, 0), ux: "t (s)" };
    let plot;
    function drawIn(now, dt) {
      if (play) pos = (pos + dt * 34) % N;
      const c = si.start(), a = (plot = axes(si, opts)), tx = (i) => a.X(i / FS);
      const W = Math.round(kw.v) | 1, r = W >> 1, n = Math.round(pos) % N;
      const peak = Math.max(...h.map(Math.abs));
      clip(c, a, () => {
        c.fillStyle = "rgba(255,0,127,.1)"; c.fillRect(tx(n - r - 0.5), a.T, tx(W) - tx(0), a.B - a.T);
        curve(c, N, tx, (i) => a.Y(x[i]), C.time, 1.4, 0.65);
        // h[n-k]: the kernel flipped and moved to n
        c.strokeStyle = C.phase; c.lineWidth = clamp((tx(1) - tx(0)) * 0.6, 1.5, 6);
        for (let k = n - r; k <= n + r; k++) {
          const v = h[(((n - k) % N) + N) % N] / peak;
          c.beginPath(); c.moveTo(tx(k), a.Y(0)); c.lineTo(tx(k), a.Y(v * 0.9)); c.stroke();
          dot(c, tx(k), a.Y(x[((k % N) + N) % N]), 2.4, C.time);
        }
      });
    }
    function drawOut() {
      const c = so.start(), a = axes(so, opts), tx = (i) => a.X(i / FS), n = Math.round(pos) % N;
      clip(c, a, () => {
        curve(c, N, tx, (i) => a.Y(yi[i]), C.white, 1.8, 0.85);
        curve(c, N, tx, (i) => a.Y(y[i]), C.time, 1.4, 0.35);
        curve(c, n + 1, tx, (i) => a.Y(y[i]), C.time, 3);
        dot(c, tx(n), a.Y(y[n]), 9, C.bg); dot(c, tx(n), a.Y(y[n]), 6.5, C.time);
      });
    }
    function drawSpec() {
      const c = ss.start(), top = 0.16;
      const a = axes(ss, { x0: -64, x1: 64, y0: 0, y1: 1.15, yTicks: [0, 0.5, 1], fy: (v) => num(v, 1), ux: "f (Hz)" });
      const at = (i) => (i - N / 2 + N) % N, fx = (i) => a.X(((i - N / 2) * FS) / N);
      clip(c, a, () => {
        c.fillStyle = "rgba(255,0,127,.13)";
        for (let i = 0; i < N; i++) if (Hi[at(i)]) c.fillRect(fx(i - 0.5), a.Y(1), fx(1) - fx(0) + 0.6, a.Y(0) - a.Y(1));
        c.lineWidth = clamp((fx(1) - fx(0)) * 0.55, 1, 4);
        for (let i = 0; i < N; i++) { // amber where the window lets it through
          const j = at(i), v = Math.min(1.1, mag[j] / top);
          c.strokeStyle = C.freq; c.globalAlpha = 0.3; c.beginPath(); c.moveTo(fx(i), a.Y(0)); c.lineTo(fx(i), a.Y(v)); c.stroke();
          c.globalAlpha = 1; c.beginPath(); c.moveTo(fx(i), a.Y(0)); c.lineTo(fx(i), a.Y(v * Hk[j])); c.stroke();
        }
        curve(c, N, fx, (i) => a.Y(Hk[at(i)]), C.phase, 2.5);
        c.setLineDash([6, 5]);
        c.beginPath();
        for (let i = 0; i < N; i++) { const v = a.Y(Hi[at(i)]); i ? c.lineTo(fx(i - 0.5), v) : c.moveTo(fx(i), v); c.lineTo(fx(i + 0.5), v); }
        c.strokeStyle = C.white; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
      });
    }
    const setPlay = (v) => { play = v; btn.textContent = v ? "Ferma la finestra" : "Fai scorrere la finestra"; vi.mark(); vo.mark(); };
    btn.addEventListener("click", () => setPlay(!play));
    scrub(si, (px) => { setPlay(false); pos = clamp(plot.inv(px) * FS, 0, N - 1); vi.mark(); vo.mark(); });
    setPlay(play);
    build();
    steps($("convoluzione"), (o) => {
      kern.set(o.kernel, true); pass.set(o.pass, true);
      if (o.lo) lo.set(+o.lo, true);
      if (o.hi) hi.set(+o.hi, true);
      build(); kw.to(+o.kw);
    });
  }
})();
