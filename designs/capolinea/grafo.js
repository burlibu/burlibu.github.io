// Draws automata as transit maps, moves trains along them, plays a word on one or more
// automata, and runs the map in the opening screen.
(() => {
  "use strict";
  const { $, T, preview, still, gsap, clamp, sub, svg, view, runner, tape, wordField } = window.Cap;
  const R = 25;
  // A station is a circle, or a capsule when its name is long.
  const half = (q) => { const n = sub(q).length; return n <= 3 ? R : Math.max(R, n * 4.7 + 13); };
  const far = (n, x, y, hw = n.hw - R) => Math.hypot(Math.max(0, Math.abs(x - n.x) - hw), y - n.y); // distance from the spine of the capsule
  const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  const deg = (r) => (r * 180) / Math.PI;

  // Columns by distance from the start, rows sorted by the average row of the neighbours.
  function layout(m) {
    const dist = { [m.start]: 0 }, todo = [m.start], es = T.edges(m);
    for (let i = 0; i < todo.length; i++) for (const [p, , q] of es) if (p === todo[i] && !(q in dist)) { dist[q] = dist[p] + 1; todo.push(q); }
    const end = Math.max(...Object.values(dist));
    for (const q of m.states) if (!(q in dist)) dist[q] = end + 1;
    const cols = [];
    for (const q of m.states) (cols[dist[q]] ||= []).push(q);
    const row = {};
    const place = (c) => c.forEach((q, i) => (row[q] = i - (c.length - 1) / 2));
    cols.forEach(place);
    for (let k = 0; k < 8; k++) for (const c of k % 2 ? [...cols].reverse() : cols) {
      const pull = (q) => { const near = es.filter(([p, , r]) => p !== r && (p === q || r === q)).map(([p, , r]) => row[p === q ? r : p]); return near.length ? near.reduce((a, b) => a + b, 0) / near.length : 0; };
      const at = new Map(c.map((q) => [q, pull(q)]));
      c.sort((a, b) => at.get(a) - at.get(b)); place(c);
    }
    const pos = {};
    let x = 0;
    cols.forEach((c, i) => {
      const w = Math.max(...c.map(half));
      x += i ? w + 92 : 0;
      c.forEach((q) => (pos[q] = [x, row[q] * 118]));
      x += w;
    });
    return pos;
  }

  // graph(svg): set(automaton, positions), light(states), travel(edges, seconds, done)
  function graph(el, { onNode, onEmpty, onDrag } = {}) {
    let m = null, at = {}, links = new Map(), anim = null, box = [0, 0, 100, 100];
    const gL = svg("g"), gT = svg("g", { class: "g-trains" }), gS = svg("g"), gP = svg("g");
    el.replaceChildren(gL, gT, gS, gP);
    const v = view(el, frame, () => !!anim);

    const bez = (a, b, bend) => {
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, cx = (a.x + b.x) / 2 + (-dy / l) * bend * 2, cy = (a.y + b.y) / 2 + (dx / l) * bend * 2;
      return Array.from({ length: 61 }, (_, i) => { const t = i / 60, u = 1 - t; return [u * u * a.x + 2 * u * t * cx + t * t * b.x, u * u * a.y + 2 * u * t * cy + t * t * b.y]; });
    };
    // The least bent curve that keeps clear of the other stations.
    function route(p, q, twin) {
      const a = at[p], b = at[q], others = Object.values(at).filter((n) => n !== a && n !== b);
      let best = null;
      for (const bend of twin ? [24, 44, 70, 100, 140, 190, -100, -150] : [0, 34, -34, 64, -64, 100, -100, 145, -145, 190, -190]) {
        const pts = bez(a, b, bend);
        let hit = 0;
        for (const n of others) for (const [x, y] of pts) if (far(n, x, y) < R + 17) hit++;
        if (!best || hit < best.hit) best = { pts, hit };
        if (!hit) break;
      }
      return best.pts;
    }
    // A turning loop on the freest side of the station.
    function loop(q, taken) {
      const n = at[q], dirs = [-90, 90, -45, 45, -135, 135, 0, 180].map((d) => (d * Math.PI) / 180);
      const free = (d) => Math.min(Math.PI, ...taken.map((t) => turn(d, t)));
      const d = dirs.reduce((x, y) => (free(y) > free(x) + 0.12 ? y : x));
      const off = Math.cos(d) * (n.hw - R), P = (a, r) => [n.x + off + Math.cos(a) * r, n.y + Math.sin(a) * r];
      const [a, b, c, e] = [P(d, 0), P(d - 0.62, 112), P(d + 0.62, 112), P(d, 0)];
      return { d, pts: Array.from({ length: 61 }, (_, i) => { const t = i / 60, u = 1 - t; return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * e[k]); }) };
    }
    const path = (pts) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L");

    function set(aut, pos) {
      m = aut; anim = null; gT.replaceChildren();
      const auto = pos && m.states.every((q) => pos[q]) ? pos : layout(m);
      at = Object.fromEntries(m.states.map((q) => [q, { x: auto[q][0], y: auto[q][1], hw: half(q) }]));
      draw();
      return Object.fromEntries(m.states.map((q) => [q, [at[q].x, at[q].y]]));
    }
    function draw(keepBox) {
      links = new Map();
      const es = T.edges(m), angles = Object.fromEntries(m.states.map((q) => [q, []])), pills = [];
      const out = { L: [], S: [], P: [] };
      // trims the curve at the station's edge and puts the arrowhead there
      const arrow = (pts, q) => {
        const n = at[q], gap = R + (m.finals.includes(q) ? 15 : 8);
        let e = pts.length - 1;
        while (e > 1 && far(n, ...pts[e]) < gap) e--;
        const [x, y] = pts[e], [u, w] = pts[Math.max(0, e - 5)], a = deg(Math.atan2(y - w, x - u));
        return [pts.slice(0, e), svg("path", { class: "g-tip", d: "M-9 -9L4 0L-9 9", transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})` })];
      };
      const label = (syms, pts) => {
        const t = syms.join(" "), w = Math.max(24, t.length * 9.5 + 14);
        let spot = pts[30], least = Infinity;
        for (const i of [30, 25, 35, 20, 40, 15, 45]) {
          const [x, y] = pts[i], bad = pills.filter((p) => Math.abs(p[0] - x) < (p[2] + w) / 2 + 3 && Math.abs(p[1] - y) < 27).length + (Object.values(at).some((n) => far(n, x, y) < R + 17) ? 1 : 0);
          if (bad < least) { least = bad; spot = pts[i]; }
        }
        pills.push([...spot, w]);
        const g = svg("g", { class: "g-pill", transform: `translate(${spot[0].toFixed(1)} ${spot[1].toFixed(1)})` }, svg("rect", { x: -w / 2, y: -12.5, width: w, height: 25, rx: 12.5 }), svg("text", { y: 5.5 }, t));
        out.P.push(g);
        return g;
      };
      const add = (p, syms, q, pts) => {
        const [cut, tip] = arrow(pts, q);
        const line = svg("path", { class: "g-line" + (syms.every((s) => s === T.EPS) ? " is-silent" : ""), d: path(cut) });
        out.L.push(line, tip);
        links.set(p + "|" + q, { pts, line, tip, pill: label(syms, pts) });
      };
      const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (const [p, syms, q] of es) if (p !== q) {
        const pts = route(p, q, es.some((e) => e[0] === q && e[2] === p));
        angles[p].push(dir(pts[0], pts[12])); angles[q].push(dir(pts[60], pts[48]));
        add(p, syms, q, pts);
      }
      // where the trip begins: a short stub, from the left when there is room
      const s = at[m.start], taken = angles[m.start], roomy = (d) => Math.min(9, ...taken.map((t) => turn(d, t)));
      const d0 = [Math.PI, -Math.PI / 2, Math.PI / 2, 0].find((d) => roomy(d) > 0.55) ?? Math.PI;
      taken.push(d0);
      const side = Math.abs(Math.cos(d0)) > 0.5 ? s.hw - R : 0, reach = (r) => [s.x + Math.cos(d0) * (r + side), s.y + Math.sin(d0) * r];
      const a0 = reach(66), b0 = reach(R + (m.finals.includes(m.start) ? 14 : 7));
      out.L.push(svg("path", { class: "g-start", d: `M${a0}L${b0}` }), svg("path", { class: "g-tip is-start", d: "M-9 -9L4 0L-9 9", transform: `translate(${b0}) rotate(${deg(d0) + 180})` }));
      const ext = [a0];
      for (const [p, syms, q] of es) if (p === q) { const l = loop(p, angles[p]); angles[p].push(l.d); add(p, syms, q, l.pts); }
      for (const q of m.states) {
        const n = at[q], g = svg("g", { class: "g-stop", "data-q": q, transform: `translate(${n.x} ${n.y})` });
        if (m.finals.includes(q)) g.append(svg("rect", { class: "g-ring", x: -n.hw - 7, y: -R - 7, width: n.hw * 2 + 14, height: R * 2 + 14, rx: R + 7 }));
        g.append(svg("rect", { class: "g-disc", x: -n.hw, y: -R, width: n.hw * 2, height: R * 2, rx: R }), svg("text", { y: 6 }, sub(q)));
        if (onNode) { g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", `Stato ${q}${m.finals.includes(q) ? ", finale" : ""}`); }
        n.g = g; out.S.push(g);
        ext.push([n.x - n.hw - 10, n.y - R - 10], [n.x + n.hw + 10, n.y + R + 10]);
      }
      for (const l of links.values()) ext.push(...l.pts.filter((_, i) => i % 4 === 0));
      for (const [x, y, w] of pills) ext.push([x - w / 2, y - 13], [x + w / 2, y + 13]);
      if (!keepBox) {
        const xs = ext.map((p) => p[0]), ys = ext.map((p) => p[1]), x = Math.min(...xs) - 8, y = Math.min(...ys) - 8;
        box = [x, y, Math.max(...xs) + 8 - x, Math.max(...ys) + 8 - y];
        el.setAttribute("viewBox", box.map((n) => n.toFixed(1)).join(" "));
        el.style.setProperty("--need", Math.round(box[2] * 0.55) + "px"); // below this width the figure scrolls sideways
        el.style.setProperty("--most", Math.round(box[2] * 1.35) + "px"); // and above this it stops growing
      }
      gL.replaceChildren(...out.L); gS.replaceChildren(...out.S); gP.replaceChildren(...out.P);
    }
    // One train per edge, all together.
    function travel(list, seconds, done) {
      gT.replaceChildren();
      const runs = list.map(([p, q]) => links.get(p + "|" + q)).filter(Boolean);
      if (still || !runs.length) return done();
      anim = { t: 0, seconds, done, cars: runs.map((l) => { const g = svg("g", {}, svg("rect", { x: -17, y: -10, width: 34, height: 20, rx: 8 }), svg("path", { d: "M-9 -3H-3M3 -3H9" })); gT.append(g); return [g, l.pts]; }) };
      place(0);
      v.mark();
    }
    function place(t) {
      const k = ease(t) * 60, i = Math.min(59, Math.floor(k)), f = k - i;
      for (const [g, pts] of anim.cars) {
        const [a, b] = [pts[i], pts[i + 1]];
        g.setAttribute("transform", `translate(${a[0] + (b[0] - a[0]) * f} ${a[1] + (b[1] - a[1]) * f}) rotate(${deg(Math.atan2(b[1] - a[1], b[0] - a[0]))})`);
      }
    }
    function frame(now, dt) {
      if (!anim) return;
      anim.t = Math.min(1, anim.t + dt / anim.seconds);
      place(anim.t);
      if (anim.t >= 1) { const { done } = anim; anim = null; gT.replaceChildren(); done(); }
    }
    if (onNode) {
      const spot = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(el.getScreenCTM().inverse()); return [p.x, p.y]; };
      let held = null;
      el.addEventListener("pointerdown", (e) => {
        const g = e.target.closest(".g-stop");
        if (!g) return;
        held = { q: g.dataset.q, from: spot(e), moved: false };
        el.setPointerCapture(e.pointerId);
      });
      el.addEventListener("pointermove", (e) => {
        if (!held) return;
        const [x, y] = spot(e);
        if (!held.moved && Math.hypot(x - held.from[0], y - held.from[1]) < 6) return;
        if (!held.moved) { held.moved = true; onDrag(held.q, null); }
        const n = at[held.q];
        n.x = clamp(x, box[0] + 34, box[0] + box[2] - 34); n.y = clamp(y, box[1] + 34, box[1] + box[3] - 34);
        draw(true); onDrag(held.q, [n.x, n.y]);
      });
      el.addEventListener("pointerup", () => { const h = held; held = null; if (h && !h.moved) onNode(h.q); });
      el.addEventListener("pointercancel", () => (held = null));
      el.addEventListener("keydown", (e) => {
        const g = e.target.closest(".g-stop");
        if (!g || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        const q = g.dataset.q;
        onNode(q);
        if (at[q]) at[q].g.focus();
      });
      el.addEventListener("dblclick", (e) => { if (!e.target.closest(".g-stop")) onEmpty(spot(e)); });
    }
    return {
      set, travel, get aut() { return m; }, get box() { return box; },
      stop() { anim = null; gT.replaceChildren(); },
      light(states, kind = "is-on") { for (const q of m.states) at[q].g.classList.toggle(kind, states.includes(q)); },
      // colours stations by class: of[q] = 0…5
      paint(of) { for (const q of m.states) at[q].g.setAttribute("data-c", of[q]); },
      hot(list) { for (const [k, l] of links) { const on = list.some(([p, q]) => p + "|" + q === k); for (const n of [l.line, l.tip, l.pill]) n.classList.toggle("is-hot", on); } },
    };
  }

  // Plays a word on one or more graphs at once, letter by letter.
  function player({ el, graphs, tapeEl, say, play, step, input, text, end }) {
    const strip = tape(tapeEl), PACE = 0.62;
    let live = graphs, word = "", i = 0, sets = [], moving = false;
    const show = () => {
      live.forEach((g, k) => g.light(sets[k]));
      strip.mark(i);
      say.textContent = i < word.length ? text(word, i, sets) : end(word, sets);
    };
    const reset = () => {
      moving = false;
      live.forEach((g) => { g.stop(); g.hot([]); });
      i = 0; sets = live.map((g) => T.closure(g.aut, [g.aut.start]));
      strip.set(word); show();
    };
    const go = () => {
      if (moving) return true;
      if (i >= word.length) return false;
      const s = word[i];
      moving = true;
      let left = live.length;
      const arrive = () => { if (--left) return; moving = false; i++; show(); if (i >= word.length) run.end(); };
      live.forEach((g, k) => {
        const m = g.aut, via = [], to = new Set(), next = (p, t) => (m.delta[p] && m.delta[p][t]) || [];
        for (const p of sets[k]) for (const q of next(p, s)) { via.push([p, q]); to.add(q); }
        const all = T.closure(m, [...to]), silent = all.flatMap((p) => next(p, T.EPS).map((q) => [p, q]));
        g.hot([...via, ...silent]); g.light([]);
        g.travel(via, PACE, () => { sets[k] = all; g.light([...to]); silent.length ? g.travel(silent, PACE * 0.7, arrive) : arrive(); });
      });
      return true;
    };
    const run = runner({ el, ms: 240, tick: go, btn: play, again: reset });
    step.addEventListener("click", () => { run.stop(); if (i >= word.length && !moving) { run.fresh(); reset(); } else go(); });
    const api = {
      load(list, w) { live = list; word = w; input.value = w; run.fresh(); reset(); },
      word(w) { word = w; run.fresh(); reset(); },
      start() { run.fresh(); reset(); run.start(); },
    };
    wordField(input, () => live[0].aut.sigma.join(""), api.word);
    return api;
  }

  // ---- Opening map --------------------------------------------------------
  // The nine-state automaton of the slides: column = a's read, row = b's read, up to two.
  {
    const el = $("heroMap"), G = 236, S = 92, r = 24;
    const P = (i, j) => [120 + i * G + j * S, 96 + j * 226], name = (i, j) => `${i}${j}`;
    el.setAttribute("viewBox", "76 26 900 690");
    // b goes straight down, then at 45°, then down again
    const down = (i, j) => { const [x, y] = P(i, j), [u, w] = P(i, j + 1), k = (w - y - S) / 2; return [[x, y], [x, y + k], [u, y + k + S], [u, w]]; };
    const uturn = (x, y, s) => (s === "a" ? [[x, y], [x + 92, y], [x + 92, y - 56], [x + 22, y - 56], [x, y - 34], [x, y]] : [[x, y], [x, y + 84], [x - 56, y + 84], [x - 56, y + 22], [x - 34, y], [x, y]]);
    const rounded = (pts) => {
      let d = `M${pts[0]}`;
      for (let k = 1; k < pts.length - 1; k++) {
        const c = pts[k], cut = (t) => { const l = Math.hypot(t[0] - c[0], t[1] - c[1]), f = Math.min(18, l / 2) / l; return [c[0] + (t[0] - c[0]) * f, c[1] + (t[1] - c[1]) * f]; };
        d += `L${cut(pts[k - 1])}Q${c} ${cut(pts[k + 1])}`;
      }
      return d + `L${pts[pts.length - 1]}`;
    };
    const tracks = {}, stops = {}, lines = { a: [], b: [] }, gs = svg("g");
    const track = (key, s, pts) => lines[s].push((tracks[key] = svg("path", { class: "h-track is-" + s, d: rounded(pts) })));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const [x, y] = P(i, j), last = i === 2 && j === 2;
      track(name(i, j) + "a", "a", i < 2 ? [[x, y], P(i + 1, j)] : uturn(x, y, "a"));
      track(name(i, j) + "b", "b", j < 2 ? down(i, j) : uturn(x, y, "b"));
      const g = (stops[name(i, j)] = svg("g", { class: "h-stop", transform: `translate(${x} ${y})` }));
      if (last) g.append(svg("circle", { r: r + 15, class: "h-ring" }));
      g.append(svg("circle", { r }));
      gs.append(g);
    }
    const [ex, ey] = P(2, 2), [sx, sy] = P(0, 0);
    const car = svg("g", { class: "h-car" }, svg("rect", { x: -30, y: -17, width: 60, height: 34, rx: 13 }), svg("path", { d: "M-18 -5H-6M4 -5H18" }));
    el.append(...lines.b, ...lines.a, gs, svg("text", { class: "h-name", x: sx - 28, y: sy - 44 }, "partenza"), svg("text", { class: "h-name", x: ex + 50, y: ey + 46 }, "capolinea"), car);

    let word = "", at = [0, 0], trip = null, queue = [], auto = null;
    const put = ([x, y], a = 0) => car.setAttribute("transform", `translate(${x} ${y}) rotate(${a})`);
    const say = () => {
      const miss = ["a", "b"].map((s) => [Math.max(0, 2 - [...word].filter((c) => c === s).length), s]).filter(([n]) => n);
      $("heroWord").textContent = word.length > 14 ? "…" + word.slice(-14) : word || " ";
      $("heroSay").textContent = !miss.length ? "È al capolinea: parola accettata." : `${miss.length === 1 && miss[0][0] === 1 ? "Manca" : "Mancano"} ancora ${miss.map(([n, s]) => `${n === 1 ? "una" : "due"} ${s}`).join(" e ")}.`;
      for (const [k, g] of Object.entries(stops)) g.classList.toggle("is-on", !trip && k === name(...at));
    };
    const v = view(el, (now, dt) => {
      if (!trip && queue.length) begin(queue.shift());
      if (!trip) return;
      trip.t = Math.min(1, trip.t + dt / 0.6);
      const p = trip.path, l = p.getTotalLength(), k = ease(trip.t) * l;
      const c = p.getPointAtLength(k), a = p.getPointAtLength(Math.max(0, k - 3)), b = p.getPointAtLength(Math.min(l, k + 3));
      put([c.x, c.y], deg(Math.atan2(b.y - a.y, b.x - a.x)));
      if (trip.t >= 1) { at = trip.to; trip = null; say(); }
    }, () => !!trip || queue.length > 0);
    function begin(s) {
      word += s;
      const to = s === "a" ? [Math.min(2, at[0] + 1), at[1]] : [at[0], Math.min(2, at[1] + 1)];
      if (still) { at = to; put(P(...at)); } else trip = { path: tracks[name(...at) + s], to, t: 0 };
      say();
    }
    const ride = (s) => { if (queue.length < 4) queue.push(s); v.mark(); };
    const reset = () => { word = ""; at = [0, 0]; trip = null; queue = []; put(P(0, 0)); say(); };
    const mine = () => { clearInterval(auto); auto = null; };
    let touched = false;
    const hand = (fn) => () => { touched = true; mine(); fn(); };
    $("heroA").addEventListener("click", hand(() => ride("a")));
    $("heroB").addEventListener("click", hand(() => ride("b")));
    $("heroNew").addEventListener("click", hand(reset));
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== "a" && e.key !== "b") || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || scrollY > innerHeight * 0.7) return;
      hand(() => ride(e.key))();
    });
    reset();
    // The lines draw themselves once, then the train makes one short trip on its own.
    if (gsap && !still) {
      const all = Object.values(tracks);
      for (const p of all) p.style.strokeDasharray = p.style.strokeDashoffset = p.getTotalLength();
      gsap.to(all, { strokeDashoffset: 0, duration: 0.9, stagger: 0.045, ease: "power2.inOut", onComplete: () => all.forEach((p) => p.removeAttribute("style")) });
      const demo = preview ? "abbaab" : "abab";
      let k = 0;
      const next = () => {
        if (k < demo.length) return ride(demo[k++]);
        if (!preview) return mine();
        if (k++ > demo.length + 1) { k = 0; reset(); }
      };
      setTimeout(() => { if (!touched) auto = setInterval(next, 900); }, 1600);
    }
  }

  Object.assign(window.Cap, { graph, player });
})();
