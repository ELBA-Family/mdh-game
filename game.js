{
const $ = id => document.getElementById(id), E = Engine, cv = $('view'), g = cv.getContext('2d'), bg = document.createElement('canvas');
const SAVE = 'hra-mhd-1' + (location.pathname.includes('/test/') ? '-test' : ''), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEADX = [18, 26], PER = 15, SEE = 43; // fronta: 15 lidí v řadě do hada, vidět je prvních 43
let save = { level: 0, moves: [], undos: 0, bay: 0, extra: 0, spent: 0, done: [], stars: {}, mute: false, seen: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE) || '{}') }; } catch {}
if (!LEVELS[save.level]) save.level = 0;
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch {} };

let lv, cars, fade = [], stops, qi, shift, walkers, bits, over, tick, cell, gx, gy, scale = 1, ox = 0, oy = 0, last = 0, running = false, endTimer = 0;

/* ---------- zvuk ---------- */
let ac;
function beep(f, d = .09, type = 'triangle', v = .12, to = f, at = 0) {
  if (save.mute) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch {}
}

/* ---------- hvězdičky ---------- */
// Tři za výhru bez vrácení tahu, dvě za nejvýš dvě vrácení, jinak jedna. Nový pokus počítá vrácení od nuly.
const MIX = 3, BAY = 5; // ceny pomůcek
const aided = () => !!save.bay || save.moves.some(Array.isArray); // s pomůckou nejvýš dvě
const rate = undos => undos === 0 && !aided() ? 3 : undos <= 2 ? 2 : 1;
const best = i => save.stars[i] || (save.done.includes(i) ? 1 : 0); // výhry z doby před hvězdičkami mají jednu
// K utracení: nejlepší výsledky levelů, jedna za každou opakovanou výhru bez zlepšení, minus útrata.
const total = () => LEVELS.reduce((a, _, i) => a + best(i), 0), purse = () => Math.max(0, total() + save.extra - save.spent);
const count = n => `${n} ${n === 1 ? 'hvězdička' : n > 1 && n < 5 ? 'hvězdičky' : 'hvězdiček'}`;
const starRow = n => [1, 2, 3].map(k => `<svg viewBox="0 0 24 24" aria-hidden="true"${k <= n ? ' class="got"' : ''}><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>`).join('');

/* ---------- stav ---------- */
const slotX = i => W / lv.slots * (i + .5) - (lv.slots > 4 ? 16 : 0), slotY = (BAY0 + BAY1) / 2, slotU = 29;
function setup() {
  clearTimeout(endTimer); $('dEnd').close();
  const load = () => { lv = E.load(LEVELS[save.level]); lv.slots += save.bay; };
  load(); let st = E.replay(lv, save.moves);
  if (!st || E.won(lv, st)) { fresh(); load(); st = E.start(lv); }
  cell = Math.min(LOT.w / lv.w, LOT.h / lv.h, 52);
  gx = LOT.x + (LOT.w - lv.w * cell) / 2; gy = LOT.y + (LOT.h - lv.h * cell) / 2;
  cars = lv.cars.map(v => {
    const n = v.len / 2, h = v.d % 2;
    return { ...v, x: gx + (v.x + (h ? .5 : n)) * cell, y: gy + (v.y + (h ? n : .5)) * cell, cx: v.x, cy: v.y, a: v.d * Math.PI / 2, u: cell, state: 'park', fill: 0, sit: 0, bump: null, wig: 0, hide: v.mystery && !known.has(v.id) };
  });
  for (const id of st.gone) cars[id].state = 'gone';
  stops = []; // v pořadí vyslání
  const open = [...Array(lv.slots).keys()].filter(i => !E.closed(lv, i, st.gone.size));
  st.stops.forEach((s, k) => { const i = open[k]; Object.assign(cars[s.id], { state: 'wait', slot: i, fill: s.fill, sit: s.fill, x: slotX(i), y: slotY, a: -Math.PI / 2, u: slotU }); stops.push(cars[s.id]); });
  qi = st.qi; shift = 0; walkers = []; bits = []; fade = lv.cones.map(k => sent() < k[2] ? 1 : 0); over = ''; tick = 0;
  if (save.moves.some(Array.isArray)) for (const c of cars) c.hide = false; // zamíchání odkryje otazníky
  reveal();
  $('pick').textContent = `Level ${save.level + 1}`;
  say(save.level === 0 && !save.moves.length ? 'Klepni na modrý autobus.' : '');
  if (!save.moves.length && NEWS[save.level]) say(NEWS[save.level], 5000);
  layout(); buttons(); keep();
  if (E.lost(lv, st)) finish('lost');
}
const parked = o => cars[o.id].state === 'park';
const NEWS = { 30: 'Kužel zmizí, až z parkoviště vyjede tolik vozidel, kolik je na něm napsáno.', 34: 'Otazník ukáže barvu, až bude mít vozidlo volnou cestu.',
  50: 'Přibyla pátá barva: fialová.', 60: 'Zamčené vozidlo vyjede, až pošleš to s klíčem.', 70: 'Přibyla šestá barva: růžová.', 80: 'Stání v opravě se otevře, až z parkoviště vyjede tolik vozidel, kolik je na něm napsáno.', 90: 'Poslední vlna: teď se potká úplně všechno.' };
// Vlny: od kterého levelu začínají a jak se jmenují ve výběru.
const WAVES = [[0, 'Parkoviště'], [30, 'Kužely a otazníky'], [50, 'Pátá barva'], [60, 'Zámky a klíče'], [70, 'Šestá barva'], [80, 'Stání v opravě'], [90, 'Všechno dohromady']];
const lockOf = id => lv.locks.findIndex(l => l[0] === id && cars[l[1]].state === 'park');
function tagOf(id) { // zámek nebo klíč na vozidle, po vyslání klíče obojí zmizí
  const k = lv.locks.findIndex(l => l.includes(id) && cars[l[1]].state === 'park');
  return k < 0 ? undefined : { key: lv.locks[k][1] === id, pair: k };
}
const sent = () => cars.filter(c => c.state !== 'park').length;
function coneSays(v, gap) {
  const cs = E.cells(v), [x, y] = v.d < 2 ? cs[v.len - 1] : cs[0], k = lv.cones.find(k => k[0] === x + E.DX[v.d] * (gap + 1) && k[1] === y + E.DY[v.d] * (gap + 1)), n = k[2] - sent();
  return `Kužel zmizí, až ${n === 1 ? 'vyjede ještě jedno vozidlo' : n < 5 ? `vyjedou ještě ${n} vozidla` : `vyjede ještě ${n} vozidel`}.`;
}
let known = new Set(); // odkryté otazníky, vrácení tahu je znovu neschová
function fresh() { save.moves = []; save.undos = 0; save.bay = 0; known = new Set(); }
function reveal() { // vrací, jestli se nějaký otazník právě odkryl
  let any = false;
  for (const c of cars) if (c.hide && (c.state !== 'park' || !E.blocker(lv, lv.cars[c.id], parked))) { c.hide = false; c.wig = .4; known.add(c.id); any = true; }
  return any;
}

function tap(id) {
  const c = cars[id];
  if (c.state !== 'park' || over) return;
  const v = lv.cars[id], b = E.blocker(lv, v, parked);
  if (b && b.id === -2) {
    const k = cars[b.key]; c.wig = k.wig = .4; beep(150, .14, 'square', .05, 110);
    say(`Je zamčené. Klíč veze ${COL[k.c].acc} vozidlo.`, 2200); wake(); return;
  }
  if (b) {
    const free = b.gap * cell + (v.len - BODY[v.t][0]) * cell * .5;
    c.bump = { t: 0, d: Math.max(5, free) }; if (b.id >= 0) cars[b.id].hit = .16; beep(150, .16, 'square', .06, 90, .1);
    say(b.id < 0 ? coneSays(v, b.gap) : 'V cestě stojí jiné vozidlo.', 1600); wake(); return;
  }
  const taken = new Set(stops.map(s => s.slot)); let slot = 0; while (taken.has(slot) || E.closed(lv, slot, sent())) slot++;
  if (slot >= lv.slots) { c.wig = .4; say('Všechna stání jsou obsazená.', 1600); beep(150, .14, 'square', .05, 110); wake(); return; }
  const room = E.room(lv, sent());
  save.moves.push(id); touch();
  c.state = 'drive'; c.slot = slot; c.path = route(c, slot); c.s = 0; c.u0 = c.u; stops.push(c); c.bump = null;
  beep(170, .3, 'sawtooth', .035, 330);
  for (const [locked, key] of lv.locks) if (key === id) { cars[locked].wig = .4; beep(880, .1, 'square', .04, 1320, .1); }
  if (reveal()) beep(700, .14, 'sine', .07, 1050, .15);
  say(save.level === 0 && save.moves.length === 1 && !aided() ? 'Teď pošli červené auto, ať uvolní cestu dalším modrým.' : '');
  if (E.room(lv, sent()) > room) { say('Stání je opravené.', 1800); beep(520, .14, 'triangle', .1, 780, .2); }
  buttons(); wake();
}

/* ---------- cesty ---------- */
function route(c, slot) {
  const sx = slotX(slot), p = [[c.x, c.y]], top = ROAD.t;
  if (c.d === 3) p.push([c.x, top]);
  else if (c.d === 1) { const side = (sx + c.x) / 2 < W / 2 ? ROAD.l : ROAD.r; p.push([c.x, ROAD.b], [side, ROAD.b], [side, top]); }
  else { const side = c.d ? ROAD.l : ROAD.r; p.push([side, c.y], [side, top]); }
  if (Math.abs(p[p.length - 1][0] - sx) < 12) p[p.length - 1] = [p[p.length - 1][0], top];
  p.push([sx, top], [sx, slotY]);
  return smooth(p);
}
function smooth(p) {
  const pts = [p[0]], add = (x, y) => pts.push([x, y]);
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (la < 1 || lc < 1) continue;
    const r = Math.min(24, la / 2, lc / 2), s = [b[0] + (a[0] - b[0]) * r / la, b[1] + (a[1] - b[1]) * r / la], e = [b[0] + (c[0] - b[0]) * r / lc, b[1] + (c[1] - b[1]) * r / lc];
    for (let k = 0; k <= 8; k++) { const t = k / 8, q = 1 - t; add(q * q * s[0] + 2 * q * t * b[0] + t * t * e[0], q * q * s[1] + 2 * q * t * b[1] + t * t * e[1]); }
  }
  add(...p[p.length - 1]);
  const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, d, len: d[d.length - 1] };
}
function at(path, s) {
  s = Math.max(0, Math.min(path.len, s)); let i = 1; while (i < path.d.length - 1 && path.d[i] < s) i++;
  const w = path.d[i] - path.d[i - 1] || 1, t = (s - path.d[i - 1]) / w, a = path.pts[i - 1], b = path.pts[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
function follow(c) {
  const k = c.path, half = Math.min(BODY[c.t][0] * c.u * .3, 26), [x, y] = at(k, c.s), f = at(k, c.s + half), r = at(k, c.s - half);
  c.x = x; c.y = y; c.a = Math.atan2(f[1] - r[1], f[0] - r[0]);
}
function manAt(i) { // místo ve frontě, i může být i desetinné
  const spot = n => { const row = Math.floor(n / PER), k = n % PER; return [HEADX[0] + (row % 2 ? PER - 1 - k : k) * HEADX[1], 104 - row * 28]; };
  const a = Math.floor(i), p = spot(a), q = spot(a + 1), t = i - a;
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}

/* ---------- běh hry ---------- */
function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(.04, (now - last) / 1000) * (calm ? 8 : 1); last = now;
  const busy = step(dt); render();
  if (busy) requestAnimationFrame(frame); else running = false;
}
function step(dt) {
  let busy = false;
  for (const c of cars) {
    if (c.bump) { c.bump.t += dt * 4.5; if (c.bump.t >= 1) c.bump = null; busy = true; }
    if (c.hit > 0) { c.hit -= dt; if (c.hit <= 0) { c.hit = 0; c.wig = .3; } busy = true; }
    if (c.wig > 0) { c.wig = Math.max(0, c.wig - dt); busy = true; }
    if (c.from) { c.from.t += dt * 2.2; if (c.from.t >= 1) c.from = null; busy = true; }
    if (c.state === 'drive') {
      busy = true; const left = c.path.len - c.s; c.s += dt * Math.min(780, 200 + c.s * 5, 130 + left * 7);
      c.u = c.u0 + (slotU - c.u0) * Math.min(1, c.s / c.path.len); follow(c);
      if (c.s >= c.path.len - .5) { c.state = 'wait'; c.x = slotX(c.slot); c.y = slotY; c.a = -Math.PI / 2; c.u = slotU; }
    } else if (c.state === 'leave') {
      busy = true; c.s += dt * Math.min(800, 160 + c.s * 5); follow(c); if (c.s >= c.path.len) c.state = 'gone';
    }
  }
  const out = sent();
  fade = lv.cones.map(([, , n], i) => out < n ? 1 : Math.max(0, (fade[i] || 0) - dt * 4)); if (fade.some((f, i) => f > 0 && out >= lv.cones[i][2])) busy = true;
  if (shift > 0) { shift = Math.max(0, shift - dt * (6 + shift * 7)); busy = true; }
  tick -= dt;
  if (tick <= 0 && qi < lv.queue.length) {
    // Stejné pravidlo jako v engine.js: přednost má dříve vyslané vozidlo, i když ještě přijíždí.
    const c = stops.find(s => s.fill < s.cap && s.c === lv.queue[qi]);
    if (c && c.state === 'wait') {
      const [x, y] = manAt(Math.min(shift, 3)); walkers.push({ c, n: qi, x, y, t: 0 });
      c.fill++; qi++; shift++; tick = .085; beep(420 + c.fill * 45, .07, 'sine', .07); busy = true;
    }
  }
  for (const w of walkers) { w.t += dt * 3.2; if (w.t >= 1) { w.c.sit++; if (w.c.sit === w.c.cap) depart(w.c); } busy = true; }
  walkers = walkers.filter(w => w.t < 1);
  for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 420 * dt; } bits = bits.filter(b => b.t > 0); if (bits.length) busy = true;
  if (!over && !walkers.length && !stops.some(s => s.state === 'drive') && !cars.some(c => c.state === 'leave')) {
    if (qi === lv.queue.length) finish('won');
    else if (stops.length >= E.room(lv, sent()) && !stops.some(s => s.c === lv.queue[qi])) finish('lost');
    if (over) busy = true;
  }
  return busy || (qi < lv.queue.length && stops.some(s => s.fill < s.cap && s.c === lv.queue[qi]));
}
function depart(c) {
  stops.splice(stops.indexOf(c), 1); c.state = 'leave'; c.s = 0;
  c.path = smooth([[c.x, c.y], [c.x, LANE], [Math.max(W, (cv.clientWidth - ox) / scale) + 90, LANE]]);
  beep(520, .11, 'square', .05); beep(660, .16, 'square', .05, 660, .12);
}
function finish(how) {
  over = how;
  const left = lv.queue.length - qi, next = save.level + 1;
  if (how === 'won') {
    const got = rate(save.undos), before = best(save.level);
    if (!save.done.includes(save.level)) save.done.push(save.level);
    if (got <= before) save.extra++;
    save.stars[save.level] = Math.max(got, before);
    $('endS').innerHTML = starRow(got); $('endS').setAttribute('aria-label', `${count(got)} ze 3`);
    [523, 659, 784, 1047].forEach((f, i) => beep(f, .2, 'triangle', .12, f, i * .1));
    if (!calm) for (let i = 0; i < 90; i++) bits.push({ x: 200 + (Math.random() - .5) * 240, y: 330, vx: (Math.random() - .5) * 420, vy: -260 - Math.random() * 330, t: 1.1 + Math.random() * .6, c: i % 6, r: Math.random() * 3 });
    $('endT').textContent = 'Všichni jsou odvezeni';
    $('endP').textContent = next < LEVELS.length ? `Level ${next} máš hotový.` : 'Dohrál jsi poslední level. Gratuluji!';
    if (before > got) $('endP').textContent += ` Tvůj nejlepší výsledek tady zůstává ${count(before)}.`;
    else if (got < 3) $('endP').textContent += ' Tři hvězdičky získáš, když nevrátíš žádný tah a nepoužiješ pomůcku.';
    $('endA').textContent = 'Hrát znovu'; $('endA').onclick = restart;
    $('endB').textContent = next < LEVELS.length ? 'Další level' : 'Vybrat level';
    $('endB').onclick = () => next < LEVELS.length ? go(next) : ($('dEnd').close(), openLevels());
    say('');
  } else {
    beep(260, .3, 'sawtooth', .06, 110);
    $('endT').textContent = 'Zastávka je ucpaná';
    $('endP').textContent = `První v řadě potřebuje ${COL[lv.queue[qi]].acc} vozidlo, ale všechna stání jsou obsazená. Ve frontě zbývá lidí: ${left}.`;
    $('endA').textContent = 'Začít znovu'; $('endA').onclick = restart;
    $('endB').textContent = 'Vrátit tah'; $('endB').onclick = undo;
  }
  $('endC').hidden = how === 'won' || save.bay > 0 || purse() < BAY;
  $('endS').hidden = how !== 'won';
  keep(); buttons(); if (how === 'won') { touch(); Account.sync(); }
  endTimer = setTimeout(() => { if (!$('dEnd').open) $('dEnd').showModal(); }, how === 'won' ? 900 : 700);
}
function undo() { if (over === 'won' || !save.moves.length) return; 
  const had = rate(save.undos); if (Array.isArray(save.moves.pop())) save.spent -= MIX; save.undos++; touch(); setup(); wake();
  const now = rate(save.undos); if (now < had) say(`Za tenhle pokus teď můžeš získat nejvýš ${now === 2 ? 'dvě hvězdičky' : 'jednu hvězdičku'}.`, 2600);
}
function restart() { fresh(); touch(); setup(); wake(); }
function go(i) { save.level = i; fresh(); touch(); setup(); wake(); }

/* ---------- pomůcky ---------- */
function addBay() {
  if (over === 'won' || save.bay || purse() < BAY) return;
  save.bay = 1; save.spent += BAY; touch(); $('dAids').close(); setup();
  beep(440, .12); beep(660, .18, 'triangle', .12, 660, .12); say('Máš jedno stání navíc.', 2200); wake();
}
function mix() {
  if (over || purse() < MIX) return;
  const now = E.load(LEVELS[save.level]); now.slots += save.bay;
  const m = E.shuffle(now, E.replay(now, save.moves));
  if (!m) { $('aidP').textContent = 'Zamíchání by teď nepomohlo, tak ti hvězdičky zůstaly. Zkus stání navíc nebo vrať tah.'; return; }
  const old = cars.map(c => ({ x: c.x, y: c.y, a: c.a, t: 0 }));
  save.moves.push(m); save.spent += MIX; touch(); $('dAids').close(); setup();
  for (const c of cars) if (c.state === 'park') { c.from = old[c.id]; c.from.a = c.a + Math.atan2(Math.sin(c.from.a - c.a), Math.cos(c.from.a - c.a)); }
  beep(240, .4, 'sawtooth', .04, 520); say('Vozidla stojí jinak a level jde dohrát.', 2200); wake();
}
function openAids() {
  const have = purse(), set = (id, price, off) => { $(id).disabled = !!off || have < price; $(id + 'N').textContent = off || (have < price ? `Chybí ti ${count(price - have)}.` : ''); };
  $('aidP').textContent = `K utracení máš ${have === 1 ? 'jednu hvězdičku' : count(have)}.`;
  set('mix', MIX, over === 'won' ? 'Level už máš hotový.' : over ? 'Teď pomůže jen stání navíc.' : '');
  set('bay', BAY, over === 'won' ? 'Level už máš hotový.' : save.bay ? 'V tomhle pokusu už ho máš.' : '');
  $('dAids').showModal();
}

/* ---------- vykreslení ---------- */
function layout() {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(3, devicePixelRatio || 1); if (!w || !h) return;
  for (const c of [cv, bg]) { c.width = w * dpr; c.height = h * dpr; }
  scale = Math.min((w - 8) / W, (h - 6) / H, 1.5); ox = (w - W * scale) / 2; oy = Math.max(0, Math.min((h - H * scale) / 2, 60));
  const b = bg.getContext('2d'); b.setTransform(dpr * scale, 0, 0, dpr * scale, ox * dpr, oy * dpr);
  drawCity(b, lv, cell, gx, gy, -ox / scale, (w - ox) / scale, -oy / scale, (h - oy) / scale);
  g.setTransform(dpr * scale, 0, 0, dpr * scale, ox * dpr, oy * dpr);
  $('msg').style.top = oy + (ROAD.t - 19) * scale + 'px';
  render();
}
function render() {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.restore();
  // pruh celé fronty
  const n = lv.queue.length, rest = n - qi, x0 = 12, full = W - 24;
  g.fillStyle = '#23264a'; rr(g, x0 - 3, 5, full + 6, 23, 8); g.fill();
  g.save(); rr(g, x0, 8, full, 17, 5); g.clip();
  g.font = '800 13px Overpass,"Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = qi, x = x0; i < n;) {
    let j = i; while (j < n && lv.queue[j] === lv.queue[i]) j++;
    const w = (j - i) * full / n, c = lv.queue[i];
    g.fillStyle = COL[c].base; g.fillRect(x, 8, w - 1.2, 17);
    if (w > (j - i > 9 ? 17 : 9.5)) { g.fillStyle = inkOn(c); g.fillText(j - i, x + w / 2 - .5, 17.6); }
    x += w; i = j;
  }
  g.restore();
  // lidé ve frontě, zadní řada první
  for (let k = Math.min(rest, SEE) - 1; k >= 0; k--) { const p = manAt(Math.min(k + shift, PER * 3 - 1)); drawMan(g, lv.queue[qi + k], p[0], p[1], .92, qi + k); }
  if (rest > SEE) {
    const s = `+${rest - SEE}`; g.fillStyle = '#23264a'; rr(g, 352, 34, 40, 21, 10); g.fill();
    g.fillStyle = '#fff'; g.font = '800 14px Overpass,"Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 372, 45.5);
  }
  const out = sent();
  for (const [i, n] of lv.works) if (out < n) drawWorks(g, W / lv.slots * (i + .5), W / lv.slots, n - out);
  lv.cones.forEach(([x, y, n], i) => { // zmizelý kužel se ještě chvíli zmenšuje
    if (out >= n && !(fade[i] > 0)) return;
    drawCone(g, gx + (x + .5) * cell, gy + (y + .5) * cell, cell * (out < n ? 1 : fade[i]), Math.max(0, n - out));
  });
  for (const c of cars) if (c.state === 'park') {
    let { x, y } = c, a = c.a;
    if (c.bump) { const t = c.bump.t, f = (t < .45 ? t / .45 : (1 - t) / .55) * c.bump.d; x += E.DX[c.d] * f; y += E.DY[c.d] * f; }
    if (c.wig > 0) a += Math.sin(c.wig * 42) * .07 * Math.min(1, c.wig * 5);
    if (c.from) { const q = (1 - c.from.t) ** 3; x += (c.from.x - x) * q; y += (c.from.y - y) * q; a += (c.from.a - a) * q; }
    drawCar(g, c.t, c.hide ? HIDE : c.c, x, y, a, c.u, { tag: tagOf(c.id) });
  }
  for (const c of cars) if (c.state === 'wait') {
    drawCar(g, c.t, c.c, c.x, c.y, c.a, c.u, { fill: c.sit });
    const s = `${c.sit}/${c.cap}`, bx = c.x + 33; g.font = '800 14px Overpass,"Trebuchet MS",sans-serif';
    g.fillStyle = '#fff'; rr(g, bx - 18, slotY - 11, 37, 22, 8); g.fill(); g.fillStyle = '#23264a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, bx + .5, slotY + 1.5);
  }
  for (const c of cars) if (c.state === 'drive' || c.state === 'leave') drawCar(g, c.t, c.c, c.x, c.y, c.a, c.u, { fill: c.sit });
  for (const w of walkers) { const t = w.t, ty = w.c.y - BODY[w.c.t][0] * slotU * .3; drawMan(g, w.c.c, w.x + (w.c.x - w.x) * t, w.y + (ty - w.y) * t - Math.sin(t * 3.14) * 9, .92 * (1 - .4 * t), w.n); }
  for (const b of bits) { g.save(); g.translate(b.x, b.y); g.rotate(b.r + b.t * 7); g.globalAlpha = Math.min(1, b.t * 3); g.fillStyle = COL[b.c].base; g.fillRect(-4, -2.5, 8, 5); g.restore(); }
  if (save.level === 0 && !over && !aided()) { // ukazatel v prvním levelu
    const c = cars[save.moves.length]; if (c && c.state === 'park') { g.strokeStyle = '#fff'; g.lineWidth = 3.5; const l = c.len * cell / 2 + 3, b = cell / 2 + 3; rr(g, c.x - b, c.y - l, b * 2, l * 2, 12); g.stroke(); }
  }
}
const FACE = ['doprava', 'dolů', 'doleva', 'nahoru'];
function buttons() { // průhledná tlačítka nad vozidly: klepnutí, klávesnice i čtečka
  const box = $('cars');
  if (box.children.length !== cars.length || box.dataset.lv !== String(save.level)) { box.dataset.lv = save.level; box.innerHTML = cars.map(c => `<button data-id="${c.id}"></button>`).join(''); }
  for (const c of cars) {
    const b = box.children[c.id], h = c.d % 2, v = lv.cars[c.id];
    b.hidden = c.state !== 'park'; if (b.hidden) continue;
    b.setAttribute('aria-label', `${E.TYPES[c.t].name}, ${c.hide ? 'neznámá barva' : `${COL[c.c].name}, ${c.cap} míst`}, směr ${FACE[c.d]}${tagOf(c.id)?.key ? ', veze klíč' : lockOf(c.id) >= 0 ? ', zamčené' : ''}`);
    Object.assign(b.style, { left: ox + (gx + v.x * cell) * scale + 'px', top: oy + (gy + v.y * cell) * scale + 'px', width: (h ? 1 : c.len) * cell * scale + 'px', height: (h ? c.len : 1) * cell * scale + 'px' });
  }
  $('purse').textContent = purse(); $('aids').setAttribute('aria-label', `Pomůcky, k utracení: ${count(purse())}`);
  $('undo').disabled = !save.moves.length || over === 'won'; $('again').disabled = !save.moves.length;
}
let msgT;
function say(t, ms) { clearTimeout(msgT); const m = $('msg'); if (t) m.textContent = t; m.classList.toggle('on', !!t); if (ms) msgT = setTimeout(() => m.classList.remove('on'), ms); }

/* ---------- ovládání ---------- */
function openLevels() {
  $('levels').innerHTML = LEVELS.map((_, i) => (w => w ? `<h3>${w[1]}</h3>` : '')(WAVES.find(w => w[0] === i)) + `<button data-i="${i}" class="${save.done.includes(i) ? 'done' : ''}" ${i === save.level ? 'aria-current="true" autofocus' : ''} aria-label="Level ${i + 1}${best(i) ? `, ${count(best(i))} ze 3` : ', zatím nevyhraný'}">${i + 1}<span class="stars">${starRow(best(i))}</span></button>`).join('');
  $('total').textContent = `Nasbíráno hvězdiček: ${total()} z ${LEVELS.length * 3}`;
  $('dLevels').showModal();
}
$('cars').addEventListener('click', e => { const b = e.target.closest('button'); if (b) tap(+b.dataset.id); });
$('levels').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('dLevels').close(); go(+b.dataset.i); } });
$('aids').onclick = openAids; $('mix').onclick = mix; $('bay').onclick = $('endC').onclick = addBay;
$('mixC').textContent = MIX; $('bayC').textContent = BAY; $('endC').textContent = `Stání navíc za ${BAY} hvězdiček`;
$('pick').onclick = openLevels; $('undo').onclick = undo; $('again').onclick = restart; $('help').onclick = () => $('dHelp').showModal();
const mute = () => { $('sound').querySelector('.on').style.display = save.mute ? 'none' : ''; $('sound').setAttribute('aria-pressed', !save.mute); };
$('sound').onclick = () => { save.mute = !save.mute; mute(); keep(); beep(600); };
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
$('dEnd').addEventListener('cancel', e => e.preventDefault());
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } });

$('kinds').innerHTML = E.TYPES.map(t => `<div><canvas width="330" height="102"></canvas><span>${t.name}</span><b>${t.cap} ${t.cap < 5 ? 'místa' : 'míst'}</b></div>`).join('');
const kinds = () => E.TYPES.forEach((t, i) => { const k = $('kinds').children[i].firstChild.getContext('2d'); k.setTransform(3, 0, 0, 3, 0, 0); k.clearRect(0, 0, 110, 34); drawCar(k, i, i % 4, 54, 16, 0, 27); });
/* ---------- účet ---------- */
// Čas poslední změny rozehrané hry. Na dalším zařízení se pokračuje v té novější.
function touch() { save.at = Math.max(Date.now(), (save.at || 0) + 1); keep(); Account.later(); }
// Zaplacené zamíchání jde ještě vrátit, dokud level neskončí. Do té doby se jeho cena k účtu neposílá.
const held = () => over === 'won' ? 0 : save.moves.filter(Array.isArray).length * MIX;
const stash = uid => `${SAVE}:${uid}`; // postup jiného účtu, který hrál ve stejném prohlížeči
const game = {
  progress: () => ({ stars: LEVELS.map((_, i) => best(i)).join(''), extra: save.extra, spent: Math.max(0, save.spent - held()) }),
  adopt(p) {
    LEVELS.forEach((_, i) => { const n = Math.max(best(i), +p.stars[i] || 0); if (!n) return; save.stars[i] = n; if (!save.done.includes(i)) save.done.push(i); });
    save.extra = Math.max(save.extra, p.extra); save.spent = Math.max(save.spent - held(), p.spent) + held(); keep(); buttons();
  },
  // Rozehraná hra. Po výhře se ukládá začátek dalšího levelu.
  current() {
    const won = over === 'won', { level, moves, undos, bay } = save;
    return { at: save.at || 0, game: JSON.stringify(won ? { level: Math.min(level + 1, LEVELS.length - 1), moves: [], undos: 0, bay: 0 } : { level, moves, undos, bay }) };
  },
  resume(r) {
    let n; try { n = JSON.parse(r.game); } catch { return; }
    if (!LEVELS[n.level] || !Array.isArray(n.moves)) return; // hra z novější verze, kterou tahle nezná
    const l = E.load(LEVELS[n.level]); l.slots += n.bay ? 1 : 0;
    const moves = E.replay(l, n.moves) ? n.moves : [], same = over !== 'won' && n.level === save.level && JSON.stringify(moves) === JSON.stringify(save.moves) && !!n.bay === !!save.bay;
    const paid = save.spent - held();
    Object.assign(save, { level: n.level, moves, undos: +n.undos || 0, bay: n.bay ? 1 : 0, at: r.at });
    if (same) { keep(); return; }
    over = ''; save.spent = paid + held(); known = new Set(); setup(); wake(); say('Pokračuješ tam, kde to na jiném zařízení skončilo.', 2600);
  },
  own(uid) { // postup bez účtu si vezme první přihlášený, postup jiného účtu se odloží stranou
    if (!save.owner) save.at = 0; // hra uložená u účtu má přednost před tou bez přihlášení
    if (save.owner && save.owner !== uid) {
      let mine = null;
      try { localStorage.setItem(stash(save.owner), JSON.stringify(save)); mine = JSON.parse(localStorage.getItem(stash(uid))); localStorage.removeItem(stash(uid)); } catch {}
      save = { level: 0, moves: [], undos: 0, bay: 0, extra: 0, spent: 0, done: [], stars: {}, at: 0, ...mine, owner: uid, online: true, seen: true, mute: save.mute };
      known = new Set(); setup(); wake();
    }
    save.owner = uid; keep();
  },
  disown(uid) { delete save.owner; save.online = false; keep(); try { localStorage.removeItem(stash(uid)); } catch {} },
  online(on) { save.online = on; keep(); }, wasOnline: () => save.online,
};

mute(); setup(); kinds();
const ro = new ResizeObserver(() => { layout(); buttons(); }); ro.observe($('stage'));
document.fonts?.ready.then(() => { render(); kinds(); });
if (!save.seen) { save.seen = true; keep(); $('dHelp').showModal(); }
wake(); Account.init(game);

/* ---------- nová verze ---------- */
// Verzi přidává k adresám skriptů tools/build-site.sh, při spuštění z disku chybí a nic se nehlídá.
// Stránka se stahuje mimo mezipaměť a tím se v ní rovnou obnoví, takže po klepnutí na Obnovit naběhne ta nová.
const version = html => html.match(/game\.js\?v=(\w+)/)?.[1], mine = version(document.currentScript.src);
let checked = 0;
async function check() {
  if (!mine || document.hidden || Date.now() - checked < 60e3) return;
  checked = Date.now();
  try {
    const r = await fetch(location.href, { cache: 'no-cache' }), now = r.ok && version(await r.text());
    if (now) $('fresh').hidden = now === mine;
  } catch {} // bez připojení se zkusí příště
}
$('reload').onclick = () => location.reload();
document.addEventListener('visibilitychange', check); addEventListener('pageshow', check); setInterval(check, 10 * 60e3); check();
}
