// node tools/generate.js [od] [do]  → zapíše levels.js, bez čísel všech 100 levelů. Každý level má ověřené řešení.
const { Worker, isMainThread, parentPort } = require('worker_threads'), os = require('os'), fs = require('fs'), path = require('path'), E = require('../engine.js');
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const movable = (lv, gone) => lv.cars.filter(v => !gone.has(v.id) && !E.blocker(lv, v, o => !gone.has(o.id)));

function make(p, seed) {
  const r = rng(seed), raw = { w: p.w, h: p.h, s: p.s, v: [], q: [] }, used = new Set();
  const cones = [];
  while (cones.length < (p.cones || 0)) {
    const x = 1 + Math.floor(r() * (p.w - 2)), y = 1 + Math.floor(r() * (p.h - 2));
    if (!used.has(y * 100 + x)) { used.add(y * 100 + x); cones.push([x, y, 2 + Math.floor(r() * p.n * .6)]); }
  }
  // Nejnovější vozidlo má při umístění vždy volnou cestu, takže parkoviště jde vždy vyklidit.
  for (let i = 0; i < p.n; i++) {
    let best = null, score = -1;
    for (let k = 0, found = 0; k < 400 && found < p.tight; k++) {
      const t = pick(r, p.types), d = Math.floor(r() * 4), len = E.TYPES[t].cells;
      const mw = p.w - (d % 2 ? 1 : len), mh = p.h - (d % 2 ? len : 1);
      if (mw < 0 || mh < 0) continue;
      const v = [t, i % p.c, Math.floor(r() * (mw + 1)), Math.floor(r() * (mh + 1)), d];
      const lv = E.load({ ...raw, v: [...raw.v, v] }), me = lv.cars[i];
      if (E.cells(me).some(([x, y]) => used.has(y * 100 + x)) || E.blocker(lv, me, () => true)) continue;
      found++;
      const sc = lv.cars.filter(o => o !== me && E.blocker(lv, o, () => true)).length + r() * .5;
      if (sc > score) { score = sc; best = v; }
    }
    if (!best) return null;
    raw.v.push(best);
    for (const [x, y] of E.cells(E.load(raw).cars[i])) used.add(y * 100 + x);
  }
  if (cones.length) { // každý kužel musí někomu zavazet
    raw.k = cones;
    for (const k of cones) { const one = E.load({ ...raw, v: raw.v, k: [k] }); if (!one.cars.some(v => (E.blocker({ ...one, cars: [v] }, v, () => true) || {}).id === -1)) return null; }
  }
  if (p.locks) { // zámek i klíč se vejdou jen na delší vozidla, klíč nesmí už sám stát zamčenému v cestě
    const lv = E.load(raw), long = lv.cars.filter(v => v.len > 2), f = prep(lv); raw.z = [];
    for (let k = 0; k < 60 && raw.z.length < p.locks; k++) {
      const a = pick(r, long), b = pick(r, long);
      if (!a || a === b || f.path[a.id] >> b.id & 1 || raw.z.flat().some(id => id === a.id || id === b.id)) continue;
      raw.z.push([a.id, b.id]);
    }
    if (raw.z.length < p.locks) return null;
  }
  if (p.works) raw.o = [[p.s - 1, p.works]];
  // Fronta vznikne tak, že parkoviště jednou „odehrajeme“ v náhodném pořadí.
  const lv = E.load(raw), gone = new Set(), act = [], sol = [], q = [];
  while (gone.size < p.n || act.length) {
    const can = movable(lv, gone).filter(v => act.length < E.room(lv, gone.size) && (act.every(a => a.v.c !== v.c) || r() < .15));
    if (can.length && (!act.length || r() < p.mix)) { const v = pick(r, can); gone.add(v.id); sol.push(v.id); act.push({ v, left: v.cap }); continue; }
    if (!act.length) { const v = pick(r, movable(lv, gone)); if (!v) return null; /* kužel nebo zámek nejde uvolnit */ gone.add(v.id); sol.push(v.id); act.push({ v, left: v.cap }); continue; }
    const c = pick(r, act).v.c, a = act.find(a => a.v.c === c);
    let k = Math.min(a.left, 1 + Math.floor(r() * 5)); if (a.left - k === 1) k++;
    a.left -= k; if (!a.left) act.splice(act.indexOf(a), 1);
    if (q.length && q[q.length - 1][0] === c) q[q.length - 1][1] += k; else q.push([c, k]);
  }
  raw.q = q;
  if (p.hide) { // otazník má smysl jen u vozidla, které na začátku nemůže vyjet
    const stuck = raw.v.filter((_, i) => !(raw.z || []).flat().includes(i) && E.blocker(lv, lv.cars[i], () => true));
    if (stuck.length < p.hide) return null;
    for (let k = 0; k < p.hide; k++) stuck.splice(Math.floor(r() * stuck.length), 1)[0].push(1);
  }
  const full = E.load(raw), st = E.replay(full, sol);
  if (!st || !E.won(full, st)) { if (p.works) return null; /* poslední vozidlo ucpalo zastávku dřív, než se stání otevřelo */ throw Error('řešení nevychází'); }
  return { raw, sol, lv: full };
}
// Jak často vyhraje hráč, který jen posílá barvu prvního v řadě a nepřemýšlí dopředu?
function casual(lv, r, runs) {
  let w = 0;
  for (let i = 0; i < runs; i++) {
    const st = E.start(lv);
    while (!E.won(lv, st) && !E.lost(lv, st)) {
      const m = movable(lv, st.gone), f = m.filter(v => v.c === lv.queue[st.qi]);
      E.send(lv, st, pick(r, f.length ? f : m).id);
    }
    w += E.won(lv, st);
  }
  return w / runs;
}
// Od levelu 51 náhodný hráč skoro nikdy nevyhraje, měří se proto hráč, který myslí několik tahů dopředu.
// Zámek je pro něj totéž co vozidlo v cestě, takže stačí bitová maska.
function prep(lv) {
  const at = new Map(), path = [], need = []; for (const o of lv.cars) for (const [x, y] of E.cells(o)) at.set(y * 100 + x, o.id);
  for (const v of lv.cars) {
    const cs = E.cells(v); let [x, y] = v.d < 2 ? cs[cs.length - 1] : cs[0], m = 0, n = 0;
    while (x += E.DX[v.d], y += E.DY[v.d], x >= 0 && y >= 0 && x < lv.w && y < lv.h) {
      if (at.has(y * 100 + x)) m |= 1 << at.get(y * 100 + x);
      for (const k of lv.cones) if (k[0] === x && k[1] === y) n = Math.max(n, k[2]);
    }
    for (const [id, key] of lv.locks) if (id === v.id) m |= 1 << key;
    path.push(m); need.push(n);
  }
  return { lv, path, need, q: lv.queue, col: lv.cars.map(v => v.c), cap: lv.cars.map(v => v.cap) };
}
function after(f, s, i) {
  const stops = [...s.stops.map(a => [...a]), [i, 0]]; let qi = s.qi;
  for (let k; qi < f.q.length && (k = stops.findIndex(a => f.col[a[0]] === f.q[qi])) >= 0; qi++) if (++stops[k][1] === f.cap[stops[k][0]]) stops.splice(k, 1);
  return { gone: s.gone | 1 << i, sent: s.sent + 1, stops, qi };
}
const free = (f, s) => f.col.map((_, i) => i).filter(i => !(s.gone >> i & 1) && !(f.path[i] & ~s.gone) && s.sent >= f.need[i]);
const stuck = (f, s) => s.stops.length >= E.room(f.lv, s.sent);
const alive = (f, s, d) => s.qi === f.q.length || !stuck(f, s) && (!d || free(f, s).some(i => alive(f, after(f, s, i), d - 1)));
function thinker(f, r, depth, runs) {
  let w = 0;
  for (let k = 0; k < runs; k++) {
    let s = { gone: 0, sent: 0, stops: [], qi: 0 };
    while (s.qi < f.q.length && !stuck(f, s)) {
      const m = free(f, s), ok = m.filter(i => alive(f, after(f, s, i), depth - 1)), good = (ok.length ? ok : m).filter(i => f.col[i] === f.q[s.qi]);
      s = after(f, s, pick(r, good.length ? good : ok.length ? ok : m));
    }
    w += s.qi === f.q.length;
  }
  return w / runs;
}
const skill = (f, r, runs) => (thinker(f, r, 2, runs) + thinker(f, r, 3, runs)) / 2;

// Vlny po deseti: první level představí novinku, třetina a konec přitvrdí, po těžkých levelech přijde oddech.
const RISE = [0, .3, .5, .7, .2, .5, .75, .9, .35, 1];
function wave(i) {
  const w = Math.floor((i - 51) / 10), k = (i - 51) % 10, t = RISE[k], easy = .85 - .1 * w, hard = [.16, .11, .07, .045, .02][w];
  const p = { w: w < 1 ? 7 : 8, h: w < 3 ? 8 : 9, n: 12 + Math.round(w * 1.25 + t * 3), c: w < 2 ? 5 : 6, types: [0, 1, 1, 2, 3, 4], mix: .6 + .3 * t, tight: 4 + Math.round(6 * t),
    s: w === 0 ? k % 5 === 4 ? 4 : 3 : w < 3 ? k % 3 === 1 ? 3 : 4 : 4,
    cones: k ? [k % 2 * 2, k % 3 === 2 ? 2 : 0, k % 2 ? 2 : 0, k % 3 === 1 ? 2 : 0, 2 + k % 2][w] : 0,
    hide: k ? [k % 2 ? 0 : 3, k % 3 === 1 ? 3 : 0, k % 2 ? 0 : 4, k % 3 === 2 ? 4 : 0, 3 + k % 3][w] : 0,
    locks: w === 1 ? k < 3 ? 1 : 2 : w === 2 ? k % 3 === 2 ? 1 : 0 : w === 3 ? k > 3 && k % 3 === 0 ? 1 : 0 : w === 4 ? 1 + k % 2 : 0,
    works: w === 3 ? 4 + Math.round(5 * t) : w === 4 && k % 3 !== 1 ? 5 + Math.round(4 * t) : 0 };
  const want = easy * Math.pow(hard / easy, t), lo = want * .75, hi = want * 1.3;
  for (let s = 1; s < 200000; s++) {
    const g = make(p, i * 1000000 + s); if (!g) continue;
    const f = prep(g.lv); let rate = skill(f, rng(s), 24); if (rate < lo - .12 || rate > hi + .12) continue;
    rate = skill(f, rng(s + 7), 400); if (rate >= lo && rate <= hi) return { raw: g.raw, rate, sol: g.sol };
  }
  throw Error('level ' + i);
}
function level(i) {
  if (i > 50) return wave(i);
  // Od levelu 31 přibývají kužely, od 35 otazníky a od 39 obojí. Obtížnost tam začíná znovu mírněji.
  const f = i <= 30 ? (i - 2) / 28 : .35 + .65 * (i - 31) / 19, z = i - 31;
  const p = i > 30 ? { w: 7, h: i < 39 ? 7 : 8, n: 9 + Math.floor(z / 4), c: 4, s: i % 5 === 0 ? 4 : 3, types: [0, 1, 1, 2, 3, 4],
    cones: i < 35 ? 2 + Math.floor(z / 2) : i < 39 ? 0 : 2 + z % 3, hide: i < 35 ? 0 : i < 39 ? i - 33 : 3 + Math.floor((i - 39) / 3) }
    : i <= 4 ? { w: 5, h: 5, n: 2 + i, c: Math.min(4, i), s: 3, types: [0, 1, 2, 3] }
    : i <= 10 ? { w: 6, h: 6, n: 4 + Math.floor(i / 2), c: 4, s: 3, types: [0, 1, 2, 3, 4] }
    : i <= 20 ? { w: 7, h: 7, n: 9 + Math.floor((i - 10) / 3), c: 4, s: i % 5 === 0 ? 4 : 3, types: [0, 1, 1, 2, 3, 4] }
    : { w: 7, h: 8, n: 12 + Math.floor((i - 20) / 3), c: 4, s: i % 3 === 0 ? 4 : 3, types: [0, 0, 1, 1, 2, 3, 4] };
  p.mix = .45 + .45 * f; p.tight = 2 + Math.round(8 * f);
  const want = .85 * Math.pow(1 - f, 1.6) + .02, lo = want * .7, hi = want * 1.35 + .01;
  let ok = null;
  for (let s = 1; s < 60000 && !ok; s++) {
    const g = make(p, i * 100000 + s); if (!g) continue;
    let rate = casual(g.lv, rng(s), 60); if (rate < lo * .6 || rate > hi * 1.4) continue;
    rate = casual(g.lv, rng(s + 7), 600); if (rate >= lo && rate <= hi) ok = { ...g, rate };
  }
  if (!ok) throw Error('level ' + i);
  return { raw: ok.raw, rate: ok.rate, sol: ok.sol };
}
// Levely na sobě nezávisí, počítají se souběžně.
if (!isMainThread) parentPort.on('message', i => parentPort.postMessage({ i, ...level(i) }));
else {
  const from = Math.max(2, +process.argv[2] || 2), to = +process.argv[3] || 100, whole = process.argv.length < 3;
  const out = whole ? [{ w: 5, h: 5, s: 3, v: [[4, 1, 1, 0, 3], [0, 0, 3, 2, 3]], q: [[1, 6], [0, 2], [1, 4]] }] : require('../levels.js'); // level 1 je přesně příklad ze zadání
  const sols = whole ? [[0, 1]] : require('./solutions.json'), rates = [];
  const todo = Array.from({ length: to - from + 1 }, (_, k) => to - k); let left = todo.length; // nejtěžší první
  for (let n = Math.min(os.availableParallelism(), todo.length); n--;) {
    const w = new Worker(__filename), next = () => todo.length ? w.postMessage(todo.shift()) : w.terminate();
    w.on('error', e => { throw e; });
    w.on('message', ({ i, raw, rate, sol }) => { out[i - 1] = raw; sols[i - 1] = sol; rates[i - 1] = rate; next(); if (!--left) save(); });
    next();
  }
  function save() {
    fs.writeFileSync(path.join(__dirname, '../levels.js'), '// Vytvořeno skriptem tools/generate.js. Formát popisuje engine.js.\nvar LEVELS = [\n' + out.map(l => JSON.stringify(l)).join(',\n') + '\n];\nif (typeof module !== "undefined") module.exports = LEVELS;\n');
    fs.writeFileSync(path.join(__dirname, 'solutions.json'), JSON.stringify(sols));
    out.forEach((l, i) => rates[i] === undefined || console.log(i + 1, 'vozidel', l.v.length, 'barev', new Set(l.v.map(v => v[1])).size, 'kuželů', (l.k || []).length, 'otazníků', l.v.filter(v => v[5]).length, 'zámků', (l.z || []).length, 'oprava', (l.o || []).length, 'lidí', l.q.reduce((a, b) => a + b[1], 0), 'stání', l.s, i < 50 ? 'výhra bez přemýšlení' : 'výhra s přemýšlením 2 až 3 tahy dopředu', rates[i].toFixed(2)));
  }
}
