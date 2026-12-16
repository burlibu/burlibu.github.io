// The two workshops: the automaton editor (Officina) and the Turing machine yard (Deposito).
(() => {
  "use strict";
  const { $, T, sub, make, view, runner, canvas, slider, segment, graph, player, clamp } = window.Cap;
  if (window.Cap.preview) return;
  const quote = (w) => (w ? `«${w}»` : "la parola vuota");
  const EPS = T.EPS;

  // ======================== Officina ========================
  {
    let aut, pos, sel = null, linking = false, past = [], hold = false;
    const textEl = $("offText"), say = (t, bad) => { $("offSay").textContent = t; $("offSay").classList.toggle("is-bad", !!bad); };

    const toText = (m) => {
      const name = (q) => q + (m.finals.includes(q) ? "*" : ""), es = T.edges(m);
      const rows = [...es.filter((e) => e[0] === m.start), ...es.filter((e) => e[0] !== m.start)].map(([p, s, q]) => `${name(p)} ${s.map((x) => (x === EPS ? "eps" : x)).join(",")} ${name(q)}`);
      if (!rows.length || !es.some((e) => e[0] === m.start)) rows.unshift(name(m.start));
      for (const q of m.states) if (q !== m.start && !es.some((e) => e[0] === q || e[2] === q)) rows.push(name(q));
      return rows.join("\n");
    };
    const symbols = (t) => [...new Set(t.split(",").flatMap((s) => (s === "eps" || s === EPS ? [EPS] : [...s])))];
    function fromText(text) {
      const list = [], finals = new Set(), extra = [];
      let start = null;
      const state = (t) => { const q = t.replace(/\*$/, ""); if (!/^[\w{},[\]∅]+$/.test(q)) throw new Error(`«${t}» non è un nome di stato valido.`); if (t.endsWith("*")) finals.add(q); start ??= q; extra.push(q); return q; };
      text.split("\n").forEach((line, n) => {
        const t = line.trim().split(/\s+/).filter(Boolean);
        if (!t.length) return;
        if (t.length === 1) return void state(t[0]);
        if (t.length !== 3) throw new Error(`Riga ${n + 1}: scrivi stato, simboli, stato.`);
        const s = symbols(t[1]);
        if (!s.length || s.some((x) => x !== EPS && !/[a-z0-9]/.test(x))) throw new Error(`Riga ${n + 1}: i simboli sono lettere minuscole o cifre.`);
        list.push([state(t[0]), s, state(t[2])]);
      });
      if (!start) throw new Error("Scrivi almeno uno stato.");
      const m = T.automaton(start, [...finals], list, extra);
      if (m.states.length > 40) throw new Error("Massimo 40 stati.");
      return m;
    }

    const g = graph($("offSvg"), {
      onNode(q) {
        if (linking && sel) {
          const s = symbols($("offSym").value.trim() || "a");
          linking = false;
          return put(T.automaton(aut.start, aut.finals, [...T.edges(aut), [sel, s, q]], aut.states), { keep: true, note: `${sub(sel)} e ${sub(q)} collegati con ${s.join(", ")}.` });
        }
        sel = sel === q ? null : q; buttons();
      },
      onEmpty: (p) => addState(p),
      onDrag(q, p) { if (!p) return remember(); pos[q] = p; g.light(sel ? [sel] : [], "is-sel"); },
    });
    const play = player({
      el: document.querySelector(".cap-bench-main"), graphs: [g], tapeEl: $("offTape"), say: $("offRunSay"), play: $("offPlay"), step: $("offStep"), input: $("offWord"),
      text: (w, i, [set]) => (set.length ? `${set.length > 1 ? "Stati attivi" : "Stato attivo"}: ${set.map(sub).join(", ")}.` : "Nessuno stato attivo: la corsa si è interrotta."),
      end: (w, [set]) => `${w ? `«${w}»` : "Parola vuota"} ${set.some((q) => aut.finals.includes(q)) ? "accettata" : "rifiutata"}.`,
    });
    const remember = () => { past.push([aut, { ...pos }]); if (past.length > 40) past.shift(); $("offUndo").disabled = false; };
    function buttons() {
      g.light(sel ? [sel] : [], "is-sel");
      $("offFinal").disabled = $("offLink").disabled = !sel;
      $("offDel").disabled = !sel || sel === aut.start;
      $("offLink").setAttribute("aria-pressed", String(linking));
      $("offCap").textContent = linking ? `Scegli lo stato di arrivo da ${sub(sel)}` : sel ? `Selezionato ${sub(sel)}` : `${aut.states.length} ${aut.states.length === 1 ? "stato" : "stati"}, ${T.isTotal(aut) ? "deterministico" : T.isDet(aut) ? "deterministico, ma δ non è totale" : T.hasEps(aut) ? "non deterministico con mosse ε" : "non deterministico"}`;
      $("offEps").disabled = !T.hasEps(aut);
      $("offDet").disabled = T.isTotal(aut);
    }
    // Everything that changes the automaton comes through here.
    function put(next, { keep = false, note = "", word, quiet = false, at } = {}) {
      if (aut && !hold) remember();
      aut = next;
      if (!aut.states.includes(sel)) sel = null;
      pos = g.set(aut, at || (keep ? pos : null));
      if (!quiet) textEl.value = toText(aut);
      play.load([g], word ?? $("offWord").value);
      const w = T.words(aut, 14, 8);
      $("offWords").replaceChildren(...(w.length ? w.map((x) => make("span", {}, x || "ε")) : ["Nessuna parola fino a 8 simboli."]));
      buttons();
      if (note) say(note);
    }
    function change(next, what) {
      const was = aut, d = T.differ(was, next);
      sel = null; linking = false;
      put(next, { note: `${what} ${d === null ? "Il linguaggio è lo stesso: verificato confrontando i due automi stato per stato." : `Attenzione: i due automi differiscono su ${quote(d)}.`}` });
    }
    function addState(p) {
      let n = 0;
      while (aut.states.includes("q" + n)) n++;
      const q = "q" + n, b = g.box;
      sel = q;
      const where = p || [b[0] + b[2] + 40, b[1] + b[3] / 2];
      put(T.automaton(aut.start, aut.finals, T.edges(aut), [...aut.states, q]), { at: { ...pos, [q]: where }, note: `Aggiunto ${sub(q)}. Usa «Collega a…» per le transizioni.` });
    }
    const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    $("offEps").addEventListener("click", () => { const m = T.removeEps(aut); change(m, `Mosse silenti eliminate: ${n(m.states.length, "stato raggiungibile", "stati raggiungibili")}.`); });
    $("offDet").addEventListener("click", () => {
      const { aut: m } = T.determinize(aut), many = m.states.length;
      change(many > 8 ? T.tidy(m) : m, `Da ${n(aut.states.length, "stato", "stati")} a ${n(many, "insieme raggiungibile", "insiemi raggiungibili")}, su ${2 ** aut.states.length} possibili.`);
    });
    $("offMin").addEventListener("click", () => {
      const first = !T.isTotal(aut), r = T.minimize(aut), m = r.aut.states.some((q) => q.length > 8) ? T.tidy(r.aut) : r.aut;
      change(m, `${first ? "Prima reso deterministico, poi minimizzato" : "Minimizzato"}: ${n(m.states.length, "stato", "stati")} dopo ${n(r.rounds.length - 1, "giro", "giri")}. Con meno non si può.`);
    });
    $("offUndo").addEventListener("click", () => {
      const last = past.pop();
      if (!last) return;
      hold = true; put(last[0], { at: last[1], note: "Annullato." }); hold = false;
      $("offUndo").disabled = !past.length;
    });
    $("offAdd").addEventListener("click", () => addState());
    $("offFinal").addEventListener("click", () => { const f = aut.finals.includes(sel) ? aut.finals.filter((q) => q !== sel) : [...aut.finals, sel]; put(T.automaton(aut.start, f, T.edges(aut), aut.states), { keep: true, note: `${sub(sel)} ${f.includes(sel) ? "ora è" : "non è più"} finale.` }); });
    $("offLink").addEventListener("click", () => { linking = !linking; buttons(); });
    $("offDel").addEventListener("click", () => { const q = sel; put(T.automaton(aut.start, aut.finals.filter((x) => x !== q), T.edges(aut).filter((e) => e[0] !== q && e[2] !== q), aut.states.filter((x) => x !== q)), { keep: true, note: `${sub(q)} eliminato.` }); });
    textEl.addEventListener("input", () => {
      try { put(fromText(textEl.value), { quiet: true, note: "Rete aggiornata dalle regole." }); } catch (e) { say(e.message, true); }
    });
    $("offRegex").addEventListener("submit", (e) => {
      e.preventDefault();
      try { const m = T.regex($("offRe").value); if (m.states.length > 60) throw new Error("Espressione troppo lunga per disegnarla."); put(m, { word: T.words(m, 6, 8).pop() || "", note: `Costruito per induzione sull'espressione: ${n(m.states.length, "stato", "stati")}, con mosse ε tra un pezzo e l'altro.` }); } catch (err) { say(err.message, true); }
    });
    for (const [k, ex] of Object.entries(T.FA)) $("offPick").append(make("option", { value: k }, ex.name));
    const pick = (k) => { const ex = T.FA[k]; put(ex.aut, { word: ex.word, note: "Tocca uno stato per selezionarlo, trascinalo per spostarlo. Doppio clic sul fondo per aggiungerne uno." }); };
    $("offPick").addEventListener("change", (e) => pick(e.target.value));
    $("offPick").value = "bc";
    pick("bc");
  }

  // ======================== Deposito ========================
  segment("depTab", (v) => { $("depUna").hidden = v !== "una"; $("depTutte").hidden = v === "una"; if (window.ScrollTrigger) ScrollTrigger.refresh(); });

  // One machine: every row of the picture is the tape at one instant
  {
    const INK = { B: "#26286f", 0: "#6f78d8", 1: "#ffbe2e", X: "#f2503b", Y: "#2fc99b", "(": "#ffbe2e", ")": "#2fc99b", a: "#ffbe2e", b: "#2fc99b" };
    const LIMIT = 20000, KEEP = 6000;
    let ex, tm, t, hist = [], bad = false;
    const snap = () => {
      let row = "";
      for (let i = t.lo; i <= t.hi; i++) row += T.read(tm, t, i);
      hist.push([t.lo, row, t.pos]);
      if (hist.length > KEEP) hist.shift();
    };
    const s = canvas($("depCanvas"), () => v && v.mark());
    const v = view($("depCanvas"), draw);
    function draw() {
      const c = s.start();
      if (!hist.length) return;
      const span = t.hi - t.lo + 5, cw = clamp(s.w / span, 1.5, 22), ch = clamp(s.h / hist.length, 2.4, 22);
      const fit = Math.max(1, Math.floor(s.h / ch)), from = Math.max(0, hist.length - fit), x0 = (s.w - cw * (t.hi - t.lo + 1)) / 2;
      const gap = Math.min(cw, ch) > 7 ? 1.5 : 0;
      for (let r = from; r < hist.length; r++) {
        const [lo, row, at] = hist[r], y = (r - from) * ch;
        for (let k = 0; k < row.length; k++) {
          const x = x0 + (lo + k - t.lo) * cw;
          if (row[k] !== tm.blank) { c.fillStyle = INK[row[k]] || "#a995ff"; c.fillRect(x, y, cw - gap, ch - gap); }
          else if (gap) { c.fillStyle = INK.B; c.fillRect(x, y, cw - gap, ch - gap); }
        }
        const hx = x0 + (at - t.lo) * cw, m = Math.min(cw, ch);
        c.fillStyle = "#fbfcff";
        gap ? (c.beginPath(), c.arc(hx + (cw - gap) / 2, y + (ch - gap) / 2, m * 0.24, 0, 7), c.fill()) : c.fillRect(hx, y, Math.max(2, cw), Math.max(1.4, ch));
      }
    }
    const nice = (q) => sub(q).replace(/_/g, " ");
    function status() {
      const [a, q, b] = T.config(tm, t), cut = (x, end) => (x.length > 26 ? (end ? "…" + x.slice(-26) : x.slice(0, 26) + "…") : x || "ε");
      $("depConfig").textContent = `⟨${cut(a, true)}, ${nice(q)}, ${cut(b)}⟩`;
      const halted = !tm.rules[t.q + " " + T.read(tm, t)], left = t.cells.size;
      $("depSay").textContent = halted ? `Ferma dopo ${t.n.toLocaleString("it-IT")} passi${ex && ex.accept ? `: parola ${t.q === ex.accept ? "accettata" : "rifiutata"}.` : `. Sul nastro ${left === 1 ? "resta 1 simbolo" : `restano ${left} simboli`}.`}`
        : t.n >= LIMIT ? `Ancora in corsa dopo ${t.n.toLocaleString("it-IT")} passi. Da qui non si può sapere se si fermerà.`
        : `Passo ${t.n.toLocaleString("it-IT")}, stato ${nice(t.q)}.`;
      v.mark();
      return !halted && t.n < LIMIT;
    }
    const step = () => { if (!T.step(tm, t)) return false; snap(); return true; };
    const RATE = [2, 6, 20, 80, 400, 2000];
    const speed = slider("depSpeed", (x) => `${RATE[x].toLocaleString("it-IT")} passi al secondo`, () => {});
    const run = runner({ el: document.querySelector("#depUna .cap-bench-main"), ms: () => 1000 / RATE[speed.v], btn: $("depPlay"), again: reset, tick: () => { if (t.n < LIMIT) step(); return status(); } });
    function reset() {
      run.fresh();
      if (bad) return;
      t = T.tape(tm, $("depWord").value.replace(/\s/g, "")); hist = []; snap(); status();
    }
    function key() {
      const syms = [...new Set([...Object.keys(tm.rules).map((k) => k.split(" ")[1]), ...Object.values(tm.rules).map((r) => r.w)])].filter((x) => x !== tm.blank);
      $("depKey").replaceChildren(...syms.map((x) => { const i = make("i"); i.style.background = INK[x] || "#a995ff"; return make("span", {}, i, x); }), make("span", {}, make("i", { class: "is-head" }), "testina"));
    }
    function tests() {
      const list = ex && !bad ? ex.tests : [];
      $("depTests").replaceChildren(...(list.length ? [make("span", {}, "Prove"), ...list.map((w) => {
        const r = T.run(tm, w, LIMIT), ok = ex.accept ? r.q === ex.accept && r.halted : null;
        const b = make("button", { type: "button", class: ok === null ? "" : ok ? "is-ok" : "is-no" }, `${w || "ε"}: ${!r.halted ? "non si ferma" : ok === null ? T.content(tm, r) || "vuoto" : ok ? "sì" : "no"}`);
        b.addEventListener("click", () => { $("depWord").value = w; reset(); run.start(); });
        return b;
      })] : []));
    }
    function parse() {
      try { tm = T.parseTM($("depText").value); bad = false; $("depErr").textContent = ""; } catch (e) { bad = true; $("depErr").textContent = e.message; }
      for (const id of ["depPlay", "depStep", "depEnd"]) $(id).disabled = bad;
      if (!bad) { reset(); key(); tests(); } else run.fresh();
    }
    function load(k) { ex = T.TM[k]; $("depPick").value = k; $("depText").value = ex.text; $("depWord").value = ex.word; parse(); }
    $("depText").addEventListener("input", parse);
    $("depWord").addEventListener("input", () => !bad && reset());
    $("depStep").addEventListener("click", () => { run.stop(); if (!step()) reset(); else status(); });
    $("depEnd").addEventListener("click", () => { run.stop(); if (!tm.rules[t.q + " " + T.read(tm, t)]) reset(); while (t.n < LIMIT && step()); status(); run.end(); });
    for (const [k, m] of Object.entries(T.TM)) $("depPick").append(make("option", { value: k }, m.extra ? m.name + " (oltre le slide)" : m.name));
    $("depPick").addEventListener("change", (e) => load(e.target.value));
    load("parentesi");
    speed.set(2, true);
    $("depEnd").click();
  }

  // Thousands of machines started together on an empty tape
  {
    const S = 81, K = 110, LAST = { 2: 5, 3: 20, 4: 106 };
    const NOTE = {
      2: "Sono tutte. Nessuna si ferma dopo il quinto passo: chi è ancora in corsa al sesto non si fermerà mai.",
      3: "Un campione casuale di 6561 macchine su 4 826 809. Con tre stati il ritardo massimo è 20 passi.",
      4: "Un campione casuale di 6561 macchine su quasi 7 miliardi. Con quattro stati il ritardo massimo è 106 passi, e una macchina così lenta nel campione quasi certamente non c'è.",
    };
    const st = new Int16Array(S * S), ids = new Float64Array(S * S), buf = new Uint8Array(512);
    let n = 2, pick = -1;
    const s = canvas($("cenCanvas"), () => v && v.mark()), v = view($("cenCanvas"), draw);
    const k = slider("cenK", String, () => { tell(); v.mark(); });
    function build() {
      let r = 20261216;
      const rnd = () => { r = (r + 0x6d2b79f5) | 0; let x = Math.imul(r ^ (r >>> 15), 1 | r); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
      const size = T.censusSize(n);
      for (let i = 0; i < S * S; i++) { ids[i] = n === 2 ? i : Math.floor(rnd() * size); st[i] = T.censusRun(n, T.censusMachine(n, ids[i]), K, buf); }
      pick = -1; $("cenNote").textContent = NOTE[n]; one(); tell(); v.mark();
    }
    function tell() {
      let done = 0;
      for (const x of st) if (x >= 0 && x <= k.v) done++;
      const left = S * S - done;
      $("cenSay").textContent = `Dopo ${k.v} ${k.v === 1 ? "passo" : "passi"}: ${done.toLocaleString("it-IT")} ferme, ${left.toLocaleString("it-IT")} ancora in corsa. ${k.v < LAST[n] ? "Quante di loro si fermeranno? Da qui non si vede." : `E queste non si fermeranno mai. Non lo sappiamo perché abbiamo aspettato: qualcuno ha dimostrato che con ${n} stati il limite è ${LAST[n]} passi. Con cinque stati il limite è 47 milioni di passi e la prova è del 2024; con sei nessuno lo conosce. Nessun programma può calcolarlo per ogni numero di stati.`}`;
    }
    const cell = () => Math.min(s.w, s.h) / S;
    function draw() {
      const c = s.start(), u = cell();
      for (let i = 0; i < S * S; i++) {
        const on = st[i] >= 0 && st[i] <= k.v, x = (i % S) * u, y = Math.floor(i / S) * u, fresh = on && k.v - st[i] < 1 && k.v > 0;
        c.fillStyle = fresh ? "#fbfcff" : on ? "#ffbe2e" : "#34378c";
        c.fillRect(x + u * 0.1, y + u * 0.1, u * 0.8, u * 0.8);
      }
      if (pick >= 0) { c.strokeStyle = "#f2503b"; c.lineWidth = 2.5; c.strokeRect((pick % S) * u - 2, Math.floor(pick / S) * u - 2, u + 4, u + 4); }
    }
    function one() {
      if (pick < 0) { $("cenOne").textContent = "Tocca un quadratino, o usa le frecce, per leggere le regole di quella macchina."; return; }
      const d = T.censusMachine(n, ids[pick]), r = st[pick];
      $("cenOne").textContent = `Macchina ${ids[pick].toLocaleString("it-IT")}\n${sub(T.censusText(d)) || "Nessuna regola: è ferma già in partenza."}\n${r < 0 ? "Non si ferma." : `Si ferma dopo ${r} ${r === 1 ? "passo" : "passi"}.`}`;
    }
    const choose = (i) => { pick = i; one(); v.mark(); };
    s.el.tabIndex = 0;
    s.el.addEventListener("pointerdown", (e) => { const b = s.el.getBoundingClientRect(), u = cell(), x = Math.floor((e.clientX - b.left) / u), y = Math.floor((e.clientY - b.top) / u); if (x < S && y < S) choose(y * S + x); });
    s.el.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -S, ArrowDown: S }[e.key]; if (!d) return; e.preventDefault(); choose(clamp(Math.max(0, pick) + (pick < 0 ? 0 : d), 0, S * S - 1)); });
    const wait = runner({ el: s.el, ms: () => (k.v < 12 ? 420 : 60), btn: $("cenPlay"), again: () => k.set(0), tick: () => { k.set(k.v + 1); return k.v < K; } });
    k.el.addEventListener("input", () => wait.fresh());
    segment("cenN", (x) => { n = +x; wait.fresh(); k.set(0, true); build(); });
    build();
  }
})();
