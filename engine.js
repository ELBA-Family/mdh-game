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

  // Zápis levelu: { w, h, s: počet stání, v: [[typ, barva, x, y, směr]], q: [[barva, počet]] }
  function load(raw) {
    const cars = raw.v.map(([t, c, x, y, d], id) => ({ id, t, c, x, y, d, cap: TYPES[t].cap, len: TYPES[t].cells }));
    const queue = raw.q.flatMap(([c, n]) => Array(n).fill(c));
    return { w: raw.w, h: raw.h, slots: raw.s, cars, queue };
  }
  function cells(v) {
    const out = [];
    for (let i = 0; i < v.len; i++) out.push(v.d % 2 ? [v.x, v.y + i] : [v.x + i, v.y]);
    return out;
  }
  // Které vozidlo stojí v cestě ven? Vrací { id, gap } nebo null, když je cesta volná.
  function blocker(lv, v, parked) {
    const at = new Map();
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
    if (st.gone.has(id) || st.stops.length >= lv.slots) return false;
    if (blocker(lv, lv.cars[id], o => !st.gone.has(o.id))) return false;
    st.gone.add(id); st.stops.push({ id, fill: 0 }); settle(lv, st);
    return true;
  }
  const won = (lv, st) => st.qi === lv.queue.length;
  const lost = (lv, st) => !won(lv, st) && st.stops.length >= lv.slots;
  function replay(lv, moves) {
    const st = start(lv);
    for (const m of moves) if (!send(lv, st, m)) return null;
    return st;
  }
  const api = { TYPES, DX, DY, load, cells, blocker, start, send, won, lost, replay };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
