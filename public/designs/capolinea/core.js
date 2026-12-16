// Capolinea core: formulas, the one animation loop, timed runs, controls, scrolling, the
// coloured line beside the steps and the interchanges between chapters. grafo.js,
// moduli.js and laboratori.js build on window.Cap.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const preview = new URLSearchParams(location.search).has("preview");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = matchMedia("(min-width: 961px)");
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (gsap && ST) gsap.registerPlugin(ST);
  if (preview) document.documentElement.classList.add("is-preview");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // q12 → q₁₂, for text drawn outside KaTeX
  const sub = (t) => String(t).replace(/q(\d+)/g, (_, d) => "q" + [...d].map((c) => "₀₁₂₃₄₅₆₇₈₉"[c]).join(""));
  function make(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === "class" ? (el.className = v) : el.setAttribute(k, v);
    el.append(...kids);
    return el;
  }
  function svg(tag, attrs = {}, ...kids) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...kids);
    return el;
  }
  function tex(el, code, displayMode = false) {
    if (window.katex) katex.render(code, el, { displayMode, throwOnError: false });
    else el.textContent = code;
    return el;
  }
  for (const el of document.querySelectorAll("[data-tex]")) {
    const block = "block" in el.dataset, next = el.nextSibling, mark = !block && next && next.nodeType === 3 && next.data.match(/^[,.;:)»]+/);
    tex(el, el.dataset.tex, block);
    if (mark) { // a formula keeps its punctuation on the same line
      next.data = next.data.slice(mark[0].length);
      const box = make("span", { class: "cap-hold" });
      el.replaceWith(box); box.append(el, mark[0]);
    }
  }

  // ---- Loop -------------------------------------------------------------
  // Views draw only while on screen, and only when dirty or live.
  const views = [];
  let queued = false, last = 0;
  const io = new IntersectionObserver((list) => {
    for (const e of list) for (const v of views) if (v.el === e.target) { v.seen = e.isIntersecting; if (v.seen) v.dirty = true; }
    wake();
  }, { rootMargin: "60px" });
  const busy = (v) => v.seen && (v.dirty || (v.live && v.live()));
  function wake() {
    if (queued) return;
    if (views.some(busy)) { queued = true; requestAnimationFrame(frame); } else last = 0;
  }
  function frame(now) {
    queued = false;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    for (const v of views) if (busy(v)) { v.dirty = false; v.draw(now / 1000, dt); }
    wake();
  }
  function view(el, draw, live) {
    const v = { el, draw, live, seen: false, dirty: true, mark() { v.dirty = true; wake(); } };
    views.push(v);
    io.observe(el);
    return v;
  }

  // A run that ticks every ms while its element is on screen. tick() returns false at
  // the end; pressing the button again then calls again() and starts over.
  function runner({ el, ms, tick, btn, again }) {
    let on = false, over = false, left = 0;
    const gap = () => (typeof ms === "function" ? ms() : ms);
    const label = btn ? btn.textContent : "";
    const show = () => btn && (btn.textContent = on ? "Ferma" : label);
    const v = view(el, (now, dt) => {
      if (!on) return;
      left -= dt * 1000;
      for (let n = 0; left <= 0 && on && n < 400; n++) { left += gap(); if (tick() === false) r.end(); }
    }, () => on);
    const r = {
      get on() { return on; },
      start() { if (over) { over = false; again(); } on = true; left = 0; show(); v.mark(); },
      stop() { on = false; show(); },
      fresh() { over = false; r.stop(); },
      end() { over = true; r.stop(); },
    };
    if (btn) btn.addEventListener("click", () => (on ? r.stop() : r.start()));
    return r;
  }

  // ---- Canvas -----------------------------------------------------------
  function canvas(el, onSize) {
    const s = { el, ctx: el.getContext("2d"), w: 0, h: 0, dpr: 1 };
    const fit = () => {
      s.dpr = Math.min(2, window.devicePixelRatio || 1);
      s.w = el.clientWidth; s.h = el.clientHeight;
      el.width = Math.max(1, Math.round(s.w * s.dpr));
      el.height = Math.max(1, Math.round(s.h * s.dpr));
      onSize();
    };
    new ResizeObserver(fit).observe(el);
    s.start = () => { s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); s.ctx.clearRect(0, 0, s.w, s.h); return s.ctx; };
    return s;
  }

  // ---- Controls ---------------------------------------------------------
  function slider(id, fmt, onChange) {
    const el = $(id), out = el.parentElement.querySelector("output");
    const s = {
      el, v: +el.value, tw: null,
      show() {
        el.style.setProperty("--p", ((s.v - el.min) / (el.max - el.min)) * 100 + "%");
        out.textContent = fmt(s.v);
        el.setAttribute("aria-valuetext", fmt(s.v));
      },
      halt() { if (s.tw) { s.tw.kill(); s.tw = null; } },
      set(v, quiet) { s.v = clamp(v, +el.min, +el.max); el.value = s.v; s.show(); if (!quiet) onChange(s.v); },
      to(v, duration = 1.1, ease = "power3.out") {
        s.halt();
        if (!gsap || still || v === s.v) return s.set(v);
        const p = { v: s.v };
        s.tw = gsap.to(p, { v, duration, ease, onUpdate: () => { const r = Math.round(p.v); if (r !== s.v) s.set(r); }, onComplete: () => { s.tw = null; s.set(v); } });
      },
    };
    el.addEventListener("input", () => { s.halt(); s.v = +el.value; s.show(); onChange(s.v); });
    s.show();
    return s;
  }
  function segment(id, onChange) {
    const box = $(id);
    const s = {
      v: box.querySelector('[aria-pressed="true"]').dataset.v,
      set(v, quiet) { s.v = v; for (const b of box.children) b.setAttribute("aria-pressed", String(b.dataset.v === v)); if (!quiet) onChange(v); },
    };
    box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) s.set(b.dataset.v); });
    return s;
  }
  // Letters of a word as cells; mark(i) tells which have been read.
  function tape(el) {
    let cells = [];
    return {
      set(word) { el.replaceChildren(...(cells = [...word].map((s) => make("span", {}, s)))); if (!word) el.append(make("i", {}, "parola vuota")); },
      mark(i) { cells.forEach((c, k) => { c.className = k < i ? "is-read" : k === i ? "is-now" : ""; }); },
    };
  }
  // Keeps a text field inside an alphabet.
  function wordField(el, allowed, onChange) {
    el.addEventListener("input", () => {
      const ok = [...el.value.toLowerCase()].filter((s) => allowed().includes(s)).join("");
      if (ok !== el.value) el.value = ok;
      onChange(ok);
    });
  }
  // One panel of the stage at a time.
  function panels(section) {
    const all = [...section.querySelectorAll(".cap-panel")];
    return (name) => all.forEach((p) => (p.hidden = p.dataset.panel !== name));
  }

  // ---- Scrolling --------------------------------------------------------
  let lenis = null;
  if (!preview && !still && window.Lenis && gsap && ST) {
    // boxes that scroll on their own keep the wheel
    lenis = new Lenis({ lerp: 0.08, prevent: (n) => !!n.matches && n.matches(".cap-rules, textarea, .cap-panel") && n.scrollHeight > n.clientHeight + 1 });
    lenis.on("scroll", ST.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const go = (el, offset) => (lenis ? lenis.scrollTo(el, { offset }) : window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: still ? "auto" : "smooth" }));
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const el = document.querySelector(a.getAttribute("href"));
    if (!el) return;
    e.preventDefault();
    history.replaceState(null, "", a.getAttribute("href"));
    go(el, el.id === "inizio" ? -100 : -56);
    if (a.classList.contains("cap-skip")) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
  });
  document.addEventListener("toggle", () => ST && ST.refresh(), true);

  // Steps of a chapter: each applies its settings when it reaches the middle of the
  // screen (split layout) or on its button. A train waits beside the active one.
  function steps(section, apply) {
    const route = section.querySelector(".cap-route"), all = [...route.querySelectorAll(".cap-step")];
    const train = make("i", { class: "cap-train", "aria-hidden": "true" });
    route.prepend(train);
    const park = () => { const el = all.find((o) => o.classList.contains("is-active")) || all[0]; train.style.transform = `translateY(${el.offsetTop}px)`; };
    for (const el of all) {
      const set = Object.fromEntries(el.dataset.step.split(",").map((p) => p.split(":")));
      const run = () => { all.forEach((o) => o.classList.toggle("is-active", o === el)); park(); apply(set); };
      el.querySelector(".cap-try").addEventListener("click", () => { run(); if (!wide.matches) go(section.querySelector(".cap-stage"), -64); });
      const enter = () => wide.matches && run();
      if (gsap && ST && !preview) ST.create({ trigger: el, start: "top 62%", end: "bottom 62%", onEnter: enter, onEnterBack: enter });
    }
    all[0].classList.add("is-active");
    new ResizeObserver(park).observe(route);
  }

  // ---- Interchanges -----------------------------------------------------
  // Between two chapters the line leaves one column, runs along the border of the two
  // fields, stops at a shared station and goes down the other column in the new colour.
  if (!preview) {
    const mods = [...document.querySelectorAll(".cap-mod")], bands = [];
    for (let i = 1; i < mods.length; i++) {
      const el = svg("svg", { class: `cap-change from-${"abcd"[i - 1]} to-${"abcd"[i]}`, "aria-hidden": "true" });
      mods[i].before(el);
      bands.push([el, mods[i - 1], mods[i]]);
    }
    const draw = () => {
      for (const [el, a, b] of bands) {
        const w = el.clientWidth, h = el.clientHeight, m = h / 2;
        const x = (s) => s.querySelector(".cap-route").getBoundingClientRect().left + 7;
        const p = x(a), q = x(b), mid = (p + q) / 2, d = Math.sign(Math.round(q - p)), k = Math.min(m - 6, 44, Math.abs(q - p) / 2);
        el.setAttribute("viewBox", `0 0 ${w} ${h}`);
        const down = !d ? [`M${p} 0V${m}`, `M${p} ${m}V${h}`] : [`M${p} 0V${m - k}L${p + d * k} ${m}H${mid}`, `M${mid} ${m}H${q - d * k}L${q} ${m + k}V${h}`];
        el.replaceChildren(svg("path", { d: down[0], class: "is-from" }), svg("path", { d: down[1], class: "is-to" }), svg("rect", { x: mid - 30, y: m - 17, width: 60, height: 34, rx: 17 }));
      }
    };
    draw();
    new ResizeObserver(draw).observe(document.body);
  }

  // Current line in the bar.
  if (!preview) {
    const links = [...document.querySelectorAll(".cap-nav a")];
    const spy = new IntersectionObserver((list) => {
      for (const e of list) if (e.isIntersecting) for (const a of links) {
        const on = a.hash === "#" + e.target.id;
        on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
        if (on) a.parentElement.scrollTo({ left: a.offsetLeft - a.parentElement.offsetLeft - 20 }); // on a phone the bar is wider than the screen
      }
    }, { rootMargin: "-45% 0px -50%" });
    document.querySelectorAll("main > section").forEach((s) => spy.observe(s));
  }
  if (document.fonts) document.fonts.ready.then(() => { for (const v of views) v.dirty = true; wake(); if (ST) ST.refresh(); });

  window.Cap = { $, T: window.Tac, preview, still, gsap, clamp, sub, make, svg, tex, view, runner, canvas, slider, segment, tape, wordField, panels, steps };
})();
