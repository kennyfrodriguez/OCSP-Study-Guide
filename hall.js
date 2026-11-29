/* The Learning Hall — one save for Rookery Range, Deep Dive, and Nightjar. */
(function () {
  'use strict';
  const KEY = 'learning-hall-v1';
  let mem = null;

  function seedRookery() {
    return {
      v: 1, xp: 1582, aw: {}, done: {}, fin: {}, pen: {}, flags: {}, badges: {},
      drillBest: 0, drillRuns: 0,
      stats: { cmds: 0, tabs: 0, man: [], root: 1, scope: 0 },
      cur: '4.4', mode: 'lesson', intel: {}, open: {},
      restore: '4.4'
    };
  }
  function seedMeta() {
    return { name: 'Rookery Range', xp: 1582, rank: 'Gentoo', cur: '4.4', lessons: 19, lessonTotal: 50 };
  }
  function legacy(key) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function hasProgress(s) {
    if (!s) return false;
    if ((s.xp || 0) > 0) return true;
    return !!(s.fin && Object.keys(s.fin).length);
  }
  function readLocal() {
    try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeLocal(hall) {
    mem = hall;
    try { localStorage.setItem(KEY, JSON.stringify(hall)); } catch (e) { /* private mode */ }
  }
  function newer(a, b) {
    if (!a) return b || null;
    if (!b) return a;
    return (b.updated || 0) >= (a.updated || 0) ? b : a;
  }
  function normalize(hall) {
    if (!hall || typeof hall !== 'object') hall = { v: 1, updated: 0, ranges: {}, meta: {} };
    if (!hall.ranges || typeof hall.ranges !== 'object') hall.ranges = {};
    if (!hall.meta || typeof hall.meta !== 'object') hall.meta = {};
    if (!hasProgress(hall.ranges.rookery)) {
      const old = legacy('rookery-range-v1');
      if (!hall.ranges.rookery && hasProgress(old)) hall.ranges.rookery = old;
      else if (!hall.ranges.rookery) {
        hall.ranges.rookery = seedRookery();
        hall.meta.rookery = seedMeta();
        if (!hall.updated) hall.updated = Date.now();
      }
    }
    if (!hall.ranges.dive) {
      const old = legacy('deep-dive-v1');
      if (hasProgress(old)) hall.ranges.dive = old;
    }
    if (!hall.ranges.nightjar) {
      const old = legacy('nightjar-range-v1');
      if (hasProgress(old)) hall.ranges.nightjar = old;
    }
    if (hall.ranges.rookery && !hall.meta.rookery) {
      const r = hall.ranges.rookery;
      hall.meta.rookery = {
        name: 'Rookery Range', xp: r.xp || 0,
        rank: (r.xp || 0) >= 1070 ? 'Gentoo' : 'Egg',
        cur: r.cur || '0.1', lessons: Object.keys(r.fin || {}).length, lessonTotal: 50
      };
    }
    hall.v = 1;
    return hall;
  }
  async function pull() {
    const r = await fetch('/api/save', { cache: 'no-store' });
    if (!r.ok) return null;
    const text = await r.text();
    if (!text || text === 'null') return null;
    return JSON.parse(text);
  }
  function push(hall) {
    fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hall)
    }).catch(() => {});
  }
  function ready(cb) {
    const local = readLocal();
    pull().then(remote => {
      const hall = normalize(newer(local, remote));
      writeLocal(hall);
      if (!remote || (remote.updated || 0) < (hall.updated || 0)) push(hall);
      cb();
    }).catch(() => {
      writeLocal(normalize(local));
      cb();
    });
  }
  function before44(id) {
    const p = String(id).split('.');
    const a = +p[0], b = +p[1];
    return a < 4 || (a === 4 && b < 4);
  }
  function expandRookery(store, lessons, taskXP) {
    if (!store || store.restore !== '4.4') return store;
    store.fin = store.fin || {};
    store.done = store.done || {};
    store.aw = store.aw || {};
    store.flags = store.flags || {};
    store.badges = store.badges || {};
    for (const L of lessons) {
      if (!before44(L.id)) continue;
      store.fin[L.id] = 1;
      store.done[L.id] = L.tasks.map((_, i) => i);
      store.aw[L.id] = L.tasks.map(t => taskXP(t));
      for (const t of L.tasks) if (t.flag) store.flags[t.flag] = 1;
    }
    store.xp = 1582;
    store.cur = '4.4';
    store.mode = 'lesson';
    store.stats = Object.assign({ cmds: 0, tabs: 0, man: [], root: 0, scope: 0 }, store.stats, { root: 1 });
    Object.assign(store.badges, { first: 1, m0: 1, m1: 1, m2: 1, m3: 1, flag1: 1, clean: 1, _clean: 1, root: 1 });
    delete store.restore;
    return store;
  }
  function save(id, store, meta) {
    const hall = normalize(mem || readLocal());
    hall.ranges[id] = JSON.parse(JSON.stringify(store));
    hall.meta[id] = meta || hall.meta[id] || { name: id };
    hall.updated = Date.now();
    writeLocal(hall);
    push(hall);
  }
  function load(id) {
    const hall = mem || readLocal();
    if (!hall || !hall.ranges) return null;
    return hall.ranges[id] || null;
  }
  function replace(hall) {
    hall = normalize(hall);
    hall.updated = Date.now();
    writeLocal(hall);
    push(hall);
  }
  function download() {
    const hall = mem || readLocal() || normalize(null);
    const blob = new Blob([JSON.stringify(hall, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'learning-hall-save.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  window.LearningHall = {
    ready, load, save, replace, download, expandRookery,
    hall: () => mem || readLocal()
  };
})();
