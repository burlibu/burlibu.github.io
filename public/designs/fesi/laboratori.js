// The two workbenches: A, a formula and its FFT; B, an image and its spectrum.
if (!Lab.preview) (() => {
  "use strict";
  const { $, C, E, still, num, clamp, view, canvas, axes, curve, dot, clip, slider, segment } = Lab;
  const button = (v, label, on) => {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.v = v; b.textContent = label; b.setAttribute("aria-pressed", String(!!on));
    return b;
  };

  // ==== A. Formula playground ============================================
  {
    const PRESETS = {
      esempio: ["Esempio", "a1*sin(2*pi*f1*t) + a2*cos(2*pi*f2*t) + exp(-t^2)", { a1: 1, f1: 5, a2: 0.5, f2: 12 }, { zoom: "4" }],
      quadra: ["Onda quadra", "a1*square(2*pi*f1*t)", { a1: 1, f1: 2 }, { zoom: "2" }],
      dente: ["Dente di sega", "a1*saw(2*pi*f1*t)", { a1: 1, f1: 2 }, { zoom: "2" }],
      dirac: ["Impulso di Dirac", "delta(t)", {}, { scale: "ft", zoom: "1" }],
      pacchetto: ["Pacchetto gaussiano", "a1*exp(-t^2/(2*s^2))*cos(2*pi*f1*t)", { a1: 1, f1: 8, s: 0.25 }, { scale: "ft", zoom: "4" }],
      rettangolo: ["Rettangolo", "rect(t/s)", { s: 0.5 }, { scale: "ft", zoom: "4", pad: "4" }],
      debole: ["Nota debole", "sin(2*pi*f1*t) + a2*sin(2*pi*f2*t)", { f1: 8.15, f2: 11.2, a2: 0.02 }, { view: "db", zoom: "4", pad: "4" }],
    };
    const VAR = {
      a1: ["Ampiezza a1", 0, 3, 0.05, 1, ""], f1: ["Frequenza f1", 0, 40, 0.05, 5, " Hz"],
      a2: ["Ampiezza a2", 0, 3, 0.01, 0.5, ""], f2: ["Frequenza f2", 0, 40, 0.05, 12, " Hz"],
      s: ["Larghezza s", 0.02, 2, 0.01, 0.5, " s"],
    };
    const vals = Object.fromEntries(Object.entries(VAR).map(([k, v]) => [k, v[4]]));
    const raw = E.noise(4096, 7);
    let prog = null, x, win, spec, shown, max = 1, hoverT = null, hoverF = null, stale = true, pT, pF;

    const vt = view($("labTime"), drawTime), vs = view($("labSpec"), drawSpec);
    const st = canvas($("labTime"), () => vt.mark()), ss = canvas($("labSpec"), () => vs.mark());
    const dirty = () => { stale = true; vt.mark(); vs.mark(); };
    const box = $("presets"), input = $("formula"), form = $("formulaForm"), msg = $("formulaMsg");
    for (const k in PRESETS) box.append(button(k, PRESETS[k][0]));

    const noise = slider("noise", (v) => num(v, 2), dirty);
    const nE = slider("nExp", (v) => String(2 ** v), dirty);
    const fE = slider("fsExp", (v) => `${2 ** v} Hz`, dirty);
    for (const id of ["win", "pad"]) $(id).addEventListener("change", dirty);
    const mode = segment("specView", () => vs.mark());
    const scale = segment("specScale", dirty);
    const zoom = segment("specZoom", () => vs.mark());

    function sliders(names) {
      const host = $("varSliders");
      const key = names.join();
      if (host.dataset.key === key) return;
      host.dataset.key = key;
      host.replaceChildren(...names.map((k) => {
        const [label, min, max, step, , unit] = VAR[k];
        const l = document.createElement("label");
        const i = document.createElement("input");
        Object.assign(i, { type: "range", min, max, step, value: vals[k] });
        if (k[0] === "f") i.className = "is-freq";
        l.append(label + " ", document.createElement("output"), i);
        slider(i, (v) => num(v, 2) + unit, (v) => { vals[k] = v; dirty(); });
        return l;
      }));
    }
    function read() {
      const src = input.value.trim();
      try {
        if (!src) throw new E.FormulaError("Scrivi una funzione di t", 0);
        prog = E.parse(src);
        form.classList.remove("is-bad");
        msg.textContent = "Funzioni: sin cos tan exp ln sqrt abs rect tri sinc square saw gauss(x,s) delta mod(a,b) min max. Costanti pi, e.";
        sliders(prog.vars);
        dirty();
      } catch (err) {
        if (!(err instanceof E.FormulaError)) throw err;
        form.classList.add("is-bad");
        msg.textContent = `${err.message}${src && err.at < src.length ? `, al carattere ${err.at + 1}` : ""}. Il grafico mostra l'ultima formula valida.`;
      }
    }
    function preset(k) {
      const [, src, v, o] = PRESETS[k];
      Object.assign(vals, v);
      input.value = src;
      mode.set(o.view || "lin", true); scale.set(o.scale || "amp", true); zoom.set(o.zoom, true);
      $("pad").value = o.pad || "1"; $("win").value = "rect";
      noise.set(0, true); nE.set(9, true); fE.set(7, true);
      $("varSliders").dataset.key = "-";
      hoverF = hoverT = null;
      read();
    }
    const which = segment("presets", preset);
    input.addEventListener("input", () => { which.set("", true); read(); });
    form.addEventListener("submit", (e) => e.preventDefault());

    function compute() {
      stale = false;
      const t0 = performance.now();
      const n = 2 ** nE.v, fs = 2 ** fE.v, dt = 1 / fs, start = (-n / 2) * dt;
      x = new Float64Array(n);
      let broken = 0;
      for (let i = 0; i < n; i++) {
        let v = prog.f(start + i * dt, vals, dt);
        if (!Number.isFinite(v)) { v = 0; broken++; }
        x[i] = clamp(v, -1e9, 1e9) + noise.v * raw[i];
      }
      win = E.windowFn($("win").value, n);
      const size = n * +$("pad").value;
      const old = spec;
      spec = E.spectrum(x, win, size, dt, start, scale.v);
      spec.dt = dt; spec.start = start;
      max = 1e-12;
      for (const m of spec.mag) if (m > max) max = m;
      if (!old || old.mag.length !== size) shown = new Float64Array(size);
      const ms = performance.now() - t0;
      $("labAInfo").textContent = `Durata T = ${num(n * dt, 2)} s. Righe distanti 1/T = ${num(1 / (n * dt), 3)} Hz. Nyquist ${num(fs / 2, 0)} Hz. FFT da ${size} punti, calcolo in ${num(ms, 1)} ms.${broken ? ` ${broken} campioni non finiti, messi a zero.` : ""}`;
      $("specName").textContent = scale.v === "ft" ? "|X(f)|, campioni della trasformata" : "|X(f)|, una sinusoide di ampiezza a vale a/2 in ±f";
    }

    function drawTime() {
      if (stale) compute();
      const c = st.start(), n = x.length;
      let top = 1e-6;
      for (const v of x) top = Math.max(top, Math.abs(v));
      const t = (i) => spec.start + i * spec.dt;
      const a = (pT = axes(st, { x0: t(0), x1: t(n), y0: -top * 1.12, y1: top * 1.12, ux: "t (s)" }));
      clip(c, a, () => {
        if ($("win").value !== "rect") for (const sg of [1, -1]) curve(c, n, (i) => a.X(t(i)), (i) => a.Y(sg * win[i] * top), C.phase, 1.5, 0.8);
        curve(c, n, (i) => a.X(t(i)), (i) => a.Y(x[i]), C.time, n > 2 * (a.R - a.L) ? 1.1 : 1.8);
        if ((a.R - a.L) / n > 7) for (let i = 0; i < n; i++) dot(c, a.X(t(i)), a.Y(x[i]), 2.6, C.time);
        if (hoverT !== null) {
          const i = clamp(hoverT, 0, n - 1);
          c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(a.X(t(i)), a.T); c.lineTo(a.X(t(i)), a.B); c.stroke();
          dot(c, a.X(t(i)), a.Y(x[i]), 5, C.white);
          $("tipT").textContent = `t = ${num(t(i), 3)} s   x = ${num(x[i], 3)}`;
        } else $("tipT").textContent = "";
      });
    }

    // value drawn for bin i in the current view, 0..1 (phase: -1..1)
    const FLOOR = -100;
    const level = (i) => {
      const m = spec.mag[i];
      if (mode.v === "lin") return m / max;
      if (mode.v === "db") return clamp(1 - (20 * Math.log10(m / max + 1e-12)) / FLOOR, 0, 1);
      return m > max * 0.01 ? spec.phase[i] / Math.PI : 0;
    };
    let settled = false;
    function drawSpec(now, dt) {
      if (stale) { compute(); vt.mark(); }
      const n = spec.mag.length, ease = still ? 1 : 1 - Math.exp(-dt * 16);
      let far = 0;
      for (let i = 0; i < n; i++) { const d = level(i) - shown[i]; shown[i] += d * ease; if (Math.abs(d) > far) far = Math.abs(d); }
      settled = far < 0.002;
      if (settled) for (let i = 0; i < n; i++) shown[i] = level(i);
      const phase = mode.v === "phase", half = 0.5 / spec.dt / +zoom.v;
      const c = ss.start();
      const a = (pF = axes(ss, phase
        ? { x0: -half, x1: half, y0: -1.1, y1: 1.1, yTicks: [-1, -0.5, 0, 0.5, 1], fy: (v) => `${num(v * 180, 0)}°`, ux: "f (Hz)", left: 54 }
        : mode.v === "db"
          ? { x0: -half, x1: half, y0: 0, y1: 1.06, yTicks: [0, 0.2, 0.4, 0.6, 0.8, 1], fy: (v) => num((1 - v) * FLOOR, 0), ux: "f (Hz)", left: 54 }
          : { x0: -half, x1: half, y0: 0, y1: 1.12, yTicks: [0, 0.25, 0.5, 0.75, 1], fy: (v) => num(v * max, max < 0.1 ? 4 : max < 10 ? 2 : 1), ux: "f (Hz)", left: 54 }));
      const i0 = Math.max(0, Math.floor(n / 2 - half * n * spec.dt) - 1), i1 = Math.min(n - 1, Math.ceil(n / 2 + half * n * spec.dt) + 1);
      const X = (i) => a.X(spec.f[i]), gap = (a.R - a.L) / (i1 - i0);
      clip(c, a, () => {
        if (phase) {
          for (let i = i0; i <= i1; i++) if (spec.mag[i] > max * 0.01) {
            c.globalAlpha = 0.3 + 0.7 * (spec.mag[i] / max); c.strokeStyle = C.phase; c.lineWidth = 1.5;
            c.beginPath(); c.moveTo(X(i), a.Y(0)); c.lineTo(X(i), a.Y(shown[i])); c.stroke(); dot(c, X(i), a.Y(shown[i]), 3, C.phase);
          }
          c.globalAlpha = 1;
        } else {
          c.beginPath(); c.moveTo(X(i0), a.Y(0));
          for (let i = i0; i <= i1; i++) c.lineTo(X(i), a.Y(shown[i]));
          c.lineTo(X(i1), a.Y(0)); c.closePath(); c.fillStyle = "rgba(255,158,0,.15)"; c.fill();
          curve(c, i1 - i0 + 1, (i) => X(i + i0), (i) => a.Y(shown[i + i0]), C.freq, 1.8);
          if (gap > 5) for (let i = i0; i <= i1; i++) dot(c, X(i), a.Y(shown[i]), 2.4, C.freq);
          if (mode.v === "lin") { // name the strongest lines
            c.font = '500 13px "IBM Plex Mono", monospace'; c.fillStyle = C.ink; c.textAlign = "center"; c.textBaseline = "bottom";
            const peaks = [];
            for (let i = Math.max(1, n / 2); i < Math.min(i1, n - 1); i++) if (spec.mag[i] > max * 0.16 && spec.mag[i] >= spec.mag[i - 1] && spec.mag[i] > spec.mag[i + 1]) peaks.push(i);
            let lastX = -99;
            for (const i of peaks.slice(0, 12)) if (X(i) - lastX > 62) { lastX = X(i); c.fillText(`${num(spec.f[i], 2)} Hz`, clamp(X(i), a.L + 30, a.R - 34), Math.max(a.T + 12, a.Y(shown[i]) - 7)); }
          }
        }
        const tip = $("tipF");
        if (hoverF !== null && hoverF < n) {
          const i = hoverF, m = spec.mag[i];
          c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(X(i), a.T); c.lineTo(X(i), a.B); c.stroke();
          dot(c, X(i), a.Y(shown[i]), 5, C.white);
          tip.textContent = `f = ${num(spec.f[i], 3)} Hz   |X| = ${num(m, m < 0.01 ? 6 : 4)}   ${num(Math.max(-240, 20 * Math.log10(m / max + 1e-12)), 1)} dB   ${m > max * 0.01 ? `∠ ${num((spec.phase[i] * 180) / Math.PI, 0)}°` : "∠ n.d."}`;
        } else tip.textContent = "";
      });
    }
    vs.live = () => !settled;
    st.el.addEventListener("pointermove", (e) => { hoverT = clamp(Math.round((pT.inv(st.x(e)) - spec.start) / spec.dt), 0, x.length - 1); vt.mark(); });
    ss.el.addEventListener("pointermove", (e) => {
      const n = spec.mag.length, at = (px) => clamp(Math.round(pF.inv(px) * n * spec.dt + n / 2), 0, n - 1);
      const px = ss.x(e);
      let best = at(px);
      if (mode.v !== "phase") for (let i = at(px - 7); i <= at(px + 7); i++) if (spec.mag[i] > spec.mag[best]) best = i; // snap to the peak under the pointer
      hoverF = best; vs.mark();
    });
    st.el.addEventListener("pointerleave", () => { hoverT = null; vt.mark(); });
    ss.el.addEventListener("pointerleave", () => { hoverF = null; vs.mark(); });
    const arrows = (el, move) => el.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d) { e.preventDefault(); move(d * (e.shiftKey ? 10 : 1)); }
    });
    arrows(st.el, (d) => { hoverT = clamp((hoverT ?? x.length / 2) + d, 0, x.length - 1); vt.mark(); });
    arrows(ss.el, (d) => { hoverF = clamp((hoverF ?? spec.mag.length / 2) + d, 0, spec.mag.length - 1); vs.mark(); });
    which.set("esempio");
  }

  // ==== B. Image studio ==================================================
  {
    const NAMES = { forme: "Forme e bordi", disturbo: "Disturbo periodico", rettangolo: "Rettangolo", punti: "Cinque punti", reticolo: "Reticolo", scacchiera: "Scacchiera", zona: "Lamina a zone" };
    let n = 256, gray = null, photo = null, mask = null, res = null, worker = null, waiting = false, next = false, reload = true, row = 138, id = 0, hover = null, painting = false;
    const status = $("imgStatus");
    const say = (t, bad) => { status.textContent = t; status.classList.toggle("is-bad", !!bad); };

    const marks = [];
    const mk = (el, draw) => { const v = view(el, draw); marks.push(v); const s = canvas(el, () => v.mark()); return s; };
    const sIn = mk($("imgIn"), () => picture(sIn, gray && toImage(gray, "clamp"), true));
    const sSpec = mk($("imgSpec"), drawSpectrum);
    const sOut = mk($("imgOut"), () => picture(sOut, res && res.pic, true));
    const sRow = mk($("imgRow"), drawRow);
    const trio = [...document.querySelectorAll("#trio canvas")].map((el) => {
      const s = mk(el, () => {
        if (el.dataset.k) picture(s, res && res.trioPic && res.trioPic[el.dataset.k]);
        else drawImpulse(s, el.dataset.h);
      });
      return s;
    });
    const redraw = () => marks.forEach((v) => v.mark());

    // ---- controls
    const bar = $("imgPresets");
    for (const k in NAMES) bar.append(button(k, NAMES[k], k === "forme"));
    const pick = segment("imgPresets", () => { photo = null; source(); });
    const mode = segment("imgMode", () => { panels(); ask(); });
    const pass = segment("imgPass", () => { panels(); ask(); });
    const type = segment("imgType", () => { panels(); ask(); });
    const d0 = slider("d0", (v) => `${num(v, 0)} px`, ask);
    const ord = slider("ord", (v) => num(v, 0), ask);
    const brush = slider("brush", (v) => `${num(v, 0)} px`, () => {});
    const tool = segment("brushMode", () => { sSpec.el.style.touchAction = tool.v === "off" ? "auto" : "none"; sSpec.el.style.cursor = tool.v === "off" ? "crosshair" : "none"; redraw(); });
    $("maskClear").addEventListener("click", () => { mask = null; ask(); });
    $("show").addEventListener("change", () => { shape(); redraw(); });
    $("edge").addEventListener("change", ask);
    $("kernelSel").addEventListener("change", () => { grid(); ask(); });
    $("kdiv").addEventListener("input", () => { custom(); ask(); });
    $("imgSize").addEventListener("change", () => {
      const m = +$("imgSize").value, k = m / n, v = d0.v * k;
      n = m; row = Math.round(row * k);
      $("d0").max = m / 2; d0.set(Math.round(v), true);
      source();
    });
    $("imgFile").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      try { photo = await createImageBitmap(file); } catch { return say("Non riesco ad aprire questo file come immagine.", true); }
      pick.set("", true); source();
    });

    function panels() {
      $("freqPanel").hidden = mode.v !== "freq"; $("kernelPanel").hidden = mode.v !== "kernel";
      const cut = pass.v !== "none";
      $("imgType").hidden = !cut; $("d0").parentElement.hidden = !cut; $("ordWrap").hidden = !cut || type.v !== "butter";
      $("compare").hidden = mode.v !== "freq" || !cut;
    }
    let cells = [];
    function grid() {
      const k = $("kernelSel").value, host = $("matrix");
      host.hidden = $("kdiv").parentElement.hidden = k === "modulo";
      if (k === "modulo" || k === "custom") { if (k === "custom" && !cells.length) { $("kernelSel").value = "gauss"; grid(); $("kernelSel").value = "custom"; } return; }
      const { m, div } = E.KERNELS[k], side = Math.sqrt(m.length);
      host.style.gridTemplateColumns = `repeat(${side}, minmax(0, 1fr))`;
      cells = m.map((v, i) => {
        const el = document.createElement("input");
        Object.assign(el, { type: "number", step: "any", value: v });
        el.setAttribute("aria-label", `riga ${Math.floor(i / side) + 1}, colonna ${(i % side) + 1}`);
        el.addEventListener("input", () => { custom(); ask(); });
        return el;
      });
      host.replaceChildren(...cells);
      $("kdiv").value = div;
    }
    const custom = () => { $("kernelSel").value = "custom"; };
    const value = (el) => { const v = parseFloat(el.value); return Number.isFinite(v) ? clamp(v, -1e4, 1e4) : 0; };

    // ---- source image
    function source() {
      mask = null; reload = true;
      if (photo) {
        const c = document.createElement("canvas");
        c.width = c.height = n;
        const g = c.getContext("2d", { willReadFrequently: true }), k = n / Math.min(photo.width, photo.height);
        g.imageSmoothingQuality = "high";
        g.fillStyle = "#fff"; g.fillRect(0, 0, n, n);
        g.drawImage(photo, (n - photo.width * k) / 2, (n - photo.height * k) / 2, photo.width * k, photo.height * k);
        const px = g.getImageData(0, 0, n, n).data;
        gray = Float32Array.from({ length: n * n }, (_, i) => 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
      } else gray = E.IMAGES[pick.v](n);
      redraw(); ask();
    }

    // ---- worker: one request in flight, then straight to the latest settings
    function ask() {
      if (!worker) return;
      if (waiting) { next = true; return; }
      const run = mode.v === "freq"
        ? { mode: "freq", pass: pass.v, type: type.v, d0: d0.v, order: ord.v, mask }
        : { mode: "kernel", kernel: $("kernelSel").value, m: cells.map(value), div: value($("kdiv")) || 1, edge: $("edge").value };
      waiting = true;
      worker.postMessage({ id: ++id, run, load: reload ? { n, g: gray } : null });
      reload = false;
    }
    function boot() {
      try { worker = new Worker("worker.js"); } catch { return say("Il browser non permette il worker: apri la pagina da un server, non da file.", true); }
      worker.onerror = () => { waiting = false; say("Il calcolo si è interrotto. Ricarica la pagina.", true); };
      worker.onmessage = ({ data }) => {
        waiting = false;
        if (data.error) say(data.error, true);
        else if (data.n === n) {
          res = data;
          shape();
          say(`${n}×${n}, calcolo in ${num(data.ms, 0)} ms nel worker.${data.kept === null ? "" : ` Potenza conservata: ${num(data.kept * 100, 2)}%.`}${data.H ? "" : " Operazione non lineare: non esiste una H(u,v)."}`);
          redraw();
        }
        if (next) { next = false; ask(); }
      };
      ask();
    }
    new IntersectionObserver((list, o) => { if (list.some((e) => e.isIntersecting)) { o.disconnect(); boot(); } }, { rootMargin: "900px" }).observe($("immagini"));

    // ---- grey levels to pixels
    const auto = () => {
      if (mode.v === "kernel") {
        if ($("kernelSel").value === "modulo") return "abs";
        return Math.abs(cells.reduce((a, c) => a + value(c), 0)) < 1e-9 ? "mid" : "clamp";
      }
      return pass.v === "high" || (mask && !mask[(n / 2) * n + n / 2]) ? "mid" : "clamp";
    };
    function toImage(g, how) {
      let lo = Infinity, hi = -Infinity;
      for (const v of g) { if (v < lo) lo = v; if (v > hi) hi = v; }
      const big = Math.max(Math.abs(lo), Math.abs(hi), 1e-9);
      const f = how === "mid" ? ((k) => (v) => 127.5 + v * k)(Math.min(1, 127 / big))
        : how === "abs" ? ((k) => (v) => Math.abs(v) * k)(Math.min(1, 255 / big))
          : how === "stretch" ? (v) => ((v - lo) / (hi - lo || 1)) * 255 : (v) => v;
      const px = new Uint8ClampedArray(g.length * 4);
      for (let i = 0; i < g.length; i++) { const v = f(g[i]); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
      return bitmap(px);
    }
    function bitmap(px) {
      const c = document.createElement("canvas"), m = Math.sqrt(px.length / 4);
      c.width = c.height = m;
      c.getContext("2d").putImageData(new ImageData(px, m, m), 0, 0);
      return c;
    }
    function shape() {
      if (!res) return;
      const how = $("show").value === "auto" ? auto() : $("show").value;
      res.pic = toImage(res.out, how);
      res.specPic = res.specPic || bitmap(res.spec);
      res.trioPic = res.trio && Object.fromEntries(Object.entries(res.trio).map(([k, g]) => [k, toImage(g, how)]));
    }

    // ---- drawing
    function picture(s, img, withRow) {
      const c = s.start();
      if (!img) return;
      c.imageSmoothingEnabled = img.width > s.w * s.dpr;
      c.drawImage(img, 0, 0, s.w, s.h);
      if (!withRow) return;
      const y = ((row + 0.5) / n) * s.h;
      c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, y); c.lineTo(s.w, y); c.stroke();
      c.strokeStyle = C.time; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, y); c.lineTo(s.w, y); c.stroke();
    }
    function drawSpectrum() {
      picture(sSpec, res && res.specPic);
      const c = sSpec.ctx, k = sSpec.w / n, m = sSpec.w / 2 + k / 2;
      if (mode.v === "freq" && pass.v !== "none") { c.strokeStyle = C.phase; c.lineWidth = 1.5; c.beginPath(); c.arc(m, m, d0.v * k, 0, 7); c.stroke(); }
      if (mode.v === "freq" && pick.v === "disturbo") { // ring the interference peaks, one pixel wide, until they are erased
        c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1.2;
        for (const [u, v] of [[40, 24], [-40, -24], [20, -52], [-20, 52]]) if (!mask || mask[(v + n / 2) * n + u + n / 2]) { c.beginPath(); c.arc(m + u * k, m + v * k, 9, 0, 7); c.stroke(); }
      }
      if (mode.v === "freq" && tool.v !== "off" && hover) {
        c.strokeStyle = C.white; c.lineWidth = 1.5;
        for (const [x, y] of [hover, [2 * m - hover[0], 2 * m - hover[1]]]) { c.beginPath(); c.arc(x, y, brush.v * k, 0, 7); c.stroke(); }
      }
    }
    function drawRow() {
      const c = sRow.start();
      if (!gray) return;
      const g = gray.subarray(row * n, (row + 1) * n), o = res && res.n === n ? res.out.subarray(row * n, (row + 1) * n) : null;
      let lo = 0, hi = 255;
      if (o) for (const v of o) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      const a = axes(sRow, { x0: 0, x1: n, y0: lo - 8, y1: hi + 8, ux: "x (pixel)" });
      clip(c, a, () => {
        c.beginPath();
        for (let x = 0; x < n; x++) { const y = a.Y(g[x]); x ? c.lineTo(a.X(x), y) : c.moveTo(a.X(0), y); c.lineTo(a.X(x + 1), y); }
        c.strokeStyle = C.time; c.globalAlpha = 0.75; c.lineWidth = 1.5; c.stroke(); c.globalAlpha = 1;
        if (o) curve(c, n, (x) => a.X(x + 0.5), (x) => a.Y(o[x]), C.white, 2);
      });
      $("rowOut").textContent = `y = ${row}`;
    }
    function drawImpulse(s, k) { // middle row of h(x,y) near the origin
      const c = s.start();
      if (!res || !res.row) return;
      const h = res.row[k], r = Math.round(n / 5), m = n / 2;
      if (pass.v === "high") { // an impulse minus the low-pass: show the low-pass part
        c.font = '400 12px "IBM Plex Mono", monospace'; c.fillStyle = C.dim; c.textAlign = "left"; c.textBaseline = "top"; c.fillText("δ − h", 6, 5);
      }
      const v = (x) => (pass.v === "high" ? (x === m ? 1 : 0) - h[x] : h[x]);
      let top = 1e-12;
      for (let x = m - r; x <= m + r; x++) top = Math.max(top, v(x));
      const Y = (y) => s.h * 0.74 - (y / top) * s.h * 0.64;
      c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, Y(0)); c.lineTo(s.w, Y(0)); c.stroke();
      curve(c, 2 * r + 1, (i) => (i / (2 * r)) * s.w, (i) => Y(v(m - r + i)), C.phase, 2);
    }

    // ---- pointer: rows on the images, brush on the spectrum
    for (const s of [sIn, sOut]) {
      const set = (e) => { row = clamp(Math.floor((s.y(e) / s.h) * n), 0, n - 1); redraw(); };
      s.el.addEventListener("pointermove", (e) => (e.pointerType === "mouse" || e.buttons) && set(e));
      s.el.addEventListener("pointerdown", set);
    }
    function paint(x, y) {
      if (!mask) mask = new Float32Array(n * n).fill(1);
      const v = tool.v === "keep" ? 1 : 0, r = brush.v;
      const u0 = (x / sSpec.w) * n, v0 = (y / sSpec.h) * n;
      for (const [u, w] of [[u0 - 0.5, v0 - 0.5], [n - u0 + 0.5, n - v0 + 0.5]]) { // and its conjugate, so the result stays real
        for (let j = Math.ceil(w - r); j <= w + r; j++) for (let i = Math.ceil(u - r); i <= u + r; i++) if ((i - u) ** 2 + (j - w) ** 2 <= r * r) mask[((j + n) % n) * n + ((i + n) % n)] = v;
      }
    }
    const stroke = (e) => {
      const x = sSpec.x(e), y = sSpec.y(e), [px, py] = hover || [x, y];
      const k = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / Math.max(1, (brush.v * sSpec.w) / n / 2)));
      for (let i = 1; i <= k; i++) paint(px + ((x - px) * i) / k, py + ((y - py) * i) / k);
      ask();
    };
    sSpec.el.addEventListener("pointerdown", (e) => {
      if (tool.v === "off" || mode.v !== "freq") return;
      painting = true; hover = null; sSpec.el.setPointerCapture(e.pointerId); stroke(e); hover = [sSpec.x(e), sSpec.y(e)];
    });
    sSpec.el.addEventListener("pointermove", (e) => {
      if (painting) stroke(e);
      hover = [sSpec.x(e), sSpec.y(e)];
      const u = Math.floor((hover[0] / sSpec.w) * n) - n / 2, v = Math.floor((hover[1] / sSpec.h) * n) - n / 2;
      const i = (v + n / 2) * n + u + n / 2;
      $("tipUV").textContent = `u ${num(u, 0)}  v ${num(v, 0)}${res && res.H && res.H[i] !== undefined ? `  H ${num(res.H[i], 2)}` : ""}`;
      marks[1].mark();
    });
    for (const t of ["pointerup", "pointercancel"]) sSpec.el.addEventListener(t, () => (painting = false));
    sSpec.el.addEventListener("pointerleave", () => { if (!painting) { hover = null; $("tipUV").textContent = ""; marks[1].mark(); } });

    tool.set("off");
    grid(); panels(); source();
  }
})();
