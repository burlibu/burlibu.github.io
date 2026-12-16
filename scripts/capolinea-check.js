// Checks the Capolinea engine in node: node scripts/capolinea-check.js
const T = require("../public/designs/capolinea/engine.js");
const E = T.EPS;
let bad = 0, n = 0;
const ok = (name, cond) => { n++; if (!cond) bad++; console.log((cond ? "ok   " : "FAIL ") + name); };
const all = (sigma, max) => { let out = [""], lv = [""]; for (let i = 0; i < max; i++) { lv = lv.flatMap((w) => [...sigma].map((s) => w + s)); out = out.concat(lv); } return out; };
const same = (m, sigma, f, max = 8) => all(sigma, max).every((w) => T.accepts(m, w) === f(w));
const F = T.FA;

ok("almeno uno 0", same(F.zero.aut, "01", (w) => w.includes("0")));
ok("penultimo simbolo 0", same(F.penultimo.aut, "01", (w) => w[w.length - 2] === "0"));
ok("almeno due 1", same(F.dueuno.aut, "01", (w) => w.split("1").length > 2));
ok("a*b*c*", same(F.abc.aut, "abc", (w) => /^a*b*c*$/.test(w), 6));
ok("termina per bc", same(F.bc.aut, "abc", (w) => w.endsWith("bc"), 6));
ok("contiene a, non alla fine", same(F.noEnd.aut, "abc", (w) => w.includes("a") && !w.endsWith("a"), 6));

// Rabin-Scott: the three- and four-state results printed in the slides
const d1 = T.determinize(F.dueuno.aut), d2 = T.determinize(F.penultimo.aut);
ok("Rabin-Scott, es. 2.1.8: 3 stati", d1.aut.states.join(" ") === "{q0} {q0,q1} {q0,q1,q2}" && d1.aut.finals.length === 1);
ok("Rabin-Scott, es. 2.1.9: 4 stati", d2.aut.states.length === 4 && d2.aut.finals.length === 2 && T.differ(d2.aut, F.penultimo.aut) === null);
// ε removal and the minimal DFA of a*b*c* (4 states with the dead one)
ok("ε-NFA → NFA senza ε, stesso linguaggio", !T.hasEps(T.removeEps(F.abc.aut)) && T.differ(T.removeEps(F.abc.aut), F.abc.aut) === null && T.removeEps(F.abc.aut).finals.length === 3);
ok("DFA minimo di a*b*c*: 4 stati", T.minimize(T.determinize(F.abc.aut).aut).aut.states.length === 4);
// The July 2026 exam: the same four partitions as the published solution
const mi = T.minimize(F.esame.aut);
ok("prova di luglio 2026: stesse partizioni della soluzione", JSON.stringify(mi.rounds.map((r) => r.map((c) => c.join("")).sort().join(" "))) === JSON.stringify(["q0q1q2q3 q4q5q6q7", "q0q1 q2q3 q4q5q6q7", "q0q1 q2q3 q4q5 q6q7", "q0q1 q2 q3 q4q5 q6q7"]));
ok("il minimo riconosce lo stesso linguaggio", T.differ(mi.aut, F.esame.aut) === null);
ok("almeno uno 0: minimo a 2 stati", T.minimize(F.zero.aut).aut.states.length === 2);
ok("contiene a, non alla fine: minimo a 3 stati", T.minimize(F.noEnd.aut).aut.states.length === 3);
ok("differ trova la parola più corta", T.differ(F.zero.aut, F.penultimo.aut) === "0");

for (const [re, js] of [["a*b*", /^a*b*$/], ["(a+b)*bc", /^(a|b)*bc$/], ["a|b*c", /^(a|b*c)$/], ["(ab)*", /^(ab)*$/], ["∅*", /^$/], ["ε+a", /^a?$/], ["((a+b)(a+b))*", /^((a|b)(a|b))*$/]])
  ok("regex " + re, same(T.regex(re), "abc", (w) => js.test(w), 6));
ok("errori nelle regex", ["", "(a", "a)", "*a", "a+", "A"].every((r) => { try { T.regex(r); return false; } catch { return true; } }));
ok("identità 6 vera, 5 falsa", T.differ(T.regex("a*(a+b)*"), T.regex("(a+b)*")) === null && T.differ(T.regex("(a+b)*"), T.regex("a*+b*")) === "ab");

const rev = (s) => [...s].reverse().join("");
const P = T.PDA, pd = (p, sigma, f, max) => all(sigma, max).every((w) => T.pda(p, w).ok === f(w));
ok("PDA w c wᴿ", pd(P.centro, "abc", (w) => { const [a, b, c] = w.split("c"); return b !== undefined && c === undefined && b === rev(a); }, 7));
ok("PDA w wᴿ", pd(P.specchio, "ab", (w) => w.length % 2 === 0 && w === rev(w), 9));
ok("PDA aⁿbⁿ", pd(P.anbn, "ab", (w) => { const k = w.length / 2; return w === "a".repeat(k) + "b".repeat(k); }, 9));
ok("PDA dalla grammatica", pd(P.pari, "ab", (w) => w !== "" && w.split("a").length === w.split("b").length, 9));
ok("solo w c wᴿ è deterministico", T.pdaDet(P.centro) && !T.pdaDet(P.specchio) && !T.pdaDet(P.anbn));

const tm = (k) => T.parseTM(T.TM[k].text), acc = (k, w) => { const t = T.run(tm(k), w, 5000); return t.halted && t.q === "accept"; };
ok("TM 0ⁿ1ⁿ", all("01", 8).every((w) => { const k = w.length / 2; return acc("zeriuni", w) === (w === "0".repeat(k) + "1".repeat(k)); }));
ok("TM parentesi", all("()", 8).every((w) => { let d = 0, g = true; for (const c of w) { d += c === "(" ? 1 : -1; if (d < 0) g = false; } return acc("parentesi", w) === (g && d === 0); }));
ok("TM tante a quante b", all("ab", 8).every((w) => acc("uguali", w) === (w.split("a").length === w.split("b").length)));
ok("TM 2x + 1", Array.from({ length: 12 }, (_, x) => { const m = tm("doppio"), t = T.run(m, "1".repeat(x)); return t.halted && T.content(m, t) === "1".repeat(2 * x + 1); }).every(Boolean));
const bb = T.run(tm("castoro"), "", 1000);
ok("castoro: 107 passi, 13 uni", bb.halted && bb.n === 107 && [...bb.cells.values()].length === 13);
ok("il contatore non si ferma", !T.run(tm("binario"), "0", 20000).halted);
ok("errori nelle regole", ["", "q0 1 q1", "q0 1 q1 1 X", "q0 1 q1 1 R\nq0 1 q2 1 R", "q0 11 q1 1 R"].every((r) => { try { T.parseTM(r); return false; } catch { return true; } }));
ok("configurazione ⟨α, q, β⟩", (() => { const m = tm("zeriuni"), t = T.tape(m, "01"); T.step(m, t); T.step(m, t); return T.config(m, t).join("|") === "1|goR|"; })());

ok("coppie: biiezione", Array.from({ length: 2000 }, (_, p) => T.pair(...T.unpair(p)) === p).every(Boolean) && T.pair(0, 0) === 0 && T.pair(0, 1) === 1 && T.pair(1, 0) === 2);
ok("β di Gödel sull'esempio (0,1,0,2)", [0, 1, 2, 3].map((i) => T.beta(35777, 6, i)).join() === "0,1,0,2");

// Census: with 2 states, where halting is a missing move, the slowest machine that stops
const buf = new Uint8Array(512);
let stop = 0, max = 0;
for (let i = 0; i < T.censusSize(2); i++) { const r = T.censusRun(2, T.censusMachine(2, i), 200, buf); if (r >= 0) { stop++; max = Math.max(max, r); } }
console.log(`     censimento a 2 stati: ${T.censusSize(2)} macchine, ${stop} si fermano, la più lenta dopo ${max} passi`);
ok("censimento coerente con il simulatore", (() => { for (let i = 0; i < 6561; i += 37) { const d = T.censusMachine(2, i), txt = T.censusText(d); if (!txt || !d[0]) continue; const m = T.parseTM(txt.replace(/ 0 /g, " B "), "B"); m.start = "q0"; const t = T.run(m, "", 200), r = T.censusRun(2, d, 200, buf); if ((t.halted ? t.n : -1) !== r) return false; } return true; })());
console.log(bad ? `${bad} FAIL su ${n}` : `${n} ok`);
process.exit(bad ? 1 : 0);
