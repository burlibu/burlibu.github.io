// FESI Lab core: formulas, the one animation loop, canvas plots, controls, scrolling
// and the opening scene. moduli.js and laboratori.js build on window.Lab.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const preview = new URLSearchParams(location.search).has("preview");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = matchMedia("(min-width: 961px)");
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (gsap && ST) gsap.registerPlugin(ST);
  if (preview) document.documentElement.classList.add("is-preview");
  const C = { time: "#00f0ff", freq: "#ff9e00", phase: "#ff007f", ink: "#e9edf6", dim: "#9aa6bd", white: "#ffffff", bg: "#060913" };
  const num = (v, d = 1) => (v + 0).toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- Formulas ---------------------------------------------------------
  for (const el of document.querySelectorAll("[data-tex]")) {
    const block = "block" in el.dataset || el.classList.contains("fesi-lab-tex");
    if (window.katex) katex.render(el.dataset.tex, el, { displayMode: block, throwOnError: false });
    else el.textContent = el.dataset.tex;
  }

  // ---- Loop -------------------------------------------------------------
  // Views draw only while on screen, and only when dirty or animated.
  const views = new Map();
  let queued = false, last = 0;
  const io = new IntersectionObserver((list) => {
    for (const e of list) { const v = views.get(e.target); v.seen = e.isIntersecting; if (v.seen) v.dirty = true; }
    wake();
  }, { rootMargin: "80px" });
  const busy = (v) => v.seen && (v.dirty || (v.live && v.live()));
  function wake() {
    if (queued) return;
    for (const v of views.values()) if (busy(v)) { queued = true; requestAnimationFrame(frame); return; }
    last = 0;
  }
  function frame(now) {
    queued = false;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    for (const v of views.values()) if (busy(v)) { v.dirty = false; v.draw(now / 1000, dt); }
    wake();
  }
  // draw(now, dt) runs for the element; returns a handle whose mark() asks a redraw.
  function view(el, draw, live) {
    const v = { draw, live, seen: false, dirty: true, mark() { v.dirty = true; wake(); } };
    views.set(el, v);
    io.observe(el);
    return v;
  }

  // ---- Canvas -----------------------------------------------------------
  // A canvas that follows its CSS size at device resolution. onSize marks a view.
  function canvas(el, onSize) {
    const s = { el, ctx: el.getContext("2d"), w: 0, h: 0, dpr: 1 };
    const fit = () => {
      const r = el.getBoundingClientRect();
      s.dpr = Math.min(2, window.devicePixelRatio || 1);
      s.w = el.clientWidth || r.width; s.h = el.clientHeight || r.height;
      el.width = Math.max(1, Math.round(s.w * s.dpr));
      el.height = Math.max(1, Math.round(s.h * s.dpr));
      onSize();
    };
    if (preview) { window.addEventListener("resize", fit); } else new ResizeObserver(fit).observe(el);
    s.start = () => { s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); s.ctx.clearRect(0, 0, s.w, s.h); s.ctx.lineJoin = "round"; return s.ctx; };
    s.x = (e) => e.clientX - el.getBoundingClientRect().left;
    s.y = (e) => e.clientY - el.getBoundingClientRect().top;
    fit();
    return s;
  }

  const step = (span, n) => {
    const raw = span / n, p = 10 ** Math.floor(Math.log10(raw)), r = raw / p;
    return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p;
  };
  // Axes with ticks; returns the mapping. r: {x0,x1,y0,y1, ux, yTicks, fy}
  function axes(s, r) {
    const c = s.ctx;
    const L = r.left ?? 46, R = s.w - 10, T = 8, B = s.h - 22;
    const X = (v) => L + ((v - r.x0) / (r.x1 - r.x0)) * (R - L);
    const Y = (v) => B - ((v - r.y0) / (r.y1 - r.y0)) * (B - T);
    c.font = '400 12px "IBM Plex Mono", monospace';
    c.lineWidth = 1;
    c.textBaseline = "top"; c.textAlign = "center";
    const unit = r.ux ? c.measureText(r.ux).width + 8 : -6; // the unit sits at the end of the tick row
    const sx = step(r.x1 - r.x0, Math.max(2, (R - L) / 74)), dx = Math.max(0, -Math.floor(Math.log10(sx) + 1e-9));
    for (let v = Math.ceil(r.x0 / sx - 1e-9) * sx; v <= r.x1 + sx * 1e-6; v += sx) {
      const x = X(v);
      c.strokeStyle = "rgba(255,255,255,.07)";
      c.beginPath(); c.moveTo(x, T); c.lineTo(x, B); c.stroke();
      c.fillStyle = C.dim;
      const label = num(Math.abs(v) < sx * 1e-6 ? 0 : v, dx);
      if (x + c.measureText(label).width / 2 < R - unit) c.fillText(label, Math.max(x, L + 8), B + 6);
    }
    c.textAlign = "right"; c.textBaseline = "middle";
    const ys = r.yTicks || (() => {
      const sy = step(r.y1 - r.y0, Math.max(2, (B - T) / 44)), out = [];
      for (let v = Math.ceil(r.y0 / sy) * sy; v <= r.y1 + sy * 1e-6; v += sy) out.push(Math.abs(v) < sy * 1e-6 ? 0 : v);
      return out;
    })();
    const dy = ys.length > 1 ? clamp(-Math.floor(Math.log10(Math.abs(ys[1] - ys[0])) + 1e-9), 0, 4) : 1;
    for (const v of ys) {
      c.strokeStyle = v === 0 ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.07)";
      c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(R, Y(v)); c.stroke();
      c.fillStyle = C.dim;
      c.fillText(r.fy ? r.fy(v) : num(v, dy), L - 7, clamp(Y(v), T + 4, B - 4));
    }
    if (r.ux) { c.textBaseline = "top"; c.fillStyle = C.dim; c.fillText(r.ux, R, B + 6); }
    return { X, Y, L, R, T, B, inv: (x) => r.x0 + ((x - L) / (R - L)) * (r.x1 - r.x0) };
  }
  function curve(c, n, px, py, color, width = 2, alpha = 1, dash) {
    c.beginPath();
    for (let i = 0; i < n; i++) i ? c.lineTo(px(i), py(i)) : c.moveTo(px(i), py(i));
    c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width;
    if (dash) c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]); c.globalAlpha = 1;
  }
  function dot(c, x, y, r, color) {
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill();
  }
  function clip(c, a, fn) {
    c.save(); c.beginPath(); c.rect(a.L, a.T - 4, a.R - a.L, a.B - a.T + 8); c.clip(); fn(); c.restore();
  }

  // ---- Controls ---------------------------------------------------------
  // A slider whose value can also be tweened by the steps.
  function slider(id, fmt, onChange) {
    const el = typeof id === "string" ? $(id) : id;
    const out = el.parentElement.querySelector("output");
    const s = {
      el, v: +el.value, tw: null,
      show() { el.style.setProperty("--p", ((s.v - el.min) / (el.max - el.min)) * 100 + "%"); if (out) out.textContent = fmt(s.v); },
      set(v, quiet) { s.v = clamp(v, +el.min, +el.max); el.value = s.v; s.show(); if (!quiet) onChange(s.v); },
      to(v, done) {
        if (s.tw) s.tw.kill();
        const snap = () => { s.tw = null; s.set(v); if (done) done(); };
        if (!gsap || still || v === s.v) return snap();
        const p = { v: s.v }, st = +el.step || 1;
        s.tw = gsap.to(p, { v, duration: 1.1, ease: "power4.out", onUpdate: () => s.set(st >= 1 ? Math.round(p.v) : p.v), onComplete: snap });
      },
    };
    el.addEventListener("input", () => { if (s.tw) { s.tw.kill(); s.tw = null; } s.v = +el.value; s.show(); onChange(s.v); });
    s.show();
    return s;
  }
  function segment(id, onChange) {
    const box = typeof id === "string" ? $(id) : id;
    const s = {
      v: box.querySelector('[aria-pressed="true"]')?.dataset.v,
      set(v, quiet) {
        s.v = v;
        for (const b of box.children) b.setAttribute("aria-pressed", String(b.dataset.v === v));
        if (!quiet) onChange(v);
      },
    };
    box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) s.set(b.dataset.v); });
    return s;
  }
  // Horizontal scrubbing on a canvas: fn(pixel x), from the pointer's position.
  function scrub(s, fn) {
    let down = false;
    s.el.addEventListener("pointerdown", (e) => { down = true; s.el.setPointerCapture(e.pointerId); fn(s.x(e)); });
    s.el.addEventListener("pointermove", (e) => down && fn(s.x(e)));
    for (const t of ["pointerup", "pointercancel"]) s.el.addEventListener(t, () => (down = false));
  }

  // ---- Scrolling --------------------------------------------------------
  let lenis = null;
  if (!preview && !still && window.Lenis && gsap && ST) {
    lenis = new Lenis({ lerp: 0.08 });
    lenis.on("scroll", ST.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const go = (el, offset = -64) => (lenis ? lenis.scrollTo(el, { offset }) : window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: still ? "auto" : "smooth" }));
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const el = document.querySelector(a.getAttribute("href"));
    if (el) { e.preventDefault(); go(el, el.id === "inizio" ? 0 : -40); }
  });
  // Opening a proof changes the page height under the triggers.
  document.addEventListener("toggle", () => ST && ST.refresh(), true);

  // progress(el, fn): fn(0..1) while the element climbs into view; 1 when there is no scroll engine.
  function progress(el, fn, start = "top 88%", end = "top 30%") {
    if (!gsap || !ST || still || preview) return fn(1);
    fn(0);
    ST.create({ trigger: el, start, end, scrub: true, onUpdate: (t) => fn(t.progress), onRefresh: (t) => fn(t.progress) });
  }
  // Steps of a module: each applies its settings when it reaches the middle of the
  // screen (split layout) or on its button.
  function steps(section, apply) {
    const all = [...section.querySelectorAll(".fesi-lab-step")];
    for (const el of all) {
      const set = Object.fromEntries(el.dataset.step.split(",").map((p) => p.split(":")));
      const run = () => { all.forEach((o) => o.classList.toggle("is-active", o === el)); apply(set); };
      el.querySelector(".fesi-lab-try").addEventListener("click", () => {
        run();
        if (!wide.matches) go(section.querySelector(".fesi-lab-visual"), -66);
      });
      if (gsap && ST && !preview) ST.create({ trigger: el, start: "top 62%", end: "bottom 62%", onEnter: () => wide.matches && run(), onEnterBack: () => wide.matches && run() });
    }
  }

  // A wave drawn by the scroll (stroke-dashoffset) before each section.
  const SHAPES = {
    campionamento: ["var(--time)", (x) => Math.sin(x * 26)],
    fourier: ["var(--freq)", (x) => 0.62 * Math.sin(x * 24) + 0.38 * Math.sin(x * 40)],
    armoniche: ["var(--time)", (x) => window.Fesi.partial("square", 11, x * 4) * 0.8],
    convoluzione: ["var(--phase)", (x) => Math.exp(-((x - 0.5) ** 2) * 60) * Math.cos((x - 0.5) * 120)],
    formule: ["var(--freq)", (x) => { const s = (x - 0.5) * 34; return Math.abs(s) < 1e-6 ? 1 : Math.sin(s) / s; }],
    immagini: ["var(--time)", (x) => Math.cos((x - 0.5) ** 2 * 230)],
  };
  if (!preview) for (const [id, [color, f]] of Object.entries(SHAPES)) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "fesi-lab-wave");
    svg.setAttribute("viewBox", "0 0 1000 74");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    let d = "";
    for (let i = 0; i <= 700; i++) d += `${i ? "L" : "M"}${(i / 0.7).toFixed(1)} ${(37 - 33 * f(i / 700)).toFixed(1)}`;
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", d);
    path.style.stroke = color;
    svg.append(path);
    $(id).before(svg);
    // The stroke keeps its width while the box stretches, so dashes are in screen
    // pixels: measure the stretched curve.
    let len = 0, at = 0;
    const measure = () => {
      const w = svg.clientWidth;
      if (w === at) return;
      at = w; len = 0;
      for (let i = 1; i <= 700; i++) len += Math.hypot(w / 700, 33 * (f(i / 700) - f((i - 1) / 700)));
    };
    progress(svg, (p) => { measure(); path.style.strokeDasharray = p >= 1 ? "none" : `${len} ${len}`; path.style.strokeDashoffset = p >= 1 ? 0 : len * (1 - p); }, "top 96%", "top 45%");
  }

  // Current section in the bar.
  if (!preview) {
    const links = [...document.querySelectorAll(".fesi-lab-nav a")];
    const spy = new IntersectionObserver((list) => {
      for (const e of list) if (e.isIntersecting) {
        const id = e.target.id === "armoniche" ? "fourier" : e.target.id;
        for (const a of links) {
          const on = a.hash === "#" + id;
          a.classList.toggle("is-on", on);
          on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
          if (on) a.parentElement.scrollTo({ left: a.offsetLeft - a.parentElement.offsetLeft - 20 }); // on a phone the bar is wider than the screen
        }
      }
    }, { rootMargin: "-45% 0px -50%" });
    document.querySelectorAll("main > section").forEach((s) => spy.observe(s));
  }

  // ---- Opening scene ----------------------------------------------------
  // Four sinusoids standing at their own frequency, and their sum in front. An
  // orthographic turn around the vertical axis: at 0° you read time, at 90° every
  // sinusoid is seen edge-on and what is left is a line as tall as its amplitude.
  {
    const PARTS = [[2, 1], [4, 0.55], [7, 0.42], [11, 0.24]];
    const FMAX = 13, N = 420;
    let scroll = 0, drag = 0, yaw = 0, t = 0;
    const stage = document.querySelector(".fesi-lab-hero-stage");
    const needle = $("heroNeedle");
    const mix = (a, b, p) => a.map((v, i) => Math.round(lerp(v, b[i], p)));
    const v = view($("heroCanvas"), draw, () => !still);
    const s = canvas($("heroCanvas"), () => v.mark());

    function draw(now, dt) {
      t += dt * 0.12;
      const goal = preview ? 0.5 - 0.5 * Math.cos(now * 0.45) : clamp(scroll + drag, 0, 1);
      yaw = still || Math.abs(goal - yaw) < 0.0005 ? goal : lerp(yaw, goal, 1 - Math.exp(-dt * 9));
      const c = s.start(), { w, h } = s;
      const a = (yaw * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
      const tilt = 0.07 * ca + 0.3 * Math.sin(2 * a); // none from the side, so each line is exactly as tall as its amplitude
      const W = w * 0.47, D = Math.min(w * 0.4, 620), A = h * (w < 700 ? 0.09 : 0.125);
      const cx = w * 0.5, cy = h * (w < 700 ? 0.31 : 0.38);
      // x: time -1..1, z: frequency 0..1, y: amplitude
      const P = (x, y, z) => {
        const zz = (z - 0.5) * 2;
        return [cx + x * W * ca + zz * D * sa, cy - y * A + (zz * D * ca - x * W * sa) * -tilt];
      };
      const col = mix([0, 240, 255], [255, 158, 0], clamp((yaw - 0.25) / 0.5, 0, 1));
      const rgba = (o, k = col) => `rgba(${k},${o})`;
      const k = w / 1440;
      const lw = (x) => x * clamp(k, 0.7, preview ? 2.4 : 1.4);
      const seg = (p, q) => { c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); };
      c.lineWidth = lw(1);
      for (let i = 0; i <= 8; i++) { c.strokeStyle = `rgba(255,255,255,${0.05 + 0.08 * ca})`; seg(P(-1 + i / 4, 0, 0), P(-1 + i / 4, 0, 1)); }
      for (let i = 0; i <= FMAX; i++) { c.strokeStyle = `rgba(255,255,255,${0.05 + 0.08 * sa})`; seg(P(-1, 0, i / FMAX), P(1, 0, i / FMAX)); }
      // components, far to near
      const order = [...PARTS].sort((p, q) => q[0] - p[0]);
      for (const [f, amp] of order) {
        const z = f / FMAX;
        c.beginPath();
        for (let i = 0; i <= N; i++) { const x = (i / N) * 2 - 1; const p = P(x, amp * Math.sin(Math.PI * 2 * f * (x * 0.5 - t * 0.22)), z); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
        c.strokeStyle = rgba(0.3 + 0.7 * yaw);
        c.lineWidth = lw(1.6 + 2.4 * yaw);
        c.stroke();
        if (yaw > 0.55) { // the reading of each line once the view is from the side
          const o = clamp((yaw - 0.55) / 0.35, 0, 1), p = P(0, amp, z);
          c.globalAlpha = o; c.fillStyle = C.freq;
          c.beginPath(); c.arc(p[0], p[1], lw(5), 0, 7); c.fill();
          c.font = `500 ${Math.round(lw(15))}px "IBM Plex Mono", monospace`; c.textAlign = "center"; c.textBaseline = "bottom";
          c.fillText(`${f} Hz`, p[0], p[1] - lw(12));
          c.globalAlpha = 1;
        }
      }
      // the sum, on the front face, fading as it turns edge-on
      if (yaw < 0.98) {
        c.beginPath();
        for (let i = 0; i <= N * 2; i++) {
          const x = i / N - 1;
          let y = 0;
          for (const [f, amp] of PARTS) y += amp * Math.sin(Math.PI * 2 * f * (x * 0.5 - t * 0.22));
          const p = P(x, y, -0.12 * sa);
          i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]);
        }
        c.strokeStyle = `rgba(0,240,255,${1 - yaw ** 3})`;
        c.lineWidth = lw(3.2);
        c.stroke();
      }
      needle.style.transform = `translateX(${yaw * needle.parentElement.clientWidth}px)`;
    }

    if (!preview) {
      if (still) document.querySelector(".fesi-lab-hero").style.height = "auto";
      if (still) drag = 0.4;
      const hero = document.querySelector(".fesi-lab-hero");
      addEventListener("scroll", () => { const r = hero.getBoundingClientRect(); const span = r.height - innerHeight; scroll = span > 10 ? clamp((-r.top / span) * 1.15, 0, 1) : 0; v.mark(); }, { passive: true });
      let x0 = null, d0 = 0;
      s.el.addEventListener("pointerdown", (e) => { x0 = e.clientX; d0 = drag; s.el.setPointerCapture(e.pointerId); });
      s.el.addEventListener("pointermove", (e) => { if (x0 === null) return; drag = clamp(d0 + ((e.clientX - x0) / s.w) * 1.4, -scroll, 1 - scroll); v.mark(); });
      for (const n of ["pointerup", "pointercancel"]) s.el.addEventListener(n, () => (x0 = null));
      if (gsap && !still) gsap.from(stage.querySelectorAll("h1, .fesi-lab-hero-copy p"), { y: 34, opacity: 0, duration: 1.2, stagger: 0.12, ease: "power4.out" });
    }
    v.mark();
  }

  if (document.fonts) document.fonts.ready.then(() => { for (const v of views.values()) v.dirty = true; wake(); if (ST) ST.refresh(); });
  window.Lab = { $, C, E: window.Fesi, preview, still, gsap, num, clamp, lerp, view, canvas, axes, curve, dot, clip, slider, segment, scrub, progress, steps };
})();
