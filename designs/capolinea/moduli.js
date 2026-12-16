// The four lesson lines: finite automata, pushdown automata, Turing machines, computability.
(() => {
  "use strict";
  const { $, T, still, sub, make, svg, tex, view, runner, slider, segment, tape, wordField, panels, steps, graph, player } = window.Cap;
  if (window.Cap.preview) return;
  const list = (a) => a.map(sub).join(", ");
  const quote = (w) => (w ? `«${w}»` : "parola vuota");

  // ======================== A. Stati finiti ========================
  {
    const section = $("finiti"), show = panels(section);
    const top = graph(document.querySelector("#faTop svg")), low = graph(document.querySelector("#faLow svg"));
    const cap = (id, t) => (document.querySelector(`#${id} figcaption`).textContent = t);
    const POS = {
      zero: { q0: [0, 0], q1: [330, 0], q2: [150, 150] },
      penultimo: { q0: [0, 0], q1: [190, 0], q2: [380, 0] },
      rabin: { "{q0}": [0, 0], "{q0,q1}": [190, 0], "{q0,q1,q2}": [420, 0], "{q0,q2}": [300, 105] },
    };
    const play = player({
      el: $("faPanel"), graphs: [top], tapeEl: $("faTape"), say: $("faSay"), play: $("faPlay"), step: $("faStep"), input: $("faWord"),
      text: (w, i, sets) => (T.isDet(sets.length > 1 ? low.aut : top.aut) && sets.length === 1
        ? `⟨${sub(sets[0][0])}, ${w.slice(i)}⟩`
        : sets[0].length ? `Treni in ${list(sets[0])}. Da leggere: ${w.slice(i)}` : "Nessun treno è rimasto in corsa."),
      end: (w, sets) => {
        const on = sets[0].filter((q) => top.aut.finals.includes(q));
        if (on.length) return `${quote(w)} accettata: ${T.isDet(top.aut) ? "la corsa finisce" : "almeno un treno è"} in ${list(on)}, che è finale.`;
        return `${quote(w)} rifiutata: ${sets[0].length ? `alla fine ${sets[0].length > 1 ? "i treni sono" : "il treno è"} in ${list(sets[0])}, e nessuno stato finale è raggiunto.` : "ogni corsa si è interrotta."}`;
      },
    });

    // Minimisation, one round of the partition at a time
    const mSvg = graph($("minSvg")), mini = T.minimize(T.FA.esame.aut), R = mini.rounds;
    const MPOS = { q0: [0, 0], q1: [0, 250], q2: [190, 0], q3: [190, 250], q4: [400, 0], q6: [400, 250], q5: [610, 250], q7: [610, 0] };
    const set = (c) => `{${list(c)}}`;
    const index = (round) => { const of = {}; round.forEach((c, i) => c.forEach((q) => (of[q] = i))); return of; };
    // Colours stay with the first state of each class, so splitting keeps one colour.
    const colour = R.map(() => ({}));
    let free = 0;
    R.forEach((round, r) => {
      const used = new Set();
      for (const c of round) {
        const old = r ? colour[r - 1][c[0]] : undefined;
        const k = old !== undefined && !used.has(old) ? old : free++;
        used.add(k);
        c.forEach((q) => (colour[r][q] = k));
      }
    });
    const why = (r) => {
      const was = index(R[r - 1]), out = [];
      for (const c of R[r - 1]) {
        const parts = R[r].filter((p) => c.includes(p[0]));
        if (parts.length < 2) continue;
        const s = mini.from.sigma.find((x) => new Set(c.map((q) => was[mini.from.delta[q][x][0]])).size > 1);
        out.push(`leggendo ${s}, ${parts.map((p) => `${list(p)} ${p.length > 1 ? "vanno" : "va"} in ${set(R[r - 1][was[mini.from.delta[p[0]][s][0]]])}`).join(" e ")}`);
      }
      return out.join("; ");
    };
    const round = slider("minRound", (v) => (v === R.length ? "minimo" : v), drawMin);
    let shown = null;
    function drawMin(v) {
      const last = v === R.length, r = Math.min(v, R.length - 1);
      if (shown !== last) { shown = last; mSvg.set(last ? mini.aut : mini.from, last ? { q01: [0, 130], q2: [190, 0], q3: [190, 260], q45: [420, 0], q67: [420, 260] } : MPOS); }
      mSvg.paint(last ? Object.fromEntries(R[r].map((c) => [mini.of[c[0]], colour[r][c[0]]])) : colour[r]);
      $("minCap").textContent = last ? "Automa minimo: uno stato per classe" : "Automa di partenza, otto stati";
      $("minClasses").replaceChildren(...R[r].map((c) => make("span", { "data-c": colour[r][c[0]] }, set(c))));
      $("minSay").textContent = last ? "Otto stati sono diventati cinque. Nessun automa deterministico con meno stati riconosce questo linguaggio."
        : v === 0 ? "Partenza: da una parte gli stati non finali, dall'altra i finali."
        : `Giro ${v}: ${why(v)}.${v === R.length - 1 ? " Un altro giro non divide più niente: ci si ferma." : ""}`;
    }
    drawMin(0);

    // The pumping lemma on 0⁵1⁵
    const N = 5, pump = $("pumpSvg");
    const pu = slider("pumpU", String, (v) => { if (v + pv.v > N) pv.set(N - v, true); drawPump(); });
    const pv = slider("pumpV", String, (v) => { if (v + pu.v > N) pu.set(N - v, true); drawPump(); });
    const pi = slider("pumpI", String, () => drawPump());
    pump.setAttribute("viewBox", "0 0 640 300");
    let ride = null;
    const car = svg("g", { class: "g-trains" }, svg("rect", { x: -19, y: -11, width: 38, height: 22, rx: 9 }), svg("path", { d: "M-10 -3H-4M3 -3H9" }));
    const pview = view(pump, (now, dt) => {
      if (!ride) return;
      ride.t = Math.min(1, ride.t + dt / ride.s);
      const l = ride.path.getTotalLength(), k = ride.t * l, p = ride.path.getPointAtLength(k), a = ride.path.getPointAtLength(Math.max(0, k - 2)), b = ride.path.getPointAtLength(Math.min(l, k + 2));
      car.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`);
      if (ride.t >= 1) ride = null;
    }, () => !!ride);
    function drawPump() {
      const u = pu.v, v = pv.v, i = pi.v, w = 2 * N - u - v, Y = 224, x0 = 34, x1 = 606, r = 34 + v * 11;
      const xv = x0 + ((u + 0.6) / (2 * N - v + 1.2)) * (x1 - x0);
      const along = (a, b, n) => Array.from({ length: n }, (_, k) => a + ((k + 1) * (b - a)) / (n + 1));
      const ring = `A${r} ${r} 0 1 0 ${xv} ${Y - 2 * r}A${r} ${r} 0 1 0 ${xv} ${Y}`;
      const stop = (x, y, s, c) => svg("g", { class: "p-stop " + c, transform: `translate(${x} ${y})` }, svg("circle", { r: 13 }), svg("text", { y: 5 }, s));
      const kids = [svg("path", { class: "p-line", d: `M${x0} ${Y}H${x1}` }), svg("path", { class: "p-loop" + (i ? "" : " is-off"), d: `M${xv} ${Y}${ring}` })];
      along(x0, xv, u).forEach((x) => kids.push(stop(x, Y, "0", "is-u")));
      for (let k = 0; k < v; k++) { const a = Math.PI / 2 - ((k + 0.5) / v) * 2 * Math.PI; kids.push(stop(xv + Math.cos(a) * r, Y - r + Math.sin(a) * r, "0", "is-v")); }
      along(xv, x1, w).forEach((x, k) => kids.push(stop(x, Y, k < N - u - v ? "0" : "1", "is-w")));
      kids.push(svg("circle", { class: "p-node", cx: xv, cy: Y, r: 10 }));
      for (const [t, x, y, c] of [["u", (x0 + xv) / 2, Y + 46, "is-u"], ["v", xv, Y - r + 7, "is-v"], ["w", (xv + x1) / 2, Y + 46, "is-w"]]) if (t !== "u" || u) kids.push(svg("text", { class: "p-name " + c, x, y }, t));
      const path = svg("path", { d: `M${x0} ${Y}H${xv}${ring.repeat(i)}H${x1}`, fill: "none" });
      pump.replaceChildren(...kids, path, car);
      if (still) car.setAttribute("transform", `translate(${x1} ${Y})`);
      else { ride = { path, t: 0, s: 1.6 + i * 0.5 }; pview.mark(); }
      const zeros = N + (i - 1) * v;
      $("pumpWord").replaceChildren(...[["is-u", "0".repeat(u)], ["is-v", "0".repeat(v * i)], ["is-w", "0".repeat(N - u - v) + "1".repeat(N)]].map(([c, t]) => make("span", { class: c }, t)));
      $("pumpSay").textContent = `uv${"⁰¹²³⁴"[i]}w ha ${zeros} zeri e ${N} uni: ${zeros === N ? "sta nel linguaggio, com'è giusto, perché è la parola di partenza." : "è fuori dal linguaggio. Un automa di cinque stati, con l'anello in quel punto, accetterebbe anche questa."}`;
    }
    drawPump();

    const load = (k) => {
      const nfa = T.FA.penultimo, two = k === "rabin", ex = two ? nfa : T.FA[k];
      $("faLow").hidden = !two;
      $("faTop").classList.toggle("is-half", two);
      top.set(ex.aut, two ? POS.penultimo : POS[k]);
      if (two) low.set(T.determinize(nfa.aut).aut, POS.rabin);
      cap("faTop", { zero: "Accetta le parole con almeno uno 0", penultimo: "Accetta se il penultimo simbolo è 0", rabin: "NFA: gli stati accesi sono le corse possibili" }[k]);
      cap("faLow", "DFA: un solo stato acceso, che è quell'insieme");
      play.load(two ? [top, low] : [top], ex.word);
    };
    load("zero");
    steps(section, (o) => {
      show(o.panel);
      if (o.panel === "corsa") { load(o.fa); play.start(); }
      if (o.panel === "min") { round.set(0); round.to(+o.giro, 3.6, "none"); }
      if (o.panel === "pump") { pu.set(1, true); pv.set(2, true); pi.set(+o.i); }
    });
  }

  // ======================== B. Pila ========================
  {
    const section = $("pila"), show = panels(section), strip = tape($("pdaTape"));
    for (const [k, p] of Object.entries(T.PDA)) $("pdaPick").append(make("option", { value: k }, p.name));
    let p = T.PDA.centro, word = p.word, res = null, i = 0;
    const wagons = $("pdaStack");
    function paint() {
      const c = res.path[i], end = i === res.path.length - 1;
      strip.mark(c.i);
      $("pdaState").replaceChildren(c.q[0], make("sub", {}, c.q.slice(1)));
      // only the top of the stack changes: wagons below keep their element
      const want = [...c.stack].reverse(), have = [...wagons.children];
      let k = 0;
      while (k < want.length && k < have.length && have[k].textContent === want[k]) k++;
      have.slice(k).forEach((w) => w.remove());
      want.slice(k).forEach((s) => wagons.append(make("span", { "data-s": s }, s)));
      wagons.classList.toggle("is-empty", !want.length);
      const r = c.rule;
      $("pdaRule").textContent = r ? `⟨${sub(r[3])}, ${r[4] || "ε"}⟩ ∈ δ(${sub(r[0])}, ${r[1]}, ${r[2]})` : "Nessuna mossa ancora";
      $("pdaDerive").hidden = !p.grammar;
      if (p.grammar) $("pdaDerive").textContent = res.path.slice(Math.max(0, i - 3), i + 1).map((s) => word.slice(0, s.i) + s.stack || "ε").join(" ⇒ ");
      $("pdaSay").textContent = !end ? `Da leggere: ${word.slice(c.i) || "niente"}. ${c.stack ? `In cima alla pila c'è ${c.stack[0]}.` : "La pila è vuota."}`
        : res.ok ? `${quote(word)} accettata: letta tutta e pila vuota.`
        : `${quote(word)} rifiutata: ${c.i < word.length ? (c.stack ? `nessuna mossa per leggere ${word[c.i]} con ${c.stack[0]} in cima.` : `la pila è vuota ma restano da leggere ${word.slice(c.i)}.`) : `la parola è finita ma nella pila resta ${c.stack}.`}${T.pdaDet(p) ? "" : " Nessuna delle corse possibili ci riesce; questa è quella che arriva più avanti."}`;
    }
    const reset = () => { res = T.pda(p, word); i = 0; strip.set(word); paint(); };
    const next = () => { if (i >= res.path.length - 1) return false; i++; paint(); return i < res.path.length - 1; };
    const run = runner({ el: section.querySelector(".cap-stage"), ms: 620, tick: next, btn: $("pdaPlay"), again: reset });
    $("pdaStep").addEventListener("click", () => { run.stop(); if (i >= res.path.length - 1) { run.fresh(); reset(); } else next(); });
    const load = (k) => { p = T.PDA[k]; word = p.word; $("pdaPick").value = k; $("pdaWord").value = word; run.fresh(); reset(); };
    $("pdaPick").addEventListener("change", (e) => { load(e.target.value); run.start(); });
    wordField($("pdaWord"), () => p.sigma, (w) => { word = w; run.fresh(); reset(); });

    // Every moment in which the automaton for wwᴿ may start unloading
    const bets = $("bets");
    let rows = [], at = 0;
    const deal = runner({ el: bets, ms: 420, tick: () => { if (at < rows.length) rows[at++].classList.add("is-in"); return at < rows.length; }, again: () => {} });
    function drawBets(w) {
      let win = -1;
      rows = Array.from({ length: w.length + 1 }, (_, k) => {
        let j = k, d = k; // d wagons still in the siding
        while (j < w.length && d > 0 && w[j] === w[d - 1]) { j++; d--; }
        const ok = j === w.length && d === 0;
        if (ok) win = k;
        const why = ok ? "arriva" : j === w.length ? `restano ${d} vagoni` : d === 0 ? "pila già vuota" : `${w[j]} non è ${w[d - 1]}`;
        const letters = [...w].map((s, n) => make("span", { class: n < k ? "is-load" : n < j ? "is-drop" : n === j ? "is-bad" : "" }, s));
        letters.splice(k, 0, make("i", { title: "Qui comincia a scaricare" }));
        return make("li", { class: ok ? "is-ok" : "" }, make("b", {}, k === 1 ? "carica 1" : `carica ${k}`), make("span", { class: "cap-bet-word" }, ...letters), make("em", {}, why === "restano 1 vagoni" ? "resta 1 vagone" : why));
      });
      bets.replaceChildren(...rows);
      at = 0;
      if (still) rows.forEach((r) => r.classList.add("is-in")); else { deal.fresh(); deal.start(); }
      $("betsSay").textContent = win < 0 ? `Nessuna scommessa arriva in fondo: ${quote(w)} non ha la forma w wᴿ.` : `${w.length + 1} scommesse, una sola giusta: caricare ${win} ${win === 1 ? "vagone" : "vagoni"}. Basta quella per accettare ${quote(w)}.`;
    }
    wordField($("betsWord"), () => "ab", drawBets);
    load("centro");
    drawBets("abba");
    steps(section, (o) => {
      show(o.panel);
      if (o.pda) { load(o.pda); run.start(); }
      if (o.word) { $("betsWord").value = o.word; drawBets(o.word); }
    });
  }

  // ======================== C. Turing ========================
  {
    const section = $("turing"), show = panels(section), reel = $("tmReel"), rules = $("tmRules");
    let tm = null, t = null, ex = null, word = "", rows = {}, cells = new Map();
    const strip = make("div", { class: "cap-reel-strip" });
    reel.append(strip, make("i", { class: "cap-head-mark" }));
    function paint(rule) {
      for (let i = t.pos - 14; i <= t.pos + 14; i++) {
        if (!cells.has(i)) { const c = make("span", { style: `--i:${i}` }); cells.set(i, c); strip.append(c); }
      }
      for (const [i, c] of cells) { const s = T.read(tm, t, i); if (c.textContent !== s) c.textContent = s; c.dataset.s = s; }
      strip.style.setProperty("--at", t.pos);
      reel.dataset.q = sub(t.q).replace(/_/g, " ");
      const [a, q, b] = T.config(tm, t);
      $("tmConfig").textContent = `⟨${a || "ε"}, ${sub(q).replace(/_/g, " ")}, ${b || "ε"}⟩`;
      for (const [k, r] of Object.entries(rows)) r.classList.toggle("is-on", k === rule);
      const r = rows[rule];
      if (r) rules.scrollTo({ top: r.offsetTop - rules.clientHeight / 2 + 14, behavior: still ? "auto" : "smooth" });
      const halted = !tm.rules[t.q + " " + T.read(tm, t)];
      $("tmSay").textContent = !halted ? `Passo ${t.n}. Legge ${T.read(tm, t)} nello stato ${sub(t.q).replace(/_/g, " ")}.`
        : ex.accept ? (t.q === ex.accept ? `${quote(word)} accettata in ${t.n} passi.` : `${quote(word)} rifiutata: dopo ${t.n} passi non c'è nessuna regola per ${T.read(tm, t)} nello stato ${sub(t.q).replace(/_/g, " ")}.`)
        : `Fermata dopo ${t.n} passi. Sul nastro ci sono ${T.content(tm, t).length} uni: f(${word.length}) = ${T.content(tm, t).length}.`;
      return !halted;
    }
    const key = () => t.q + " " + T.read(tm, t);
    const reset = () => { t = T.tape(tm, word); strip.replaceChildren(); cells = new Map(); paint(key()); };
    const next = () => { if (!T.step(tm, t)) return false; return paint(key()); };
    const run = runner({ el: $("tmPanel"), ms: 300, tick: next, btn: $("tmPlay"), again: reset });
    $("tmStep").addEventListener("click", () => { run.stop(); if (!tm.rules[key()]) { run.fresh(); reset(); } else next(); });
    const alphabet = () => (ex.accept ? "01" : "1");
    wordField($("tmWord"), alphabet, (w) => { word = w; run.fresh(); reset(); });
    function load(k) {
      ex = T.TM[k]; tm = T.parseTM(ex.text); word = ex.word; $("tmWord").value = word;
      rows = {};
      rules.replaceChildren(...Object.entries(tm.rules).map(([from, r]) => {
        const [q, s] = from.split(" "), n = (x) => sub(x).replace(/_/g, " ");
        return (rows[from] = make("div", {}, make("span", {}, `${n(q)}, ${s}`), make("span", {}, `${n(r.q)}, ${r.w}, ${r.d > 0 ? "R" : "L"}`)));
      }));
      run.fresh(); reset();
    }
    load("zeriuni");

    // Unbounded search: the square root of x, if there is one
    const grid = $("muGrid"), SHOWN = 24, STOP = 200;
    let z = -1, boxes = [];
    const val = (x, k) => Math.abs(x - k * k);
    const mx = slider("muX", String, () => { mrun.fresh(); mreset(); });
    const mreset = () => {
      z = -1;
      grid.replaceChildren(...(boxes = Array.from({ length: SHOWN }, () => make("span", {}))));
      $("muSay").textContent = `Cerca il più piccolo z con |${mx.v} − z²| = 0.`;
    };
    const mnext = () => {
      z++;
      const x = mx.v, d = val(x, z), c = boxes[z % SHOWN];
      c.className = d ? "is-no" : "is-yes";
      c.replaceChildren(make("b", {}, String(z)), make("i", {}, String(d)));
      const root = Math.sqrt(x);
      $("muSay").textContent = !d ? `Trovato: μz = ${z}, perché ${z}² = ${x}. La ricerca si ferma.`
        : z >= STOP ? `Dopo ${STOP} tentativi fermo io l'animazione. Il programma andrebbe avanti: su ${x} la funzione è indefinita.`
        : z > root + 3 ? `z = ${z}, valore ${d.toLocaleString("it-IT")}. Noi vediamo che ormai cresce soltanto; il programma no, e continua.`
        : `z = ${z}: |${x} − ${z * z}| = ${d}. Ancora no.`;
      return d !== 0 && z < STOP;
    };
    const mrun = runner({ el: grid, ms: () => (z < 12 ? 260 : 60), tick: mnext, btn: $("muPlay"), again: mreset });
    mreset();

    // Pairs in a row along the diagonals
    const D = 10, ps = $("pairSvg"), U = 44, X = (x) => 78 + x * U, Y = (y) => 46 + y * U;
    ps.setAttribute("viewBox", `0 0 ${X(D - 1) + 34} ${Y(D - 1) + 34}`);
    const trail = svg("polyline", { class: "z-trail", fill: "none" }), dots = [];
    for (let k = 0; k < D; k++) ps.append(svg("text", { class: "z-axis", x: 46, y: Y(k) + 5, "text-anchor": "end" }, k ? k : "y = 0"), svg("text", { class: "z-axis", x: X(k), y: 18, "text-anchor": "middle" }, k ? k : "x = 0"));
    ps.append(trail);
    for (let p = 0; p < (D * (D + 1)) / 2; p++) {
      const [x, y] = T.unpair(p), g = svg("g", { class: "z-cell", transform: `translate(${X(x)} ${Y(y)})` }, svg("circle", { r: 16 }), svg("text", { y: 5 }, p));
      dots.push(g); ps.append(g);
    }
    const pp = slider("pairP", String, drawPair);
    function drawPair(p) {
      const [x, y] = T.unpair(p);
      dots.forEach((g, k) => { g.classList.toggle("is-seen", k < p); g.classList.toggle("is-on", k === p); });
      trail.setAttribute("points", Array.from({ length: p + 1 }, (_, k) => { const [a, b] = T.unpair(k); return `${X(a)},${Y(b)}`; }).join(" "));
      $("pairSay").textContent = `pair(${x}, ${y}) = ½ · ${x + y} · ${x + y + 1} + ${x} = ${p}. Al contrario, da ${p} si ricavano pr₁ = ${x} e pr₂ = ${y}.`;
    }
    drawPair(0);

    steps(section, (o) => {
      show(o.panel);
      if (o.tm) { load(o.tm); run.start(); }
      if (o.panel === "mu") { mx.set(+o.x); mrun.start(); }
      if (o.panel === "pair") { pp.set(0); pp.to(+o.p, 2.6, "none"); }
    });
  }

  // ======================== D. Calcolabilità ========================
  {
    const section = $("calcolabilita"), show = panels(section);

    // The diagonal, flipped
    const N = 7, box = $("diag");
    let halts = [], row = -1;
    const fresh = () => { let s = Math.floor(Math.random() * 1e9); halts = Array.from({ length: N }, () => Array.from({ length: N }, () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16) % 5 > 1)); };
    const sign = (h) => (h ? "↓" : "↑");
    function drawDiag() {
      const kids = [make("span", { class: "d-corner" }, "")];
      for (let y = 0; y < N; y++) kids.push(make("span", { class: "d-top" }, String(y)));
      halts.forEach((r, x) => {
        kids.push(tex(make("span", { class: "d-side" + (x === row ? " is-on" : "") }), `\\varphi_${x}`));
        r.forEach((h, y) => {
          const b = make("button", { type: "button", class: `${h ? "is-stop" : "is-run"}${x === y ? " is-diag" : ""}${x === row && x === y ? " is-clash" : ""}`, "aria-label": `Il programma ${x} sull'input ${y} ${h ? "termina" : "non termina"}. Cambia.` }, sign(h));
          b.addEventListener("click", () => { halts[x][y] = !h; row = -1; scan.fresh(); drawDiag(); box.children[(x + 1) * (N + 1) + y + 1].focus(); });
          kids.push(b);
        });
      });
      kids.push(make("span", { class: "d-side is-g" }, "g"));
      for (let y = 0; y < N; y++) kids.push(make("span", { class: `d-g ${halts[y][y] ? "is-run" : "is-stop"}${y === row ? " is-clash" : ""}` }, sign(!halts[y][y])));
      box.replaceChildren(...kids);
      $("diagSay").textContent = row < 0 ? "↓ termina, ↑ non termina. L'ultima riga è la diagonale rovesciata. Tocca una casella per cambiarla."
        : row < N ? `g non è φ${"₀₁₂₃₄₅₆₇₈₉"[row]}: sull'input ${row} ${halts[row][row] ? "quello termina e g no" : "quello non termina e g sì"}.`
        : "Nessuna riga è g, e con infinite righe sarebbe uguale. Quindi g non è calcolabile, e il problema della fermata non è decidibile.";
    }
    const scan = runner({ el: box, ms: 900, tick: () => { row++; drawDiag(); return row < N; }, btn: $("diagTry"), again: () => { row = -1; } });
    $("diagMix").addEventListener("click", () => { fresh(); row = -1; scan.fresh(); drawDiag(); });
    fresh(); drawDiag();

    // Post: a set and its complement, both with a search that may not end
    const CAP = 40, board = $("postBoard");
    const lanes = ["x è un quadrato", "x non è un quadrato"].map((name, k) => {
      const bar = make("span", { class: "b-track" }, make("i")), out = make("b");
      const el = make("div", { class: "b-lane" }, make("span", { class: "b-name" }, name), bar, out);
      board.append(el);
      return { el, bar, out };
    });
    let z = [0, 0], done = -1, turn = 0;
    // M_A looks for z² = x; M_Ā for z² < x < (z+1)²
    const hit = (k, v, x) => (k ? v * v < x && x < (v + 1) ** 2 : v * v === x);
    const px = slider("postX", String, () => { prun.fresh(); preset(); });
    const mode = segment("postMode", () => { prun.fresh(); preset(); });
    function drawPost(end) {
      const x = px.v;
      lanes.forEach((l, k) => {
        l.bar.style.setProperty("--k", Math.min(1, z[k] / CAP));
        l.el.className = "b-lane" + (done === k ? " is-ok" : "") + (z[k] ? " is-moving" : "");
        l.out.textContent = done === k ? "arrivato" : z[k] ? `${z[k]} passi` : "fermo";
      });
      $("postSay").textContent = done >= 0 ? `${x} ${done ? "non è" : "è"} un quadrato perfetto: lo dice ${done ? "la seconda" : "la prima"} macchina, dopo ${z[done]} ${z[done] === 1 ? "passo" : "passi"}.${mode.v === "alt" ? " Una delle due arriva sempre, quindi la risposta c'è per ogni x." : done === 0 ? " Con un quadrato la sequenza funziona; prova 50." : ""}`
        : end ? `La prima macchina è ancora in corsa e lo sarà per sempre: ${x} non è un quadrato. La seconda avrebbe risposto in ${Math.floor(Math.sqrt(x)) + 1} passi, ma non è mai partita.`
        : z[0] + z[1] ? (mode.v === "alt" ? "Un passo a testa." : "La seconda macchina aspetta che la prima finisca.") : `La prima cerca z con z² = ${x}. La seconda cerca z con z² < ${x} < (z+1)².`;
    }
    const preset = () => { z = [0, 0]; done = -1; turn = 0; drawPost(); };
    const prun = runner({
      el: board, ms: 150, btn: $("postPlay"), again: preset,
      tick: () => {
        const k = mode.v === "alt" ? turn : 0;
        if (hit(k, z[k], px.v)) done = k;
        z[k]++; turn = 1 - turn;
        const end = done >= 0 || z[k] >= CAP;
        drawPost(end);
        return !end;
      },
    });
    preset();

    // Dovetailing over inputs and steps
    const G = 10, zs = $("zigSvg"), U = 44, X = (y) => 88 + y * U, Y = (k) => 48 + k * U;
    zs.setAttribute("viewBox", `0 0 ${X(G - 1) + 34} ${Y(G - 1) + 30}`);
    zs.append(svg("text", { class: "z-axis", x: 0, y: 20 }, "input y"), svg("text", { class: "z-axis", x: 0, y: Y(0) + 5 }, "passi k"));
    for (let k = 0; k < G; k++) zs.append(svg("text", { class: "z-axis", x: 64, y: Y(k) + 5, "text-anchor": "end" }, k), svg("text", { class: "z-axis", x: X(k), y: 20, "text-anchor": "middle" }, k));
    const trail = svg("polyline", { class: "z-trail", fill: "none" }), cell = {};
    zs.append(trail);
    for (let y = 0; y < G; y++) for (let k = 0; k < G; k++) { const g = svg("g", { class: "z-cell", transform: `translate(${X(y)} ${Y(k)})` }, svg("circle", { r: 15 })); cell[y + " " + k] = g; zs.append(g); }
    const PROG = { tre: { 3: 4 }, molti: { 2: 6, 6: 2 }, mai: {} };
    let visit = [], found = null;
    const zmode = segment("zigMode", () => { zrun.fresh(); zreset(); });
    $("zigProg").addEventListener("change", () => { zrun.fresh(); zreset(); zrun.start(); });
    const zreset = () => {
      visit = []; found = null;
      Object.values(cell).forEach((g) => g.setAttribute("class", "z-cell"));
      trail.setAttribute("points", "");
      $("zigSay").textContent = "Ogni casella chiede: il programma, sull'input y, si è fermato entro k passi?";
    };
    const zrun = runner({
      el: zs, ms: 110, btn: $("zigPlay"), again: zreset,
      tick: () => {
        const n = visit.length, [y, k] = zmode.v === "zig" ? T.unpair(n) : [0, n];
        const prog = PROG[$("zigProg").value], end = zmode.v === "zig" ? n >= (G * (G + 1)) / 2 - 1 : n >= G - 1;
        visit.push([y, k]);
        if (prog[y] <= k) found = [y, k];
        cell[y + " " + k].setAttribute("class", "z-cell " + (found ? "is-on" : "is-seen"));
        trail.setAttribute("points", visit.map(([a, b]) => `${X(a)},${Y(b)}`).join(" "));
        $("zigSay").textContent = found ? `Trovato alla casella ${n + 1}: sull'input ${y} il programma si ferma entro ${k} passi. La risposta è 1.`
          : end ? (zmode.v === "riga" ? "Sull'input 0 il programma non termina: il controllore resta qui per sempre e non prova mai gli altri." : "Finora niente, e le diagonali continuano fuori dal disegno. Se il programma non termina mai, la ricerca non termina: l'insieme è r.e., non ricorsivo.")
          : `Input ${y}, ${k} passi: non ancora.`;
        return !found && !end;
      },
    });
    zreset();

    // Reductions: what f writes, and what that program does
    const ONE = (y) => `input y\nesegui Mₓ(x)\nreturn ${y}`;
    const UP = "↑", BIT = "input y\nesegui Mₓ(x) per y passi\n";
    const RID = {
      tre: { name: "termina su 3", tex: "\\{x\\mid\\varphi_x(3)\\downarrow\\}", from: "K", code: ONE("0"), yes: ["0", "0", "0", "0", "0"], no: [UP, UP, UP, UP, UP], end: "Quindi non è ricorsivo. Nota che f(x) dice qualcosa su tutti gli input, non solo su 3: va bene lo stesso." },
      zero: { name: "calcola la funzione zero", tex: "\\mathcal Z=\\{x\\mid\\forall y.\\,\\varphi_x(y)=0\\}", from: "K", code: ONE("0"), yes: ["0", "0", "0", "0", "0"], no: [UP, UP, UP, UP, UP], end: "Quindi non è ricorsivo. Per mostrare che non è nemmeno r.e. serve la riduzione dal complementare." },
      zeroc: { name: "calcola la funzione zero, da K̄", tex: "\\mathcal Z=\\{x\\mid\\forall y.\\,\\varphi_x(y)=0\\}", from: "K̄", code: BIT + "se è terminato: return 1\naltrimenti: return 0", yes: ["0", "0", "1", "1", "1"], no: ["0", "0", "0", "0", "0"], end: "Quindi non è r.e.: il complementare di K non lo è. f(x) è sempre totale, perché simula solo y passi." },
      tot: { name: "termina sempre (totalità)", tex: "\\mathcal T=\\{x\\mid\\forall y.\\,\\varphi_x(y)\\downarrow\\}", from: "K̄", code: BIT + "se è terminato: entra in un ciclo infinito\naltrimenti: return 0", yes: ["0", "0", UP, UP, UP], no: ["0", "0", "0", "0", "0"], end: "Quindi la totalità non è r.e.: nessun programma può confermare sempre la terminazione." },
      fin: { name: "ha dominio finito", tex: "\\{x\\mid W_x\\text{ finito}\\}", from: "K̄", code: ONE("0"), yes: ["0", "0", "0", "0", "0"], no: [UP, UP, UP, UP, UP], end: "Quindi non è r.e. E non lo è nemmeno il complementare: il programma usato per la totalità riduce a lui il complementare di K." },
    };
    for (const [k, r] of Object.entries(RID)) $("ridPick").append(make("option", { value: k }, r.name));
    const rseg = segment("ridSeg", drawRid);
    $("ridPick").addEventListener("change", drawRid);
    function drawRid() {
      const r = RID[$("ridPick").value], stop = rseg.v === "si", inP = (r.from === "K") === stop;
      $("ridX").textContent = stop ? "x ∈ K" : "x ∈ K̄";
      $("ridCode").textContent = r.code;
      $("ridOuts").replaceChildren(...(stop ? r.yes : r.no).map((v) => make("span", { class: v === UP ? "is-run" : "" }, v)), make("span", { class: "is-more" }, "…"));
      tex($("ridQ"), `f(x)\\in${r.tex}`);
      $("ridIn").textContent = inP ? "sì" : "no";
      $("ridIn").className = inP ? "is-yes" : "is-no";
      $("ridSay").textContent = `x ${inP ? "sta" : "non sta"} in ${r.from}, e f(x) ${inP ? "sta" : "non sta"} in Q. ${r.end}`;
    }
    drawRid();

    // The map of problems
    const ZONES = { ric: "ricorsivo", re: "r.e., non ricorsivo", co: "complementare r.e., ma non r.e.", no: "né r.e. né complementare di un r.e." };
    const QUIZ = [
      ["gennaio 2023", "\\{x\\mid\\exists y.\\,\\varphi_x(y)=5\\}", "re", "Si cerca a zig-zag un input che dia 5: se c'è, prima o poi si trova. Per Rice non è ricorsivo."],
      ["giugno 2023", "\\{x\\mid x\\le 100\\}", "ric", "Parla del numero x, non di che cosa calcola. Basta un confronto."],
      ["gennaio 2023", "\\{x\\mid\\forall y.\\,\\varphi_x(y)=5\\}", "no", "Contiene una condizione di terminazione su infiniti input. Si riduce dal complementare di K, e anche da K."],
      ["febbraio 2023", "\\{x\\mid\\{1,2,3\\}\\subseteq W_x\\}", "re", "Si esegue su 1, poi su 2, poi su 3. Le condizioni sono tre e devono valere tutte: non serve lo zig-zag."],
      ["febbraio 2024", "\\{x\\mid img(\\varphi_x)\\subseteq\\{1,2,3\\}\\}", "co", "Il complementare è r.e.: si cerca a zig-zag un risultato fuori da {1, 2, 3}. Attenzione: non è il complementare di {1,2,3} ⊆ img(φₓ)."],
      ["febbraio 2023", "\\{x\\mid W_x\\text{ finito}\\}", "no", "Nessun numero finito di passi conferma che il dominio è finito, né che è infinito."],
      ["gennaio 2025", "\\{x\\mid\\exists y\\le 5.\\,\\varphi_x(y)\\downarrow\\}", "re", "Gli input sono sei, ma ne basta uno e gli altri possono non terminare: vanno alternati."],
      ["luglio 2026", "\\{x\\mid\\exists y\\le 5.\\,\\varphi_x(y)\\neq 3\\}", "co", "Qui «≠ 3» vale anche se non termina. Il complementare chiede 3 su tutti e sei gli input: r.e., in sequenza."],
      ["luglio 2026", "\\{x\\mid\\forall y\\le 5.\\,\\varphi_x(y)=3\\}", "re", "Sei esecuzioni in sequenza, e tutte devono dare 3."],
      ["febbraio 2025", "\\{x\\mid\\varphi_x\\neq id\\}", "no", "Il complementare contiene i programmi corretti per l'identità, che ha dominio infinito: nessuno dei due è r.e."],
      ["febbraio 2022", "\\{x\\mid M_x\\text{ fa più di 10 passi su ogni stringa lunga al più 2}\\}", "ric", "Si esegue ogni macchina per dieci passi su un numero finito di stringhe. Non è estensionale, quindi Rice non c'entra."],
      ["teoria", "\\mathcal K=\\{x\\mid\\varphi_x(x)\\downarrow\\}", "re", "Basta eseguire. Non è ricorsivo per diagonalizzazione, e ogni insieme r.e. si riduce a K."],
      ["teoria", "\\overline{\\mathcal K}=\\{x\\mid\\varphi_x(x)\\uparrow\\}", "co", "Se fosse anche r.e., per il teorema di Post K sarebbe ricorsivo."],
      ["teoria", "\\mathcal T=\\{x\\mid\\forall y.\\,\\varphi_x(y)\\downarrow\\}", "no", "Contiene i programmi che terminano sempre. Né la totalità né la sua negazione si possono confermare eseguendo."],
    ];
    const map = $("quizMap"), C1 = [245, 190, 160], C2 = [395, 190, 160];
    const dy = Math.sqrt(160 ** 2 - 75 ** 2), lens = `M320 ${190 - dy}A160 160 0 0 1 320 ${190 + dy}A160 160 0 0 1 320 ${190 - dy}Z`;
    const zone = (id, shape, words, x, y) => {
      const g = svg("g", { class: "m-zone is-" + id, tabindex: "0", role: "button", "aria-label": ZONES[id] }, shape, ...words.map((w, k) => svg("text", { x, y: y + k * 22 }, w)));
      g.addEventListener("click", () => answer(id));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); answer(id); } });
      return g;
    };
    const zones = {
      no: zone("no", svg("rect", { x: 2, y: 2, width: 636, height: 376, rx: 26 }), ["fuori da", "entrambi"], 64, 326),
      re: zone("re", svg("circle", { cx: C1[0], cy: C1[1], r: 160 }), ["r.e."], 160, 197),
      co: zone("co", svg("circle", { cx: C2[0], cy: C2[1], r: 160 }), ["co-r.e."], 480, 197),
      ric: zone("ric", svg("path", { d: lens }), ["ricorsivi"], 320, 197),
    };
    const pins = svg("g", { class: "m-pins" });
    map.append(...Object.values(zones), pins);
    let q = 0, right = 0, tried = 0, open = true;
    const SPOT = { ric: [320, 100], re: [160, 110], co: [480, 110], no: [70, 60] }, used = {};
    function ask() {
      open = true;
      $("quizWhen").textContent = QUIZ[q][0] === "teoria" ? "Dalle slide" : `Prova di ${QUIZ[q][0]}`;
      tex($("quizSet"), QUIZ[q][1]);
      $("quizSay").textContent = "In quale zona sta? Tocca la mappa. Co-r.e. vuol dire che è r.e. il complementare.";
      $("quizNext").disabled = true;
      Object.values(zones).forEach((g) => g.classList.remove("is-right", "is-wrong"));
      $("quizScore").textContent = tried ? `${right} giusti su ${tried}` : "";
    }
    function answer(id) {
      if (!open) return;
      open = false; tried++;
      const [, , ok, why] = QUIZ[q];
      if (id === ok) right++; else zones[id].classList.add("is-wrong");
      zones[ok].classList.add("is-right");
      const n = (used[ok] = (used[ok] || 0) + 1) - 1, [x, y] = SPOT[ok];
      pins.append(svg("circle", { cx: x + ((n % 4) - 1.5) * 18, cy: y + Math.floor(n / 4) * 18, r: 6 }));
      $("quizSay").textContent = `${id === ok ? "Giusto" : "No"}: ${ZONES[ok]}. ${why}`;
      $("quizScore").textContent = `${right} giusti su ${tried}`;
      $("quizNext").disabled = false;
    }
    $("quizNext").addEventListener("click", () => { q = (q + 1) % QUIZ.length; ask(); });
    ask();

    steps(section, (o) => {
      show(o.panel);
      if (o.panel === "diag") { row = -1; scan.fresh(); scan.start(); }
      if (o.panel === "post") { mode.set(o.modo, true); px.set(+o.x); prun.start(); }
      if (o.panel === "zig") { $("zigProg").value = o.prog; zmode.set(o.modo, true); zrun.fresh(); zreset(); zrun.start(); }
      if (o.panel === "rid") { $("ridPick").value = o.caso; rseg.set(o.x); }
    });
  }
})();
