// Fire Dispatch HQ UI: runs the engine (game.js) on a fixed step decoupled
// from requestAnimationFrame, hands the state to the 3D city (city.js), draws
// the pins and name tags on a 2D canvas above it, and keeps the HUD, the
// dispatch pop-up, the fleet cards and the 112 log in sync. The loop stops
// while the section is off-screen. ?seed=N fixes the shift; in ?preview the
// autopilot dispatches at 2x.
import { createCity, iso, ground } from "./city.js";

(async () => {
  const D = window.Dispatch;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const preview = params.has("preview");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const root = $("fdhq"), map = $("map"), cv = $("cv"), ctx = cv.getContext("2d");
  const pop = $("pop"), tip = $("tip"), side = $("side");
  const WORLD = { w: D.W * D.B, h: D.H * D.B };
  const TRUCK_COLOR = { engine: "#e8261c", ladder: "#f08a00", quick: "#1d63d8" };
  const LEVEL_COLOR = { 1: "#f5a800", 2: "#f26a12", 3: "#dc2318" };
  const THREAT = { 1: "MODERATA", 2: "ALTA", 3: "CRITICA" };
  const CODE_TEXT = { green: "CODICE VERDE", yellow: "CODICE GIALLO", red: "CODICE ROSSO" };

  const int = (n) => Math.round(n).toLocaleString("it-IT");
  const eur = (n) => (n < -0.5 ? "−" : "") + "€" + int(Math.abs(n));
  const eurShort = (n) => (n >= 1e6 ? "€" + (n / 1e6).toFixed(1).replace(".", ",") + " M" : n >= 1e3 ? "€" + Math.round(n / 1e3) + "k" : "€" + int(n));
  const km = (units) => ((units * D.M_PER_UNIT) / 1000).toFixed(1).replace(".", ",") + " km";
  const mins = (gameSec) => Math.max(1, Math.round((gameSec * D.CLOCK_RATE) / 60)) + " min";
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  root.classList.toggle("is-preview", preview);
  let s, speed, acc = 0, last = 0, raf = 0, lastUi = 0, autoTick = 0, ended = false;
  let city;
  try {
    city = createCity($("gl"), D, { reduced });
  } catch (e) {
    map.classList.add("no-gl");
    return;
  }
  const PHOTO = city.portraits();
  let visible = true, logShown = 0, logLen = -1;
  let selected = null, popKey = "", hover = null, hiTruck = null, pointer = null;
  const view = { k: 1, x: 0, y: 0, fitted: true };
  let cssW = 0, cssH = 0, dpr = 1, inset = 0; // inset: what the printed strip covers on the right

  // ---------- game ----------
  function newGame() {
    const seed = +params.get("seed") || (Math.random() * 0xffff) | 0;
    s = D.create(seed);
    city.setGame(s);
    acc = 0;
    ended = false;
    logShown = 0;
    logLen = -1;
    $("log").textContent = "";
    closePop();
    buildFleet();
    setSpeed(preview ? 2 : 1);
    ui();
  }

  function setSpeed(v) {
    speed = v;
    for (const b of document.querySelectorAll("[data-speed]")) b.setAttribute("aria-pressed", String(+b.dataset.speed === v));
    map.toggleAttribute("data-paused", v === 0);
    $("knob").style.setProperty("--turn", { 0: -72, 1: -24, 2: 24, 4: 72 }[v] + "deg");
    last = 0;
    schedule();
  }

  // ---------- view: screen is the isometric projection of the world * k + (x, y) ----------
  const at = (wx, wz, h) => {
    const [u, v] = iso(wx, wz, h);
    return [u * view.k + view.x, v * view.k + view.y];
  };
  const under = (px, py, h) => ground((px - view.x) / view.k, (py - view.y) / view.k, h);
  // the board's box on the isometric plane, its rim and the tallest roofs included
  const BOX = { x0: iso(-36, WORLD.h + 36)[0], x1: iso(WORLD.w + 36, -36)[0], y0: iso(-36, -36, 24)[1], y1: iso(WORLD.w + 36, WORLD.h + 36, -18)[1] };
  function fitK() {
    const pad = cssW < 560 ? 6 : 14;
    return Math.min((cssW - inset - pad * 2) / (BOX.x1 - BOX.x0), (cssH - pad * 2) / (BOX.y1 - BOX.y0));
  }
  function fit() {
    view.k = fitK();
    view.fitted = true;
    clampView();
  }
  function clampView() {
    const k = view.k, w = (BOX.x1 - BOX.x0) * k, h = (BOX.y1 - BOX.y0) * k, m = 60;
    const x = w <= cssW - inset ? (cssW - inset - w) / 2 : Math.min(m, Math.max(cssW - inset - w - m, view.x + BOX.x0 * k));
    // on a phone the city sits near the top, leaving the lower half to the docked pop-up
    const y = h <= cssH ? (cssW < 560 ? Math.min(50, cssH - h) : (cssH - h) / 2) : Math.min(m, Math.max(cssH - h - m, view.y + BOX.y0 * k));
    view.x = x - BOX.x0 * k;
    view.y = y - BOX.y0 * k;
  }
  function zoomAt(px, py, f) {
    const k = Math.min(fitK() * 6, Math.max(fitK() * 0.9, view.k * f));
    view.x = px - (px - view.x) * (k / view.k);
    view.y = py - (py - view.y) * (k / view.k);
    view.k = k;
    view.fitted = false;
    clampView();
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cssW = map.clientWidth;
    cssH = map.clientHeight;
    inset = innerWidth > 1000 && !preview ? $("log").offsetWidth + 24 : 0;
    cv.width = Math.max(1, Math.round(cssW * dpr));
    cv.height = Math.max(1, Math.round(cssH * dpr));
    city.resize(cssW, cssH, dpr);
    if (view.fitted) fit();
    else clampView();
    pop.classList.toggle("is-docked", cssW < 560);
    schedule();
  }

  // ---------- drawing: the 3D city, then pins and tags on the overlay ----------
  const FONT = '"Bowlby One", Impact, sans-serif', INK = "#1c1a17";
  function draw(now, alpha) {
    city.draw({ view, w: cssW, h: cssH, now, alpha, speed, hot: hiTruck, colors: TRUCK_COLOR });
    const g = ctx, k = view.k, time = reduced ? 0 : now / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, cssW, cssH);
    g.textAlign = "center";
    g.textBaseline = "middle";

    for (const f of s.fires) if (selected === f.id || (hover && hover.fire === f.id)) outline(g, f.lot, selected === f.id, time);

    // truck name tags
    const placed = [];
    for (const t of s.trucks) {
      const home = t.state === "base" || t.state === "refill";
      if (home && hiTruck !== t.id) continue;
      let [x, y] = at(t.px + (t.x - t.px) * alpha, t.py + (t.y - t.py) * alpha, 20);
      const big = hiTruck === t.id || (hover && hover.truck === t.id);
      g.font = `${big ? 12 : 10}px ${FONT}`;
      const w = g.measureText(t.name).width + 14, h = big ? 21 : 18;
      // a number plate on a stalk, lifted clear of the plates already there
      const foot = y;
      for (const p of placed) if (Math.abs(p.x - x) < (p.w + w) / 2 + 4 && Math.abs(p.y - y) < h + 6) y = p.y - h - 6;
      placed.push({ x, y, w });
      g.fillStyle = INK;
      g.fillRect(x - 1, y - 5, 2, foot - y + 9);
      g.fillRect(x - w / 2 - 2, y - h - 6, w + 4, h + 4);
      g.fillStyle = TRUCK_COLOR[t.type];
      g.fillRect(x - w / 2, y - h - 4, w, h);
      g.fillStyle = "#ffffff";
      g.fillText(t.name, x, y - h / 2 - 3.5);
    }

    // fire signs: a warning triangle, and under it what is left of the building
    for (const f of s.fires) {
      const l = f.lot, b = l.f, col = LEVEL_COLOR[f.level], bob = f.level === 3 ? Math.sin(time * 6) * 2 : 0;
      const [x, y0] = at(b.cx, b.cz, b.h + 26 + f.hp * 0.1), y = y0 - 6 + bob, R = k < 1 ? 15 : 19;
      const tri = (r) => {
        g.beginPath();
        for (const a of [-90, 30, 150]) g.lineTo(x + Math.cos((a * Math.PI) / 180) * r, y + Math.sin((a * Math.PI) / 180) * r);
        g.closePath();
      };
      g.lineJoin = "round";
      tri(R);
      g.lineWidth = 9;
      g.strokeStyle = INK;
      g.stroke();
      g.lineWidth = 5;
      g.strokeStyle = g.fillStyle = col;
      g.stroke();
      g.fill();
      g.fillStyle = f.level === 1 ? INK : "#ffffff";
      g.font = `${R * 0.95}px ${FONT}`;
      g.fillText(f.level, x, y + 1.5);
      const w = R * 2.3, top = y + R * 0.5 + 8;
      g.fillStyle = INK;
      g.fillRect(x - w / 2 - 2, top, w + 4, 8);
      g.fillStyle = "#ffffff";
      g.fillRect(x - w / 2, top + 2, w, 4);
      g.fillStyle = l.integrity > 50 ? "#22a852" : l.integrity > 25 ? "#f5a800" : "#dc2318";
      g.fillRect(x - w / 2, top + 2, (w * Math.max(0, l.integrity)) / 100, 4);
    }
  }

  // a line around the foot of the chosen building
  function outline(g, l, strong, time) {
    const b = l.f, r = b.w / 2 + 3 + (strong ? Math.sin(time * 4) : 0);
    g.beginPath();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.lineTo(...at(b.cx + i * r, b.cz + j * r, 1.5));
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = strong ? 7 : 5;
    g.strokeStyle = "#ffffff";
    g.stroke();
    g.lineWidth = strong ? 3.5 : 2;
    g.strokeStyle = LEVEL_COLOR[3];
    g.stroke();
  }

  // the home tile has no console: the camera stays close and drifts to the busiest fire
  function follow(dt) {
    const crews = (f) => s.trucks.filter((t) => t.fire === f.id && t.state === "engaged").length;
    const f = s.fires.reduce((a, b) => (!a || crews(b) > crews(a) ? b : a), null);
    const [u, v] = f && crews(f) ? iso(f.lot.f.cx, f.lot.f.cz, f.lot.f.h / 2) : iso(450, 380);
    const e = view.fitted ? 1 : Math.min(1, dt * 0.9);
    view.k = fitK() * 3.6;
    view.fitted = false;
    view.x += (cssW / 2 - u * view.k - view.x) * e;
    view.y += (cssH * 0.56 - v * view.k - view.y) * e;
  }

  // ---------- hit testing ----------
  function hit(px, py) {
    for (const f of s.fires) {
      const b = f.lot.f, [x, y] = at(b.cx, b.cz, b.h + 26 + f.hp * 0.1);
      if (Math.hypot(x - px, y - 6 - py) < 18) return { fire: f.id };
    }
    for (const t of s.trucks) {
      const [x, y] = at(t.x, t.y, 8);
      if (Math.hypot(x - px, y - py) < Math.max(12, 13 * view.k)) return { truck: t.id };
    }
    // walk the line of sight down through the building's height
    for (const f of s.fires) {
      const b = f.lot.f;
      for (let h = b.h; h >= 0; h -= 3) {
        const [wx, wz] = under(px, py, h);
        if (Math.abs(wx - b.cx) < b.w / 2 + 2 && Math.abs(wz - b.cz) < b.w / 2 + 2) return { fire: f.id };
      }
    }
    return null;
  }

  // ---------- pointer: pan, pinch, wheel zoom, hover and click ----------
  const pts = new Map();
  let drag = null, pinch = null;
  const local = (e) => {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  cv.addEventListener("pointerdown", (e) => {
    const [x, y] = local(e);
    pts.set(e.pointerId, [x, y]);
    cv.setPointerCapture(e.pointerId);
    if (pts.size === 1) drag = { x, y, vx: view.x, vy: view.y, moved: false };
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, vx: view.x, vy: view.y };
      drag = null;
    }
  });

  cv.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    pointer = [x, y];
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [x, y]);
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      view.k = pinch.k;
      view.x = pinch.vx + ((a[0] + b[0]) / 2 - pinch.cx);
      view.y = pinch.vy + ((a[1] + b[1]) / 2 - pinch.cy);
      zoomAt(pinch.cx, pinch.cy, d / pinch.d);
      return;
    }
    if (drag) {
      if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) > 5) {
        drag.moved = true;
        cv.classList.add("is-panning");
        hideTip();
      }
      if (drag.moved) {
        view.x = drag.vx + x - drag.x;
        view.y = drag.vy + y - drag.y;
        view.fitted = false;
        clampView();
        return;
      }
    }
    if (e.pointerType === "mouse") {
      hover = hit(x, y);
      cv.classList.toggle("is-pointing", !!hover);
      tipUpdate();
    }
    const [wx, wy] = under(x, y);
    const inside = wx >= 0 && wy >= 0 && wx < WORLD.w && wy < WORLD.h;
    $("coords").textContent = (inside ? `SETTORE ${String.fromCharCode(65 + Math.floor(wx / D.B))}${Math.floor(wy / D.B) + 1} · ${int(wx * D.M_PER_UNIT)} / ${int(wy * D.M_PER_UNIT)} M` : "FUORI MAPPA") + ` · ZOOM ${(view.k / fitK()).toFixed(1)}×`;
  });

  const release = (e) => {
    if (drag && !drag.moved && e.type === "pointerup") click(...local(e));
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    drag = null;
    cv.classList.remove("is-panning");
  };
  cv.addEventListener("pointerup", release);
  cv.addEventListener("pointercancel", release);
  cv.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") {
      hover = null;
      pointer = null;
      hideTip();
    }
  });
  cv.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomAt(...local(e), Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  function click(x, y) {
    const h = hit(x, y);
    if (h && h.fire) openPop(h.fire);
    else if (h && h.truck !== undefined && s.trucks[h.truck].fire) openPop(s.trucks[h.truck].fire);
    else closePop();
  }

  $("zoomIn").addEventListener("click", () => zoomAt(cssW / 2, cssH / 2, 1.4));
  $("zoomOut").addEventListener("click", () => zoomAt(cssW / 2, cssH / 2, 1 / 1.4));
  $("zoomFit").addEventListener("click", fit);

  // ---------- hover telemetry ----------
  function hideTip() {
    tip.hidden = true;
  }
  function tipUpdate() {
    if (!hover || !pointer) return hideTip();
    let html, color;
    if (hover.fire) {
      const f = D.fireById(s, hover.fire);
      if (!f) return hideTip();
      const on = s.trucks.filter((t) => t.fire === f.id).map((t) => t.name);
      color = LEVEL_COLOR[f.level];
      html = `<b>${esc(f.lot.addr)}</b>
        <span>${D.KINDS[f.lot.kind].label} <em>P${f.level}</em></span>
        <span>Fiamme <em>${Math.round(f.hp)}%</em></span>
        <span>Spegnimento <em>${Math.max(0, Math.round((1 - f.hp / f.peak) * 100))}%</em></span>
        <span>Struttura <em>${Math.max(0, Math.round(f.lot.integrity))}%</em></span>
        <span>Unità <em>${on.length ? on.join(", ") : "nessuna"}</em></span>`;
    } else {
      const t = s.trucks[hover.truck], k = D.TRUCKS[t.type];
      color = TRUCK_COLOR[t.type];
      html = `<b>${t.name} · ${k.label}</b>
        <span>Stato <em>${D.STATUS[t.state]}</em></span>
        <span>Acqua <em>${int(t.water)} / ${int(k.tank)} L</em></span>
        <span>Carburante <em>${Math.round(t.fuel)}%</em></span>
        <span>Squadra <em>${k.crew} operatori</em></span>
        <span>Percorsi <em>${km(t.odo)}</em></span>`;
    }
    tip.innerHTML = html;
    tip.style.setProperty("--tc", color);
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = pointer[0] + 16, y = pointer[1] + 14;
    if (x + w > cssW - 8) x = pointer[0] - w - 14;
    if (y + h > cssH - 8) y = pointer[1] - h - 12;
    tip.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
  }

  // ---------- dispatch pop-up ----------
  function openPop(id) {
    if (!D.fireById(s, id)) return;
    selected = id;
    popKey = "";
    pop.hidden = false;
    popUpdate();
    placePop();
    const first = pop.querySelector(".fdhq-key:not(:disabled)") || pop.querySelector(".fdhq-x");
    if (first) first.focus({ preventScroll: true });
  }
  function closePop() {
    if (selected === null && pop.hidden) return;
    selected = null;
    pop.hidden = true;
  }

  function placePop() {
    if (pop.hidden || pop.classList.contains("is-docked")) return;
    const f = D.fireById(s, selected);
    if (!f) return;
    const w = pop.offsetWidth, h = pop.offsetHeight, l = f.lot;
    const b = l.f, [cx, cy] = at(b.cx, b.cz, b.h / 2), half = b.w * view.k * 0.72 + 22;
    let x = cx + half;
    if (x + w > cssW - inset - 12) x = cx - half - w;
    x = Math.max(12, Math.min(cssW - inset - w - 12, x));
    const y = Math.max(12, Math.min(cssH - h - 12, cy - h / 2));
    pop.style.left = x + "px";
    pop.style.top = y + "px";
  }

  // rebuilt only when the list of choices changes; the numbers update in place
  function popUpdate() {
    const f = D.fireById(s, selected);
    if (!f) return closePop();
    const l = f.lot, kind = D.KINDS[l.kind];
    const others = s.trucks.filter((t) => t.fire !== f.id);
    const key = others.map((t) => t.id + t.state + (D.readiness(s, t) || "")).join("|") + f.level;
    if (key !== popKey) {
      popKey = key;
      const ladderComing = s.trucks.some((t) => t.fire === f.id && D.TRUCKS[t.type].ladder);
      const notes = [];
      if (kind.tall && !ladderComing) notes.push("Edificio alto: senza autoscala sul posto l'acqua arriva solo al 30%.");
      if (kind.chem) notes.push("Sostanze chimiche: l'acqua è efficace al 75%. Servono più mezzi.");
      pop.innerHTML = `
        <header data-l="${f.level}">
          <span class="fdhq-pri">${f.level}</span>
          <div><p>${kind.label} · ${km(distanceFromHq(l))} dalla caserma</p><h3 id="popTitle">${esc(l.addr)}</h3></div>
          <button type="button" class="fdhq-x" data-close aria-label="Chiudi">×</button>
        </header>
        <div class="fdhq-pop-stats">
          <div><span>Fiamme <b data-v="hp"></b></span><div class="fdhq-studs"><i data-b="hp"></i></div></div>
          <div><span>Struttura <b data-v="int"></b></span><div class="fdhq-studs"><i data-b="int"></i></div></div>
        </div>
        ${notes.map((n) => `<p class="fdhq-warn">${n}</p>`).join("")}
        <p class="fdhq-on">Minaccia <b data-v="threat"></b> · Assegnati <b data-v="on"></b></p>
        <h4>Chi mandi?</h4>
        <div class="fdhq-keys">${others.map((t) => {
          const k = D.TRUCKS[t.type], why = D.readiness(s, t);
          return `<button type="button" class="fdhq-key" data-send="${t.id}"${why ? " disabled" : ""} aria-label="Invia ${t.name}, ${k.label}">
            <img src="${PHOTO[t.type]}" alt="" /><b>${t.name}</b><small>${why ? why : `${mins(D.eta(s, t, f))} · ${int(t.water)} L`}</small>
          </button>`;
        }).join("")}</div>`;
    }
    const set = (k, v) => (pop.querySelector(`[data-v="${k}"]`).textContent = v);
    set("hp", Math.round(f.hp) + "%");
    set("int", Math.max(0, Math.round(l.integrity)) + "%");
    set("threat", THREAT[f.level]);
    const on = s.trucks.filter((t) => t.fire === f.id);
    set("on", on.length ? on.map((t) => t.name).join(", ") : "—");
    const hp = pop.querySelector('[data-b="hp"]'), it = pop.querySelector('[data-b="int"]');
    hp.style.width = f.hp + "%";
    hp.style.setProperty("--bc", LEVEL_COLOR[f.level]);
    it.style.width = Math.max(0, l.integrity) + "%";
    it.style.setProperty("--bc", l.integrity > 50 ? "#22a852" : l.integrity > 25 ? "#f5a800" : "#dc2318");
  }

  const hqDist = new Map();
  function distanceFromHq(l) {
    if (!hqDist.has(l.node)) hqDist.set(l.node, (D.astar(s.hq, l.node).length - 1) * D.B + 26);
    return hqDist.get(l.node);
  }

  pop.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-close")) return closePop();
    if (b.dataset.send !== undefined && D.dispatch(s, +b.dataset.send, selected)) ui();
  });

  // ---------- fleet cards ----------
  function buildFleet() {
    $("fleet").innerHTML = s.trucks.map((t) => {
      const k = D.TRUCKS[t.type];
      return `<li class="fdhq-bay" data-id="${t.id}" style="--tc:${TRUCK_COLOR[t.type]}">
        <b class="fdhq-bay-name">${t.name}</b>
        <button type="button" class="fdhq-tray" data-see="${t.id}" aria-label="Inquadra ${t.name}, ${k.label}" title="${k.label}, ${k.crew} operatori: inquadra">
          <img src="${PHOTO[t.type]}" alt="" /><span data-v="where"></span>
        </button>
        <em class="fdhq-tape" data-v="state"></em>
        <span class="fdhq-tube" title="Acqua"><i data-b="water"></i></span>
        <span class="fdhq-tank" title="Carburante"><i data-b="fuel"></i></span>
        <span class="fdhq-figs"><b data-v="water"></b><b data-v="fuel"></b></span>
        <button type="button" class="fdhq-back" data-recall="${t.id}" hidden aria-label="Richiama ${t.name} in caserma" title="Rientra in caserma"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 2.5 3 6l3.5 3.5M3.5 6H9a3.6 3.6 0 0 1 0 7.2H6" /></svg></button>
      </li>`;
    }).join("");
  }

  function fleetUpdate() {
    for (const t of s.trucks) {
      const li = $("fleet").children[t.id], k = D.TRUCKS[t.type], f = D.fireById(s, t.fire);
      const set = (v, text) => (li.querySelector(`[data-v="${v}"]`).textContent = text);
      li.dataset.state = t.state;
      set("state", D.STATUS[t.state].replace(/^IN (?!V)/, ""));
      set("where", f ? f.lot.addr : t.state === "returning" ? "Caserma" : "");
      set("water", int(t.water) + " L");
      set("fuel", Math.round(t.fuel) + "%");
      li.querySelector('[data-b="water"]').style.width = (t.water / k.tank) * 100 + "%";
      li.querySelector('[data-b="fuel"]').style.width = t.fuel + "%";
      li.classList.toggle("is-low", t.fuel < 20);
      li.querySelector(".fdhq-back").hidden = t.state === "base" || t.state === "refill" || t.state === "returning";
    }
  }

  // bring a truck to the middle of the map, close enough to see the model
  function see(t) {
    view.k = Math.max(view.k, Math.min(fitK() * 6, 2.4));
    view.fitted = false;
    const [u, v] = iso(t.x, t.y, 6);
    view.x = (cssW - inset) / 2 - u * view.k;
    view.y = cssH / 2 - v * view.k;
    clampView();
    side.classList.remove("is-open");
    $("handle").setAttribute("aria-expanded", "false");
  }

  $("fleet").addEventListener("click", (e) => {
    const b = e.target.closest("[data-recall]");
    if (b && D.recall(s, +b.dataset.recall)) ui();
    const eye = e.target.closest("[data-see]");
    if (eye) see(s.trucks[+eye.dataset.see]);
  });
  $("fleet").addEventListener("pointerover", (e) => {
    const li = e.target.closest(".fdhq-bay");
    hiTruck = li ? +li.dataset.id : null;
  });
  $("fleet").addEventListener("pointerleave", () => (hiTruck = null));

  // ---------- 112 log ----------
  function logUpdate() {
    const list = $("log");
    for (; logShown < s.log.length; logShown++) {
      const e = s.log[logShown];
      const li = document.createElement("li");
      li.dataset.kind = e.kind;
      const tag = e.pri ? `<b data-l="${e.pri}">P${e.pri}</b> ` : "";
      const body = e.fire && (e.kind === "call" || e.kind === "alarm") ? `<button type="button" data-fire="${e.fire}">${tag}${esc(e.text)}</button>` : tag + esc(e.text);
      li.innerHTML = `<time>${e.at}</time><span>${body}</span>`;
      list.prepend(li);
    }
    while (list.children.length > 80) list.lastChild.remove();
  }
  $("log").addEventListener("click", (e) => {
    const b = e.target.closest("[data-fire]");
    if (!b) return;
    if (!D.fireById(s, +b.dataset.fire)) return;
    side.classList.remove("is-open");
    $("handle").setAttribute("aria-expanded", "false");
    openPop(+b.dataset.fire);
  });

  // ---------- HUD ----------
  // characters in little windows; rebuilt only when the text changes
  function drums(el, text) {
    if (el.dataset.text === text) return;
    const old = el.dataset.text || "";
    el.dataset.text = text;
    el.setAttribute("aria-label", text);
    el.innerHTML = [...text].map((c, i) => `<i${/\d/.test(c) ? "" : ' class="sep"'}${old.length === text.length && old[i] !== c ? " data-new" : ""}>${c}</i>`).join("");
  }

  function ui() {
    drums($("clock"), D.clock(s));
    $("code").dataset.code = s.code;
    $("codeText").textContent = CODE_TEXT[s.code];
    const b = $("budget");
    drums(b, eur(s.budget));
    b.classList.toggle("fdhq-neg", s.budget < 0);
    const rep = Math.round(s.rep);
    $("rep").textContent = rep + "%";
    $("repMeter").setAttribute("aria-valuenow", rep);
    $("repMeter").style.setProperty("--needle", (s.rep / 100) * 150 - 75 + "deg");
    const free = D.staffFree(s);
    $("staff").textContent = `${free}/${s.staff}`;
    if ($("pegs").dataset.n !== free + "/" + s.staff) {
      $("pegs").dataset.n = free + "/" + s.staff;
      $("pegs").innerHTML = Array.from({ length: s.staff }, (_, i) => `<i${i < free ? "" : ' class="out"'}></i>`).join("");
    }
    const hire = $("hire");
    hire.disabled = s.hired >= D.HIRE.max || s.budget < D.HIRE.cost || !!s.over;
    hire.title = s.hired >= D.HIRE.max ? "Straordinari esauriti per questo turno" : `Richiama ${D.HIRE.staff} operatori fuori turno`;
    $("saved").textContent = s.saved;
    $("lost").textContent = s.lost;
    $("avoided").textContent = eurShort(s.avoided);
    const home = s.trucks.filter((t) => t.state === "base" || t.state === "refill").length;
    $("active").textContent = `${s.fires.length} ${s.fires.length === 1 ? "attiva" : "attive"}`;
    $("handleText").textContent = `Flotta ${home}/${s.trucks.length} in caserma · ${s.fires.length} ${s.fires.length === 1 ? "attiva" : "attive"}`;
    fleetUpdate();
    if (s.log.length !== logLen) {
      logUpdate();
      logLen = s.log.length;
    }
    if (selected !== null) popUpdate();
    if (hover) tipUpdate();
  }

  // ---------- end of shift ----------
  function finish() {
    ended = true;
    if (preview) return setTimeout(newGame, 2500);
    const win = s.over === "win";
    $("endEyebrow").textContent = win ? "Rapporto di fine turno · 14:00" : `Turno sospeso alle ${D.clock(s)}`;
    $("endTitle").textContent = win ? (s.lost ? "Turno concluso" : "Città intatta") : "Fiducia persa";
    $("endText").textContent = win
      ? `Il turno è finito con la reputazione al ${Math.round(s.rep)}%. Punteggio ${int(D.score(s))}.`
      : `Troppi edifici crollati: la giunta ha commissariato la centrale. Punteggio ${int(D.score(s))}.`;
    $("endStats").innerHTML = [
      ["Edifici salvati", s.saved], ["Crolli", s.lost],
      ["Danni evitati", eurShort(s.avoided)], ["Danni subiti", eurShort(s.damage)],
      ["Carburante", eur(s.fuelSpent)], ["Fondi finali", eur(s.budget)],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    $("end").showModal();
  }
  $("again").addEventListener("click", () => {
    $("end").close();
    newGame();
  });

  // ---------- loop: fixed logic step, rendering on rAF, paused off-screen ----------
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
    last = now;
    if (!s.over) {
      acc += dt * speed;
      for (let n = 0; acc >= D.DT && n < 300; n++) {
        D.step(s);
        acc -= D.DT;
        if (preview && ++autoTick % 30 === 0) D.auto(s);
      }
    }
    if (preview) follow(dt);
    draw(now, s.over ? 1 : Math.min(1, acc / D.DT));
    placePop();
    if (now - lastUi > 120) {
      ui();
      lastUi = now;
    }
    if (s.over && !ended) finish();
    schedule();
  }
  function schedule() {
    if (!raf && visible && !document.hidden && s) raf = requestAnimationFrame(frame);
  }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    last = 0;
    schedule();
  }).observe(root);
  document.addEventListener("visibilitychange", () => {
    last = 0;
    schedule();
  });

  // ---------- controls ----------
  for (const b of document.querySelectorAll("[data-speed]")) b.addEventListener("click", () => setSpeed(+b.dataset.speed));
  $("hire").addEventListener("click", () => D.hire(s) && ui());
  $("handle").addEventListener("click", () => {
    const open = side.classList.toggle("is-open");
    $("handle").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePop();
    if (e.target.closest("button, input, dialog") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " ") {
      e.preventDefault();
      setSpeed(speed ? 0 : 1);
    } else if (e.key === "+" || e.key === "=") zoomAt(cssW / 2, cssH / 2, 1.4);
    else if (e.key === "-") zoomAt(cssW / 2, cssH / 2, 1 / 1.4);
  });

  window.addEventListener("resize", resize);
  // the shop signs are lettered with the page's font, so wait for it (but not for long)
  const font = document.fonts ? document.fonts.load('40px "Bowlby One"') : null;
  await Promise.race([font, new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  newGame();
  resize();
})();
