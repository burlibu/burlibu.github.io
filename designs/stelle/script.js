// Stelle Erranti interface: the company is a hand of tarot cards, the moves are discs
// on an astrolabe, meetings and rewards are cards of fate. The scene behind is world.js,
// the rules are game.js. In a home tile (?preview) the interface hides and the engine's
// autopilot plays the run by itself.
import { createWorld } from "./world.js";

const G = window.Stelle;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const preview = params.has("preview");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ROMAN = ["I", "II", "III"];
const NODE = { start: "Partenza", battle: "Battaglia", elite: "Élite", boss: "Boss", chest: "Forziere", fountain: "Fontana", event: "Evento" };
const LIFT = { boss: 78, elite: 40, start: 46, fountain: 30 };
const BUSY = "Attendi…";
const narrow = matchMedia("(max-width: 859px) and (min-height: 561px), (max-width: 639px)"); // as in style.css
if (preview) document.documentElement.dataset.preview = "";

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const use = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const stars = (n) => `<span class="stars" role="img" aria-label="${n} stelle">${use("star").repeat(n)}</span>`;

// ---------- the world, or a flat chart where WebGL is missing ----------
function flatWorld() {
  document.documentElement.dataset.flat = "";
  let s, mode = "map";
  const later = (ms, fn) => setTimeout(fn, Math.min(ms, 250)), nop = () => {};
  return {
    setMap: (x) => ((s = x), (mode = "map")), travel: (id, done) => done(), stage: (k) => (mode = k), strike: (m, on, end) => (m.hits.forEach(on), later(250, end)),
    wish: (o, done) => ((mode = "wish"), done()), endWish: nop, frame: nop, resize: nop, portraits: () => ({}), after: later, status: nop, party: nop,
    clearStage: () => (mode = "map"), refresh: nop, active: nop, setNight: nop, setInset: nop, pan: nop, zoom: nop,
    where: (w) => (typeof w === "number" ? { x: (0.06 + (s.map[w].x / 1000) * 0.88) * innerWidth, y: (0.3 + (s.map[w].y / 560) * 0.36) * innerHeight } : { x: innerWidth * (w === "foe" ? 0.7 : 0.3), y: innerHeight * 0.45 }),
    get mode() { return mode; },
  };
}
let world;
try {
  world = createWorld($("world"), G, { reduced });
} catch (e) {
  console.warn("WebGL non disponibile: mappa piana.", e);
  world = flatWorld();
}
const faces = world.portraits();

// ---------- sky: night or day ----------
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $("themeIcon").setAttribute("href", t === "night" ? "#i-sun" : "#i-moon");
  $("themeTxt").textContent = t === "night" ? "Giorno" : "Notte";
  world.setNight(t === "night");
}
let saved = null;
try { saved = localStorage.getItem("stelle-theme"); } catch (e) {}
setTheme(params.get("tema") === "pergamena" || (!preview && saved === "parchment") ? "parchment" : "night");
$("theme").onclick = () => {
  const t = document.documentElement.dataset.theme === "night" ? "parchment" : "night";
  setTheme(t);
  try { localStorage.setItem("stelle-theme", t); } catch (e) {}
};

// ---------- run ----------
let s, lock = false;
function newRun() {
  s = G.create(+params.get("seed") || (Math.random() * 1e9) | 0);
  lock = false;
  if (preview) {
    // the tile opens on the dragon, with a company strong enough to go on to the gorges
    s.roster.kael = { lvl: 1, xp: 0, cons: 0, bonus: 0, hp: 1050, energy: 0, cd: 0 };
    s.party = ["kael", "brann", "lin", "aria"];
    for (const id of s.party) s.roster[id].bonus = 70;
    s.map[0].next = [s.map.length - 1];
  }
  world.setMap(s);
  render();
}
const setMode = (m) => {
  document.body.dataset.mode = m;
  $("foe").hidden = $("dial").hidden = m !== "battle";
  layout();
};
// tell the world how much of the screen the interface covers
function layout() {
  if (preview) return world.setInset(0, 0);
  const m = document.body.dataset.mode, small = narrow.matches, card = !$("fate").hidden;
  world.setInset(card && small ? $("fate").offsetHeight : m === "battle" ? (small ? 230 : 110) : small ? 190 : 40, card && !small ? $("fate").offsetWidth + 40 : 0);
}

// ---------- map ----------
let marks = [];
function renderMap() {
  const open = G.options(s), here = G.here(s), old = document.activeElement && document.activeElement.dataset.id;
  $("marks").innerHTML = s.map
    .filter((n) => n !== here && !n.done)
    .map((n) => {
      const on = open.includes(n.id);
      return on
        ? `<button class="mark open ${n.type}" data-id="${n.id}" aria-label="Vai a: ${NODE[n.type]}"><i>${use("n-" + n.type)}</i><b>${NODE[n.type]}</b></button>`
        : `<span class="mark ${n.type}" data-id="${n.id}" title="${NODE[n.type]}"><i>${use("n-" + n.type)}</i>${n.type === "boss" ? "<b>Boss</b>" : ""}</span>`;
    })
    .join("");
  marks = [...$("marks").children].map((el) => ({ el, id: +el.dataset.id, open: el.tagName === "BUTTON", lift: LIFT[s.map[+el.dataset.id].type] || 27 }));
  if (old && open.includes(+old)) $("marks").querySelector(`[data-id="${old}"]`).focus();

  $("regionName").textContent = G.REGIONS[s.region].name;
  $("regionNum").textContent = "Stelle Erranti · Regione " + ROMAN[s.region];
  // the journey: eighteen stars on the vault, a crown for each boss
  const step = s.region * 6 + here.layer;
  let svg = `<path d="M20 88Q320 -44 620 88" class="line"/>`;
  for (let i = 0; i < 18; i++) {
    const t = i / 17, x = 20 + 600 * t, y = 88 * (1 - t) ** 2 - 88 * t * (1 - t) + 88 * t * t, boss = i % 6 === 5, r = boss ? 11 : i === step ? 10 : 6;
    svg += `<svg x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" class="${i < step ? "past" : i === step ? "now" : "next"}"><use href="#${boss ? "n-boss" : "star"}"/></svg>`;
  }
  $("journey").innerHTML = svg;
  $("journey").setAttribute("aria-label", `Tappa ${step + 1} di 18`);
}
function placeMarks() {
  const show = world.mode === "map";
  $("marks").classList.toggle("on", show);
  if (!show) return;
  const top = Math.max(0, Math.min(narrow.matches ? 205 : 130, innerHeight * 0.36));
  for (const m of marks) {
    m.p = world.where(m.id, m.lift);
    // a place you can go to never leaves the screen
    if (m.open) {
      m.p.x = Math.max(58, Math.min(innerWidth - 58, m.p.x));
      m.p.y = Math.max(top, Math.min(innerHeight - 40, m.p.y));
    }
  }
  // nor does it hide behind the one below it
  const open = marks.filter((m) => m.open).sort((a, b) => b.p.y - a.p.y);
  open.forEach((m, i) => {
    const under = open[i - 1];
    if (under && Math.abs(under.p.x - m.p.x) < 95) m.p.y = Math.min(m.p.y, under.p.y - (innerHeight > 560 ? 104 : 72));
  });
  for (const { el, p } of marks) el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
}
$("marks").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) go(+b.dataset.id);
});
function go(id) {
  if (lock || !G.travel(s, id)) return;
  lock = true;
  renderMap();
  setMode("walk");
  $("wishBtn").disabled = true;
  world.travel(id, () => {
    const sc = s.screen;
    if (sc.type === "battle") {
      world.stage("battle", sc);
      setMode("battle");
      renderHand();
      renderFoe(sc);
      renderDial(sc, false);
      say(`${sc.foe.name} ti sbarra la strada.`);
      world.after(reduced ? 50 : 900, () => ((lock = false), render()));
    } else {
      world.stage("scene", sc.type === "event" ? G.EVENTS.indexOf(sc.event) : -1);
      world.after(reduced ? 50 : 650, () => ((lock = false), render()));
    }
  });
}

// ---------- the hand of cards ----------
function renderHand() {
  const b = s.screen && s.screen.type === "battle" ? s.screen : null;
  const ids = b ? s.party : [...s.party, ...Object.keys(s.roster).filter((id) => !s.party.includes(id))];
  const old = document.activeElement && document.activeElement.dataset.hero;
  $("hand").style.setProperty("--n", ids.length);
  $("hand").innerHTML = ids
    .map((id, i) => {
      const h = G.HEROES[id], r = s.roster[id], st = G.stat(s, id), hp = Math.max(0, r.hp), inP = s.party.includes(id), on = b && b.active === id;
      const re = b && !on && hp > 0 && h.el !== b.foe.el && G.reaction(b.foe.aura, h.el);
      const lit = Array.from({ length: 5 }, (_, k) => `<i class="${r.energy >= (k + 1) * 20 ? "on" : ""}"></i>`).join("");
      const what = b ? `Schiera ${h.name}` : inP ? `${h.name}, in compagnia: tocca per congedare` : `${h.name}, in riserva: tocca per chiamare`;
      return `<button class="card ${on ? "active" : ""} ${inP ? "" : "out"} ${hp <= 0 ? "ko" : ""}" data-hero="${id}" style="--el:${G.EL[h.el].color};--k:${i - (ids.length - 1) / 2}" ${b && hp <= 0 ? "disabled" : ""} aria-pressed="${b ? on : inP}" aria-label="${what}. Livello ${r.lvl}, ${num(hp)} PV su ${num(st.maxhp)}">
        ${re ? `<span class="re">${re.name}</span>` : ""}
        <span class="pic">${faces[id] ? `<img src="${faces[id]}" alt="" draggable="false">` : `<b class="initial">${h.name[0]}</b>`}</span>
        <span class="lv">${r.lvl}</span><span class="elm">${use("el-" + h.el)}</span>
        <span class="name">${h.name}${r.cons ? `<sup>${r.cons}</sup>` : ""}</span>
        <span class="hp"><i style="width:${(hp / st.maxhp) * 100}%"></i><b>${num(hp)}</b></span>
        ${b ? `<span class="pips">${lit}</span>` : ""}
      </button>`;
    })
    .join("");
  if (old) ($("hand").querySelector(`[data-hero="${old}"]:not(:disabled)`) || { focus() {} }).focus({ preventScroll: true });
}
$("hand").addEventListener("click", (e) => {
  const c = e.target.closest(".card");
  if (!c || lock || s.over) return;
  const id = c.dataset.hero, b = s.screen;
  if (b && b.type === "battle") {
    if (b.active === id) return;
    G.switchTo(s, id);
    world.active(id);
    hold(400);
    render();
  } else if (!b) {
    const n = s.party.length, was = s.party.includes(id);
    G.toggle(s, id);
    if (s.party.length === n) return say(was ? "Almeno un viandante deve restare in compagnia." : "La compagnia è al completo: congeda qualcuno prima.");
    world.refresh();
    say(`${G.HEROES[id].name} ${was ? "resta in riserva" : "si unisce alla compagnia"}.`);
    renderHand();
  }
});
const hold = (ms) => ((lock = true), world.after(ms, () => (lock = false)));
const say = (t) => ($("say").textContent = t);

// ---------- battle ----------
function renderFoe(b) {
  const f = b.foe, tags = [];
  const tag = (icon, text, el) => tags.push(`<li ${el ? `style="--c:${G.EL[el].color}"` : ""} class="${el ? "el" : ""}">${use(icon)}${text}</li>`);
  if (f.frozen) tag("el-cryo", "Congelato", "cryo");
  else if (f.intent === "charge") tags.push(`<li class="warn">${use("n-elite")}Carica un colpo potente</li>`);
  else if (f.intent === "sweep") tags.push(`<li class="warn">${use("n-boss")}Sta per colpire tutti</li>`);
  else tag("i-sword", `Colpo da ~${num(f.atk)}`);
  if (f.aura) tag("el-" + f.aura, `Aura: ${G.EL[f.aura].name}`, f.aura);
  if (f.vuln) tag("el-electro", "Difese rotte", "electro");
  if (f.burn) tag("el-pyro", "In fiamme", "pyro");
  if (b.shield) tag("el-geo", `Scudo ${num(b.shield)}`, "geo");
  $("foe").style.setProperty("--c", G.EL[f.el].color);
  if (!$("foe").firstChild) $("foe").innerHTML = `<p></p><h2></h2><div class="bar"><i></i><b></b></div><ul></ul>`;
  const [p, h, bar, ul] = $("foe").children;
  p.textContent = `${{ battle: "Battaglia", elite: "Élite", boss: "Boss" }[b.kind]} · Turno ${b.turn}`;
  h.innerHTML = use("el-" + f.el) + esc(f.name);
  bar.firstChild.style.width = (f.hp / f.maxhp) * 100 + "%";
  bar.lastChild.textContent = `${num(f.hp)} / ${num(f.maxhp)}`;
  ul.innerHTML = tags.join("");
}
function renderDial(b, live) {
  const a = b.active, h = G.HEROES[a], r = s.roster[a], old = document.activeElement && document.activeElement.dataset.act;
  const can = (x) => (b.foe.hp > 0 && r.hp > 0 ? G.preview(s, a, x) : null);
  const at = can("attack"), sk = can("skill"), bu = can("burst");
  const disc = (act, icon, label, p, none, extra = "") =>
    `<button class="disc ${act} ${p ? "ready" : ""}" data-act="${act}" ${p ? "" : "disabled"} style="${extra}"><span class="face">${use(icon)}</span><span class="lbl">${esc(label)}<small>${p ? `~${num(p.dmg)}${p.re ? " · " + p.re.name : ""}` : none}</small></span></button>`;
  $("dial").style.setProperty("--el", G.EL[h.el].color);
  $("dial").classList.toggle("wait", !live);
  $("dial").innerHTML =
    `<svg class="orbits" viewBox="0 0 420 236" aria-hidden="true"><circle cx="330" cy="114" r="92"/><circle cx="330" cy="114" r="155"/><circle cx="330" cy="114" r="280" stroke-dasharray="2 9"/></svg>` +
    disc("attack", "i-sword", "Attacco", at, BUSY) +
    disc("skill", "el-" + h.el, h.skill, sk, r.cd ? `pronta fra ${r.cd}` : BUSY) +
    disc("burst", "el-" + h.el, h.burst, bu, `energia ${r.energy}%`, `--e:${r.energy}`);
  if (old && live) ($("dial").querySelector(`[data-act="${old}"]:not(:disabled)`) || $("dial").querySelector("button:not(:disabled)") || $("hand").querySelector("button")).focus({ preventScroll: true });
}
$("dial").addEventListener("click", (e) => {
  const b = e.target.closest(".disc");
  if (b && !b.disabled) act(b.dataset.act);
});
function act(action) {
  const b = s.screen;
  if (lock || !b || b.type !== "battle" || !G.preview(s, b.active, action)) return;
  exchange(b, () => G.act(s, action));
}
// let the engine resolve a turn, then play its blows one by one
function exchange(b, fn) {
  const before = b.active;
  fn();
  lock = true;
  const move = b.move, el = G.HEROES[move.id].el, killed = b.foe.hp <= 0;
  const blow = () => {
    $("dial").classList.add("wait");
    say(b.last);
    world.strike({ actor: move.id, action: move.action, el, hits: b.fx, killed }, (x) => {
      renderFoe(b);
      world.status(b);
      if (x.to !== "foe" && s.screen === b) renderHand();
      float(x);
    }, () => {
      lock = false;
      if (s.screen === b && !s.over) world.active(b.active);
      else world.stage("scene", -1, true);
      render();
    });
  };
  if (before === move.id) return blow();
  const next = b.active;
  b.active = move.id;
  world.active(move.id);
  b.active = next;
  world.after(400, blow);
}
// numbers and the name of the reaction
function float(x) {
  const p = world.where(x.to, x.to === "foe" ? 17 : 15);
  if (!p) return;
  const el = document.createElement("span");
  el.className = x.to === "foe" ? "big" : "";
  el.textContent = x.dmg ? num(x.dmg) : x.shield ? "Parato" : "0";
  el.style.cssText = `left:${p.x + (Math.random() - 0.5) * 50}px;top:${p.y}px;--c:${x.el ? G.EL[x.el].color : "#fff6dc"}`;
  $("floats").append(el);
  setTimeout(() => el.remove(), 1300);
  if (x.re && x.re !== "Bruciatura") {
    const b = $("banner");
    b.textContent = x.re;
    b.style.setProperty("--c", G.EL[x.el].color);
    b.classList.remove("show");
    void b.offsetWidth;
    b.classList.add("show");
  }
}

// ---------- cards of fate ----------
function fate(numeral, title, body, actions, cls = "") {
  $("fate").className = cls;
  $("fate").innerHTML = `<div class="in"><p class="numeral">${numeral}</p><h2 id="fateTitle">${esc(title)}</h2>${body}<div class="acts">${actions}</div></div>`;
  $("fate").hidden = false;
  layout();
  const f = $("fate").querySelector("button:not(:disabled)");
  if (f && !preview) f.focus({ preventScroll: true });
}
const seal = (attr, label, sub = "", off = false) => `<button ${attr} ${off ? "disabled" : ""}><span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</button>`;
function renderFate() {
  const sc = s.screen;
  if (s.over) {
    const won = s.over === "vittoria", t = s.stats;
    return fate(won ? "XXI · Il Mondo" : "XIII · La Fine", won ? "La regina dell'inverno è caduta" : "La compagnia si è arresa",
      `<p>${won ? "Le tre regioni sono libere e il cielo torna a brillare. Il tuo nome entra nelle cronache dei viandanti." : `Il viaggio si ferma nei ${G.REGIONS[s.region].name}. Le stelle aspettano un altro tentativo.`}</p>
      <dl><div><dt>Battaglie vinte</dt><dd>${t.battles}</dd></div><div><dt>Reazioni</dt><dd>${t.reactions}</dd></div><div><dt>Colpo migliore</dt><dd>${num(t.best)}</dd></div><div><dt>Desideri</dt><dd>${t.wishes}</dd></div></dl>`,
      seal("data-new", "Nuovo viaggio"));
  }
  if (!sc || sc.type === "battle") return void ($("fate").hidden = true);
  if (sc.type === "event")
    return fate("X · La Ruota", sc.event.title, `<p>${esc(sc.event.text)}</p>`, sc.event.options.map((o, i) => seal(`data-choice="${i}"`, o.label, o.sub, o.ok && !o.ok(s))).join(""));
  if (sc.type === "result")
    return fate(sc.boss ? "XIX · Il Sole" : "XVII · Le Stelle", sc.title, `<p>${esc(sc.text)}</p>${sc.gems ? `<p class="gems">${use("star")}+${sc.gems}</p>` : ""}`,
      seal("data-go", sc.boss ? (s.region === 2 ? "Verso le stelle" : "Prossima regione") : "Continua"));
  const o = sc.out, h = o.id && G.HEROES[o.id];
  const text = h
    ? o.fresh ? `${h.name} si unisce ai tuoi viandanti!` : o.dupe ? `${h.name} risveglia una costellazione: +10% di attacco.` : `${h.name} è già al massimo: ricevi 40 gemme.`
    : `+6 di attacco per ${G.HEROES[o.to].name}.`;
  fate(o.stars === 5 ? "Leggendario" : o.stars === 4 ? "Epico" : "Arma", h ? h.name : o.item,
    `${stars(o.stars)}${h ? `<p class="who">${use("el-" + h.el)}${h.title}</p>` : ""}<p>${esc(text)}</p><p class="fine">5★ garantito entro ${G.PITY - s.pity} desideri</p>`,
    seal("data-wish", "Ancora", `${G.WISH} gemme`, s.gems < G.WISH) + seal("data-go", "Torna in viaggio"), "r" + o.stars);
}
$("fate").addEventListener("click", (e) => {
  const t = e.target.closest("button");
  if (!t || t.disabled || lock) return;
  const d = t.dataset;
  if (d.choice) (G.choose(s, +d.choice), render());
  else if ("go" in d) proceed();
  else if ("wish" in d) makeWish();
  else if ("new" in d) newRun();
});
function proceed() {
  const r = s.region, wished = s.screen && s.screen.type === "wish";
  G.proceed(s);
  if (wished) world.endWish();
  if (s.region !== r) world.setMap(s);
  else if (!s.over) (world.party(), world.clearStage());
  render();
  const f = $("marks").querySelector("button");
  if (f && !preview && !s.over) f.focus({ preventScroll: true });
}
function makeWish() {
  if (lock || !G.wish(s)) return;
  lock = true;
  $("fate").hidden = true;
  setMode("wish");
  renderTop();
  say("");
  world.wish(s.screen.out, () => ((lock = false), render()));
}
$("wishBtn").onclick = makeWish;

// ---------- everything ----------
function renderTop() {
  $("gems").textContent = num(s.gems);
  $("wishBtn").disabled = s.gems < G.WISH || !!s.screen || !!s.over;
  $("log").innerHTML = s.log.map((l) => `<li class="${l.tone || ""}">${esc(l.text)}</li>`).join("");
}
$("logBtn").onclick = () => {
  const d = $("diary");
  d.hidden = !d.hidden;
  $("logBtn").setAttribute("aria-expanded", String(!d.hidden));
};
function render() {
  const sc = s.screen;
  renderMap();
  renderTop();
  renderHand();
  renderFate();
  setMode(s.over ? "scene" : !sc ? "map" : sc.type === "battle" ? "battle" : sc.type === "wish" ? "wish" : "scene");
  if (sc && sc.type === "battle") {
    renderFoe(sc);
    renderDial(sc, true);
    say(sc.last || "Applica un elemento, poi cambia carta per scatenare una reazione.");
  } else say(sc || s.over ? "" : s.log[0] ? s.log[0].text : "");
}

addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const a = { 1: "attack", 2: "skill", 3: "burst" }[e.key];
  if (a) act(a);
  if (e.key === "Escape" && !$("diary").hidden) $("logBtn").click();
});

// look around the map: drag and wheel
let drag = null;
$("world").addEventListener("pointerdown", (e) => {
  if (world.mode !== "map") return;
  drag = [e.clientX, e.clientY];
  $("world").setPointerCapture(e.pointerId);
});
$("world").addEventListener("pointermove", (e) => {
  if (!drag) return;
  world.pan(e.clientX - drag[0], e.clientY - drag[1]);
  drag = [e.clientX, e.clientY];
});
for (const t of ["pointerup", "pointercancel"]) $("world").addEventListener(t, () => (drag = null));
$("world").addEventListener("wheel", (e) => {
  if (world.mode !== "map") return;
  e.preventDefault();
  world.zoom(Math.exp(clampStep(e.deltaY) * 0.0012));
}, { passive: false });
const clampStep = (d) => Math.max(-120, Math.min(120, d));

// one loop; when frames stay slow the picture loses resolution, not speed
let quality = 1, slow = 0, last = 0, turn = 0;
const size = () => world.resize(Math.min(1.75, window.devicePixelRatio || 1) * quality);
window.addEventListener("resize", () => (size(), layout()));
function loop(t) {
  const dt = last ? (t - last) / 1000 : 0.016;
  last = t;
  slow = dt > 0.034 && dt < 0.5 ? slow + dt : Math.max(0, slow - dt * 2);
  if (slow > 1.5 && quality > 0.5) ((quality *= 0.75), (slow = 0), size());
  world.frame(dt);
  placeMarks();
  if (preview && !lock && t - turn > 700) {
    turn = t;
    autoplay();
  }
  requestAnimationFrame(loop);
}
function autoplay() {
  if (s.over) return newRun();
  const sc = s.screen;
  if (sc && sc.type === "battle") return exchange(sc, () => G.auto(s));
  if (!sc) return go(G.options(s)[0]);
  if (sc.type === "event") return (G.auto(s), render());
  proceed();
}

size();
if (preview) world.zoom(0.62);
newRun();
requestAnimationFrame(loop);
// for screenshots and checks
window.stelle = { get s() { return s; }, get lock() { return lock; }, go, act, render, world, makeWish, proceed };
