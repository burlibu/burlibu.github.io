// Capolinea engine: finite automata, regular expressions, pushdown automata, Turing
// machines and the pairing function. No DOM: the page and node both load it.
// An automaton is { states, sigma, start, finals, delta } with delta[q][symbol] a list
// of states; the empty move is stored under "ε".
(function (root, make) {
  const api = make();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Tac = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const EPS = "ε";
  const uniq = (a) => [...new Set(a)];
  const go = (m, q, s) => (m.delta[q] && m.delta[q][s]) || [];

  // ---- Finite automata ----------------------------------------------------
  function automaton(start, finals, edges, extra = []) {
    const m = { states: [], sigma: [], start, finals: uniq(finals), delta: {} };
    const add = (q) => { if (!m.states.includes(q)) m.states.push(q); };
    add(start);
    for (const [p, syms, q] of edges) {
      add(p); add(q);
      for (const s of syms) {
        if (s !== EPS && !m.sigma.includes(s)) m.sigma.push(s);
        const row = (m.delta[p] ||= {});
        row[s] = uniq([...(row[s] || []), q]);
      }
    }
    finals.forEach(add); extra.forEach(add);
    m.sigma.sort();
    if (m.states.every((q) => /^q\d+$/.test(q))) m.states.sort((a, b) => a.slice(1) - b.slice(1));
    return m;
  }
  // The edges back as [from, [symbols], to], one per pair of states.
  function edges(m) {
    const out = new Map();
    for (const p of m.states) for (const s of [...m.sigma, EPS]) for (const q of go(m, p, s)) {
      const k = p + "\u0000" + q;
      if (!out.has(k)) out.set(k, [p, [], q]);
      out.get(k)[1].push(s);
    }
    return [...out.values()];
  }
  function closure(m, set) {
    const out = new Set(set), todo = [...set];
    while (todo.length) for (const q of go(m, todo.pop(), EPS)) if (!out.has(q)) { out.add(q); todo.push(q); }
    return order(m, out);
  }
  const order = (m, set) => m.states.filter((q) => (set.has ? set.has(q) : set.includes(q)));
  const move = (m, set, s) => closure(m, uniq(set.flatMap((q) => go(m, q, s))));
  // δ̂(start, every prefix of the word)
  function trace(m, word) {
    const out = [closure(m, [m.start])];
    for (const s of word) out.push(move(m, out[out.length - 1], s));
    return out;
  }
  const accepts = (m, word) => trace(m, word).pop().some((q) => m.finals.includes(q));
  const hasEps = (m) => m.states.some((q) => go(m, q, EPS).length);
  const isDet = (m) => !hasEps(m) && m.states.every((q) => m.sigma.every((s) => go(m, q, s).length <= 1));
  const isTotal = (m) => isDet(m) && m.states.every((q) => m.sigma.every((s) => go(m, q, s).length === 1));

  // Rabin-Scott, keeping only the sets reachable from the start.
  function determinize(m) {
    const name = (set) => (set.length ? "{" + set.join(",") + "}" : "∅");
    const first = closure(m, [m.start]);
    const parts = { [name(first)]: first }, todo = [first], list = [];
    while (todo.length) {
      const set = todo.shift();
      for (const s of m.sigma) {
        const to = move(m, set, s);
        if (!parts[name(to)]) { parts[name(to)] = to; todo.push(to); }
        list.push([name(set), [s], name(to)]);
      }
    }
    const finals = Object.keys(parts).filter((k) => parts[k].some((q) => m.finals.includes(q)));
    const aut = automaton(name(first), finals, list, Object.keys(parts));
    aut.sigma = [...m.sigma];
    return { aut, parts };
  }
  // The course construction: δ(q,σ) = δ̂(q,σ), and the start is final when it reaches F silently.
  function removeEps(m) {
    const list = [];
    for (const q of m.states) for (const s of m.sigma) for (const t of move(m, closure(m, [q]), s)) list.push([q, [s], t]);
    const finals = closure(m, [m.start]).some((q) => m.finals.includes(q)) ? uniq([...m.finals, m.start]) : m.finals;
    const aut = automaton(m.start, finals, list, m.states);
    aut.sigma = [...m.sigma];
    return trim(aut);
  }
  function reachable(m) {
    const seen = new Set([m.start]), todo = [m.start];
    while (todo.length) { const q = todo.pop(); for (const s of [...m.sigma, EPS]) for (const t of go(m, q, s)) if (!seen.has(t)) { seen.add(t); todo.push(t); } }
    return order(m, seen);
  }
  function trim(m) {
    const keep = reachable(m);
    const aut = automaton(m.start, m.finals.filter((q) => keep.includes(q)), edges(m).filter(([p]) => keep.includes(p)), keep);
    aut.sigma = [...m.sigma];
    return aut;
  }
  // Partition refinement from {F, Q\F}; rounds[i] is the partition after i rounds.
  function minimize(dfa) {
    const m = trim(isTotal(dfa) ? dfa : determinize(dfa).aut);
    const split = (key) => { const g = new Map(); for (const q of m.states) { const k = key(q); g.has(k) ? g.get(k).push(q) : g.set(k, [q]); } return [...g.values()]; };
    const rounds = [split((q) => m.finals.includes(q))];
    for (;;) {
      const now = rounds[rounds.length - 1], at = {};
      now.forEach((c, i) => c.forEach((q) => (at[q] = i)));
      const next = split((q) => at[q] + "|" + m.sigma.map((s) => at[go(m, q, s)[0]]).join());
      if (next.length === now.length) break;
      rounds.push(next);
    }
    const classes = rounds[rounds.length - 1], of = {};
    const label = (c) => (c.length === 1 ? c[0] : /^q\w+$/.test(c.join("").replace(/,/g, "")) && c.every((q) => /^q\w+$/.test(q)) ? "q" + c.map((q) => q.slice(1)).join("") : "[" + c.join(" ") + "]");
    classes.forEach((c) => c.forEach((q) => (of[q] = label(c))));
    const aut = automaton(of[m.start], uniq(m.finals.map((q) => of[q])), classes.flatMap((c) => m.sigma.map((s) => [label(c), [s], of[go(m, c[0], s)[0]]])), classes.map(label));
    aut.sigma = [...m.sigma];
    return { aut, rounds, of, from: m };
  }
  // null when the two accept the same language, otherwise a shortest word that tells them apart.
  function differ(a, b) {
    const sigma = uniq([...a.sigma, ...b.sigma]);
    const fin = (m, set) => set.some((q) => m.finals.includes(q));
    const first = [closure(a, [a.start]), closure(b, [b.start]), ""];
    const seen = new Set([first[0] + "|" + first[1]]), todo = [first];
    for (let i = 0; i < todo.length && i < 20000; i++) {
      const [p, q, w] = todo[i];
      if (fin(a, p) !== fin(b, q)) return w;
      for (const s of sigma) {
        const n = [move(a, p, s), move(b, q, s), w + s], k = n[0] + "|" + n[1];
        if (!seen.has(k)) { seen.add(k); todo.push(n); }
      }
    }
    return null;
  }
  // The shortest accepted words, in order of length.
  function words(m, limit = 12, maxLen = 8) {
    const out = [];
    let level = [["", closure(m, [m.start])]];
    for (let n = 0; n <= maxLen && out.length < limit && level.length; n++) {
      const next = [];
      for (const [w, set] of level) {
        if (out.length < limit && set.some((q) => m.finals.includes(q))) out.push(w);
        if (next.length < 4000) for (const s of m.sigma) { const t = move(m, set, s); if (t.length) next.push([w + s, t]); }
      }
      level = next;
    }
    return out;
  }

  // ---- Regular expressions ------------------------------------------------
  // Union is + or |, then concatenation, then *. Thompson's construction as in the slides.
  function regex(text) {
    const src = text.replace(/\s+/g, "");
    let i = 0, n = 0;
    const list = [], fresh = () => "q" + n++;
    const link = (p, s, q) => list.push([p, [s], q]);
    const fail = (msg) => { throw new Error(msg); };
    function union() {
      let a = concat();
      while (src[i] === "+" || src[i] === "|") {
        i++;
        const b = concat(), s = fresh(), f = fresh();
        link(s, EPS, a[0]); link(s, EPS, b[0]); link(a[1], EPS, f); link(b[1], EPS, f);
        a = [s, f];
      }
      return a;
    }
    function concat() {
      let a = star();
      while (i < src.length && !"+|)".includes(src[i])) { const b = star(); link(a[1], EPS, b[0]); a = [a[0], b[1]]; }
      return a;
    }
    function star() {
      let a = atom();
      while (src[i] === "*") {
        i++;
        const s = fresh(), f = fresh();
        link(s, EPS, a[0]); link(a[1], EPS, f); link(a[1], EPS, a[0]); link(s, EPS, f);
        a = [s, f];
      }
      return a;
    }
    function atom() {
      const c = src[i];
      if (c === undefined) fail("Manca qualcosa alla fine dell'espressione.");
      if (c === "(") { i++; const a = union(); if (src[i] !== ")") fail("Manca una parentesi chiusa."); i++; return a; }
      if ("+|)*".includes(c)) fail(`«${c}» non può stare in posizione ${i + 1}.`);
      i++;
      const s = fresh(), f = fresh();
      if (c === EPS) link(s, EPS, f);
      else if (c === "∅") { list.push([s, [], f]); }
      else if (/[a-z0-9]/.test(c)) link(s, c, f);
      else fail(`Simbolo «${c}» non ammesso: usa lettere minuscole e cifre.`);
      return [s, f];
    }
    if (!src) fail("Scrivi un'espressione regolare.");
    if (src.length > 40) fail("Massimo 40 simboli.");
    const [s, f] = union();
    if (i < src.length) fail("C'è una parentesi chiusa di troppo.");
    return tidy(automaton(s, [f], list));
  }
  // Renames the states q0, q1… in the order a breadth-first visit meets them.
  function tidy(m) {
    const seen = [m.start];
    for (let i = 0; i < seen.length; i++) for (const s of [...m.sigma, EPS]) for (const t of go(m, seen[i], s)) if (!seen.includes(t)) seen.push(t);
    for (const q of m.states) if (!seen.includes(q)) seen.push(q);
    const of = Object.fromEntries(seen.map((q, i) => [q, "q" + i]));
    const aut = automaton(of[m.start], m.finals.map((q) => of[q]), edges(m).map(([p, s, q]) => [of[p], s, of[q]]), seen.map((q) => of[q]));
    aut.sigma = [...m.sigma];
    aut.states = seen.map((q) => of[q]);
    return aut;
  }

  // ---- Pushdown automata (acceptance by empty stack) ----------------------
  // rules: [state, input symbol or ε, top of stack, new state, pushed string]
  // Configurations are explored breadth-first; the path returned is the accepting one
  // or, failing that, the one that read the most input.
  function pda(p, word, cap = 30000) {
    const first = { q: p.start, i: 0, stack: p.bottom, from: null, rule: null };
    const key = (c) => c.q + "|" + c.i + "|" + c.stack;
    const seen = new Set([key(first)]), todo = [first];
    let best = first, win = null;
    for (let k = 0; k < todo.length && k < cap; k++) {
      const c = todo[k];
      if (c.i === word.length && !c.stack) { win = c; break; }
      if (c.i > best.i || (c.i === best.i && c.stack.length < best.stack.length)) best = c;
      if (!c.stack || c.stack.length > word.length * 2 + 6) continue;
      for (const r of p.rules) {
        if (r[0] !== c.q || r[2] !== c.stack[0] || (r[1] !== EPS && r[1] !== word[c.i])) continue;
        const n = { q: r[3], i: c.i + (r[1] === EPS ? 0 : 1), stack: r[4] + c.stack.slice(1), from: c, rule: r };
        if (!seen.has(key(n))) { seen.add(key(n)); todo.push(n); }
      }
    }
    const path = [];
    for (let c = win || best; c; c = c.from) path.unshift({ q: c.q, i: c.i, stack: c.stack, rule: c.rule });
    return { ok: !!win, path };
  }
  const pdaDet = (p) => p.rules.every((r) => p.rules.filter((s) => s[0] === r[0] && s[2] === r[2] && (s[1] === r[1] || s[1] === EPS || r[1] === EPS)).length === 1);

  // ---- Turing machines ----------------------------------------------------
  // One rule per line: state symbol newState newSymbol L|R. Halting is a missing rule.
  function parseTM(text, blank = "B") {
    const rules = {}, states = [];
    const add = (q) => { if (!states.includes(q)) states.push(q); };
    text.split("\n").forEach((line, n) => {
      const row = line.replace(/\/\/.*$/, "").trim();
      if (!row) return;
      const t = row.split(/[\s,]+/);
      if (t.length !== 5) throw new Error(`Riga ${n + 1}: servono cinque campi, ce ne sono ${t.length}.`);
      const [q, s, p, w, d] = t;
      if (s.length !== 1 || w.length !== 1) throw new Error(`Riga ${n + 1}: i simboli sono di un solo carattere.`);
      if (d !== "L" && d !== "R") throw new Error(`Riga ${n + 1}: la direzione è L oppure R, non «${d}».`);
      if (rules[q + " " + s]) throw new Error(`Riga ${n + 1}: δ(${q}, ${s}) è già definita. δ è una funzione.`);
      rules[q + " " + s] = { q: p, w, d: d === "R" ? 1 : -1, n: n };
      add(q); add(p);
    });
    if (!states.length) throw new Error("Scrivi almeno una regola.");
    return { rules, states, start: states[0], blank };
  }
  function tape(tm, input) {
    const cells = new Map();
    [...input].forEach((s, i) => s !== tm.blank && cells.set(i, s));
    return { cells, pos: 0, q: tm.start, n: 0, halted: false, lo: 0, hi: Math.max(0, input.length - 1) };
  }
  const read = (tm, t, i = t.pos) => t.cells.get(i) ?? tm.blank;
  function step(tm, t) {
    const r = tm.rules[t.q + " " + read(tm, t)];
    if (!r) { t.halted = true; return null; }
    r.w === tm.blank ? t.cells.delete(t.pos) : t.cells.set(t.pos, r.w);
    t.pos += r.d; t.q = r.q; t.n++;
    if (t.pos < t.lo) t.lo = t.pos;
    if (t.pos > t.hi) t.hi = t.pos;
    return r;
  }
  function run(tm, input, limit = 10000) {
    const t = tape(tm, input);
    while (t.n < limit && step(tm, t));
    if (!t.halted && !tm.rules[t.q + " " + read(tm, t)]) t.halted = true;
    return t;
  }
  // The relevant tape: from the first to the last non-blank cell.
  function content(tm, t) {
    const k = [...t.cells.keys()];
    if (!k.length) return "";
    const a = Math.min(...k), b = Math.max(...k);
    let s = "";
    for (let i = a; i <= b; i++) s += read(tm, t, i);
    return s;
  }
  // ⟨α, q, β⟩ as in the slides.
  function config(tm, t) {
    const k = [...t.cells.keys()], a = Math.min(t.pos, ...k), b = Math.max(t.pos - 1, ...k);
    let l = "", r = "";
    for (let i = a; i < t.pos; i++) l += read(tm, t, i);
    for (let i = t.pos; i <= b; i++) r += read(tm, t, i);
    return [l, t.q, r];
  }

  // ---- Census of small machines -------------------------------------------
  // With n states and symbols 0 (blank) and 1, each of the 2n entries of δ is missing
  // or one of 4n moves, so there are (4n+1)^(2n) machines, numbered from 0.
  const censusSize = (n) => (4 * n + 1) ** (2 * n);
  function censusMachine(n, index) {
    const d = [], base = 4 * n + 1;
    for (let i = 0; i < 2 * n; i++) { d.push(index % base); index = Math.floor(index / base); }
    return d;
  }
  // Steps before halting on a blank tape, or -1 when still running after the limit.
  function censusRun(n, d, limit, buf) {
    const size = buf.length, mid = size >> 1;
    let pos = mid, q = 0, lo = mid, hi = mid, k = 0, res = -1;
    for (; k <= limit; k++) {
      const r = d[q * 2 + buf[pos]];
      if (!r) { res = k; break; }
      const m = r - 1;
      buf[pos] = m & 1;
      pos += m & 2 ? 1 : -1;
      q = m >> 2;
      if (pos < lo) lo = pos; if (pos > hi) hi = pos;
      if (pos < 1 || pos > size - 2) break;
    }
    buf.fill(0, lo, hi + 1);
    return res;
  }
  function censusText(d) {
    const out = [];
    d.forEach((r, i) => { if (r) { const m = r - 1; out.push(`q${i >> 1} ${i & 1} q${m >> 2} ${m & 1} ${m & 2 ? "R" : "L"}`); } });
    return out.join("\n");
  }

  // ---- Coding pairs -------------------------------------------------------
  const pair = (x, y) => ((x + y) * (x + y + 1)) / 2 + x;
  function unpair(p) {
    let s = Math.floor((Math.sqrt(8 * p + 1) - 1) / 2);
    while ((s * (s + 1)) / 2 > p) s--;
    while (((s + 1) * (s + 2)) / 2 <= p) s++;
    const x = p - (s * (s + 1)) / 2;
    return [x, s - x];
  }
  const beta = (a, b, i) => a % (1 + b * (i + 1));

  // ---- The course examples ------------------------------------------------
  const A = automaton;
  const FA = {
    zero: { name: "Almeno uno 0", aut: A("q0", ["q1"], [["q0", "0", "q1"], ["q0", "1", "q2"], ["q1", "01", "q1"], ["q2", "0", "q1"], ["q2", "1", "q0"]]), word: "1101" },
    penultimo: { name: "Penultimo simbolo 0 (NFA)", aut: A("q0", ["q2"], [["q0", "01", "q0"], ["q0", "0", "q1"], ["q1", "01", "q2"]]), word: "0101" },
    dueuno: { name: "Almeno due 1 (NFA)", aut: A("q0", ["q2"], [["q0", "01", "q0"], ["q0", "1", "q1"], ["q1", "0", "q1"], ["q1", "1", "q0"], ["q1", "1", "q2"], ["q2", "01", "q1"], ["q2", "01", "q2"], ["q2", "1", "q0"]]), word: "0101" },
    abc: { name: "a*b*c* con mosse ε", aut: A("q0", ["q0", "q1", "q2"], [["q0", "a", "q0"], ["q0", EPS, "q1"], ["q1", "b", "q1"], ["q1", EPS, "q2"], ["q2", "c", "q2"]]), word: "aabc" },
    esame: { name: "Da minimizzare, 8 stati", aut: A("q0", ["q4", "q5", "q6", "q7"], [["q0", "a", "q2"], ["q0", "b", "q3"], ["q1", "a", "q2"], ["q1", "b", "q3"], ["q2", "a", "q4"], ["q2", "b", "q0"], ["q3", "a", "q6"], ["q3", "b", "q1"], ["q4", "a", "q6"], ["q4", "b", "q0"], ["q5", "a", "q7"], ["q5", "b", "q1"], ["q6", "a", "q5"], ["q6", "b", "q3"], ["q7", "a", "q4"], ["q7", "b", "q3"]]), word: "abba" },
    bc: { name: "Termina per bc (NFA)", aut: A("q0", ["q2"], [["q0", "abc", "q0"], ["q0", "b", "q1"], ["q1", "c", "q2"]]), word: "abcbc" },
    noEnd: { name: "Contiene a, ma non alla fine", aut: A("q0", ["q2", "q3"], [["q0", "bc", "q0"], ["q0", "a", "q1"], ["q1", "a", "q1"], ["q1", "b", "q2"], ["q1", "c", "q3"], ["q2", "bc", "q2"], ["q2", "a", "q1"], ["q3", "bc", "q3"], ["q3", "a", "q1"]]), word: "bab" },
  };
  const PDA = {
    centro: { name: "w c wᴿ", start: "q0", bottom: "Z", word: "abbcbba", sigma: "abc", rules: [["q0", "a", "Z", "q0", "ZA"], ["q0", "b", "Z", "q0", "ZB"], ["q0", "c", "Z", "q1", ""], ["q1", "a", "A", "q1", ""], ["q1", "b", "B", "q1", ""]] },
    specchio: { name: "w wᴿ", start: "q0", bottom: "Z", word: "abba", sigma: "ab", rules: [..."ab"].flatMap((s) => [..."ZAB"].map((x) => ["q0", s, x, "q0", s.toUpperCase() + x])).concat([..."ZAB"].map((x) => ["q0", EPS, x, "q1", x]), [["q1", "a", "A", "q1", ""], ["q1", "b", "B", "q1", ""], ["q1", EPS, "Z", "q1", ""]]) },
    anbn: { name: "aⁿ bⁿ", start: "q0", bottom: "Z", word: "aaabbb", sigma: "ab", rules: [["q0", "a", "Z", "q0", "AZ"], ["q0", "a", "A", "q0", "AA"], ["q0", EPS, "Z", "q1", "Z"], ["q0", EPS, "A", "q1", "A"], ["q1", "b", "A", "q1", ""], ["q1", EPS, "Z", "q1", ""]] },
    pari: { name: "Tante a quante b", start: "q", bottom: "S", word: "aabbab", sigma: "ab", grammar: true, rules: [["q", "a", "S", "q", "B"], ["q", "b", "S", "q", "A"], ["q", "a", "A", "q", "S"], ["q", "a", "A", "q", ""], ["q", "b", "A", "q", "AA"], ["q", "b", "B", "q", "S"], ["q", "b", "B", "q", ""], ["q", "a", "B", "q", "BB"]] },
  };
  const TM = {
    zeriuni: {
      name: "Riconosce 0ⁿ1ⁿ", word: "000111", tests: ["", "01", "0011", "001", "10", "00001111"], accept: "accept",
      text: "q0 B accept B R\nq0 0 goR B R\ngoR 0 goR 0 R\ngoR 1 goR 1 R\ngoR B q1 B L\nq1 1 goL B L\ngoL 0 goL 0 L\ngoL 1 goL 1 L\ngoL B q0 B R",
    },
    parentesi: {
      name: "Parentesi bilanciate", word: "(()())", tests: ["", "()", "(())()", "(()", "())", ")("], accept: "accept",
      text: "q0 B accept B R\nq0 ( cerca_chiusa ( R\ncerca_chiusa ( cerca_chiusa ( R\ncerca_chiusa X cerca_chiusa X R\ncerca_chiusa ) cerca_aperta X L\ncerca_chiusa B controlla B L\ncerca_aperta X cerca_aperta X L\ncerca_aperta ( cerca_chiusa X R\ncontrolla X controlla B L\ncontrolla B accept B R",
    },
    doppio: {
      name: "Calcola 2x + 1 in unario", word: "111", tests: ["", "1", "11", "11111"],
      text: "q0 1 fondo X R\nq0 Y fine Y R\nq0 B pulisci 1 L\nfondo 1 fondo 1 R\nfondo Y fondo Y R\nfondo B torna Y L\ntorna 1 torna 1 L\ntorna Y torna Y L\ntorna X q0 X R\nfine Y fine Y R\nfine B pulisci 1 L\npulisci Y pulisci 1 L\npulisci X pulisci 1 L\npulisci B stop B R",
    },
    uguali: {
      name: "Tante a quante b", word: "abbaba", tests: ["", "ab", "bbaa", "aab", "babab"], accept: "accept",
      text: "q0 X q0 B R\nq0 B accept B R\nq0 a cercaB B R\nq0 b cercaA B R\ncercaB a cercaB a R\ncercaB X cercaB X R\ncercaB b torna X L\ncercaA b cercaA b R\ncercaA X cercaA X R\ncercaA a torna X L\ntorna a torna a L\ntorna b torna b L\ntorna X torna X L\ntorna B q0 B R",
    },
    binario: {
      name: "Contatore binario, infinito", word: "0", tests: [],
      text: "vai 0 vai 0 R\nvai 1 vai 1 R\nvai B somma B L\nsomma 1 somma 0 L\nsomma 0 vai 1 R\nsomma B vai 1 R",
    },
    castoro: {
      name: "Castoro a 4 stati, 107 passi", word: "", tests: [], extra: true,
      text: "a B b 1 R\na 1 b 1 L\nb B a 1 L\nb 1 c B L\nc B stop 1 R\nc 1 d 1 L\nd B d 1 R\nd 1 a B R",
    },
  };
  return {
    EPS, automaton, edges, closure, move, trace, accepts, hasEps, isDet, isTotal, determinize, removeEps, reachable, trim, minimize, differ, words, regex, tidy,
    pda, pdaDet, parseTM, tape, read, step, run, content, config, censusSize, censusMachine, censusRun, censusText, pair, unpair, beta, FA, PDA, TM,
  };
});
