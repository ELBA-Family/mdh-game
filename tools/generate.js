// node tools/generate.js  → zapíše levels.js. Každý level má ověřené řešení.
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
  // Fronta vznikne tak, že parkoviště jednou „odehrajeme“ v náhodném pořadí.
  const lv = E.load(raw), gone = new Set(), act = [], sol = [], q = [];
  while (gone.size < p.n || act.length) {
    const can = movable(lv, gone).filter(v => act.length < p.s && (act.every(a => a.v.c !== v.c) || r() < .15));
    if (can.length && (!act.length || r() < p.mix)) { const v = pick(r, can); gone.add(v.id); sol.push(v.id); act.push({ v, left: v.cap }); continue; }
    if (!act.length) { const v = pick(r, movable(lv, gone)); if (!v) return null; /* kužel nejde uvolnit */ gone.add(v.id); sol.push(v.id); act.push({ v, left: v.cap }); continue; }
    const c = pick(r, act).v.c, a = act.find(a => a.v.c === c);
    let k = Math.min(a.left, 1 + Math.floor(r() * 5)); if (a.left - k === 1) k++;
    a.left -= k; if (!a.left) act.splice(act.indexOf(a), 1);
    if (q.length && q[q.length - 1][0] === c) q[q.length - 1][1] += k; else q.push([c, k]);
  }
  raw.q = q;
  if (p.hide) { // otazník má smysl jen u vozidla, které na začátku nemůže vyjet
    const stuck = raw.v.filter((_, i) => E.blocker(lv, lv.cars[i], () => true));
    if (stuck.length < p.hide) return null;
    for (let k = 0; k < p.hide; k++) stuck.splice(Math.floor(r() * stuck.length), 1)[0].push(1);
  }
  const full = E.load(raw), st = E.replay(full, sol);
  if (!st || !E.won(full, st)) throw Error('řešení nevychází');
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
function level(i) {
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
  const out = [
    { w: 5, h: 5, s: 3, v: [[4, 1, 1, 0, 3], [0, 0, 3, 2, 3]], q: [[1, 6], [0, 2], [1, 4]] }, // přesně příklad ze zadání
  ];
  const info = [{ rate: 1, sol: [0, 1] }];
  const todo = Array.from({ length: 49 }, (_, k) => 50 - k); let left = todo.length; // nejtěžší první
  for (let n = Math.min(os.availableParallelism(), todo.length); n--;) {
    const w = new Worker(__filename), next = () => todo.length ? w.postMessage(todo.shift()) : w.terminate();
    w.on('error', e => { throw e; });
    w.on('message', ({ i, raw, rate, sol }) => { out[i - 1] = raw; info[i - 1] = { rate, sol }; next(); if (!--left) save(); });
    next();
  }
  function save() {
    fs.writeFileSync(path.join(__dirname, '../levels.js'), '// Vytvořeno skriptem tools/generate.js. Formát popisuje engine.js.\nvar LEVELS = [\n' + out.map(l => JSON.stringify(l)).join(',\n') + '\n];\nif (typeof module !== "undefined") module.exports = LEVELS;\n');
    fs.writeFileSync(path.join(__dirname, 'solutions.json'), JSON.stringify(info.map(x => x.sol)));
    out.forEach((l, i) => console.log(i + 1, 'vozidel', l.v.length, 'kuželů', (l.k || []).length, 'otazníků', l.v.filter(v => v[5]).length, 'lidí', l.q.reduce((a, b) => a + b[1], 0), 'stání', l.s, 'výhra bez přemýšlení', info[i].rate.toFixed(2)));
  }
}
