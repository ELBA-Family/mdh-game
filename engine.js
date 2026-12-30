// Pravidla hry bez grafiky. Používá je hra i generátor levelů.
(function (root) {
  const TYPES = [
    { name: 'Auto', cap: 2, cells: 2 },
    { name: 'Větší auto', cap: 4, cells: 2 },
    { name: 'Dodávka', cap: 6, cells: 3 },
    { name: 'Menší autobus', cap: 8, cells: 3 },
    { name: 'Velký autobus', cap: 10, cells: 4 },
  ];
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // směr: 0 vpravo, 1 dolů, 2 vlevo, 3 nahoru

  // Zápis levelu: { w, h, s: počet stání, v: [[typ, barva, x, y, směr, 1 = otazník]], q: [[barva, počet]], k: [[x, y, po kolika vyslaných vozidlech kužel zmizí]],
  // z: [[zamčené vozidlo, vozidlo s klíčem]], o: [[stání v opravě, po kolika vyslaných vozidlech se otevře]] }
  function load(raw) {
    const cars = raw.v.map(([t, c, x, y, d, m], id) => ({ id, t, c, x, y, d, mystery: !!m, cap: TYPES[t].cap, len: TYPES[t].cells }));
    const queue = raw.q.flatMap(([c, n]) => Array(n).fill(c));
    return { w: raw.w, h: raw.h, slots: raw.s, cars, queue, cones: raw.k || [], locks: raw.z || [], works: raw.o || [] };
  }
  function cells(v) {
    const out = [];
    for (let i = 0; i < v.len; i++) out.push(v.d % 2 ? [v.x, v.y + i] : [v.x + i, v.y]);
    return out;
  }
  const closed = (lv, i, sent) => lv.works.some(([slot, n]) => slot === i && sent < n);
  const room = (lv, sent) => lv.slots - lv.works.filter(([, n]) => sent < n).length; // kolik stání je otevřených
  // Co brání vyjet? Vrací { id, gap }, kužel má id -1, zámek id -2 a key, nebo null, když je cesta volná.
  function blocker(lv, v, parked) {
    const lock = lv.locks.find(([id, key]) => id === v.id && parked(lv.cars[key]));
    if (lock) return { id: -2, gap: 0, key: lock[1] };
    const sent = lv.cars.filter(o => !parked(o)).length, at = new Map();
    for (const [x, y, n] of lv.cones) if (sent < n) at.set(y * 100 + x, -1);
    for (const o of lv.cars) if (o !== v && parked(o)) for (const [x, y] of cells(o)) at.set(y * 100 + x, o.id);
    const cs = cells(v), front = v.d < 2 ? cs[cs.length - 1] : cs[0];
    let [x, y] = front;
    for (let gap = 0; ; gap++) {
      x += DX[v.d]; y += DY[v.d];
      if (x < 0 || y < 0 || x >= lv.w || y >= lv.h) return null;
      if (at.has(y * 100 + x)) return { id: at.get(y * 100 + x), gap };
    }
  }
  function start(lv) { return { gone: new Set(), stops: [], qi: 0 }; }
  // Lidé nastupují po jednom, vždy do dříve vyslaného vozidla své barvy.
  function settle(lv, st) {
    while (st.qi < lv.queue.length) {
      const s = st.stops.find(s => lv.cars[s.id].c === lv.queue[st.qi]);
      if (!s) break;
      s.fill++; st.qi++;
      if (s.fill === lv.cars[s.id].cap) st.stops.splice(st.stops.indexOf(s), 1);
    }
  }
  function send(lv, st, id) {
    if (st.gone.has(id) || st.stops.length >= room(lv, st.gone.size)) return false;
    if (blocker(lv, lv.cars[id], o => !st.gone.has(o.id))) return false;
    st.gone.add(id); st.stops.push({ id, fill: 0 }); settle(lv, st);
    return true;
  }
  const won = (lv, st) => st.qi === lv.queue.length;
  const lost = (lv, st) => !won(lv, st) && st.stops.length >= room(lv, st.gone.size);
  // Tah je číslo vozidla, nebo zamíchání: pole [[id, x, y, směr]]. Zamíchání přepíše polohy v lv.
  function replay(lv, moves) {
    const st = start(lv);
    for (const m of moves) if (Array.isArray(m)) place(lv, m); else if (!send(lv, st, m)) return null;
    return st;
  }
  function place(lv, mix) { for (const [id, x, y, d] of mix) Object.assign(lv.cars[id], { x, y, d }); }
  // V jakém pořadí poslat zbylá vozidla, kdyby si nepřekážela? Stačí posílat, až když první v řadě nemá kam nastoupit.
  // Napřed jde vozidlo jeho barvy, případně vozidlo s klíčem. Slepé stavy si pamatuje, aby je neprocházel znovu.
  function order(lv, st, bad = new Set()) {
    const s = { gone: new Set(st.gone), stops: st.stops.map(o => ({ ...o })), qi: st.qi };
    settle(lv, s);
    if (won(lv, s)) return [];
    if (s.stops.length >= room(lv, s.gone.size)) return null;
    const mark = [...s.gone].sort((a, b) => a - b) + '|' + s.stops.map(o => o.id + ':' + o.fill);
    if (bad.has(mark)) return null;
    const caps = new Set(), front = v => v.c === lv.queue[s.qi], locked = v => lv.locks.some(([id, key]) => id === v.id && !s.gone.has(key)), key = v => lv.locks.some(l => l[1] === v.id);
    const can = lv.cars.filter(v => !s.gone.has(v.id) && !locked(v) && (front(v) || key(v))).sort((a, b) => front(b) - front(a));
    for (const v of can) {
      if (!key(v)) { if (caps.has(v.cap)) continue; caps.add(v.cap); }
      const rest = order(lv, { gone: new Set(s.gone).add(v.id), stops: [...s.stops, { id: v.id, fill: 0 }], qi: s.qi }, bad);
      if (rest) return [v.id, ...rest];
    }
    bad.add(mark);
    return null;
  }
  // Nově rozestaví zbylá vozidla tak, aby šel level dohrát. Vrací tah pro replay, nebo null, když to nejde.
  function shuffle(lv, st, rnd = Math.random) {
    const ids = order(lv, st);
    if (!ids || !ids.length) return null;
    ids.reverse(); // poslední vozidlo se staví první, každé další musí mít volnou cestu kolem už postavených
    for (let k = 0; k < 300; k++) { // kužely bere jako pevné, i když později zmizí
      const used = new Set(lv.cones.map(([x, y]) => y * 100 + x)), mix = [];
      for (const id of ids) {
        const spots = [], len = lv.cars[id].len;
        for (let d = 0; d < 4; d++) for (let y = 0; y <= lv.h - (d % 2 ? len : 1); y++) for (let x = 0; x <= lv.w - (d % 2 ? 1 : len); x++) {
          const cs = cells({ x, y, d, len });
          let free = cs.every(([a, b]) => !used.has(b * 100 + a)), [a, b] = d < 2 ? cs[len - 1] : cs[0];
          while (free && (a += DX[d], b += DY[d], a >= 0 && b >= 0 && a < lv.w && b < lv.h)) free = !used.has(b * 100 + a);
          if (free) spots.push([id, x, y, d]);
        }
        if (!spots.length) break;
        const s = spots[Math.floor(rnd() * spots.length)]; mix.push(s);
        for (const [x, y] of cells({ x: s[1], y: s[2], d: s[3], len })) used.add(y * 100 + x);
      }
      if (mix.length === ids.length) return mix;
    }
    return null;
  }
  const api = { TYPES, DX, DY, load, cells, closed, room, blocker, start, send, won, lost, replay, order, shuffle };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
