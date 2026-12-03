(() => {
  'use strict';

  const price = 5;
  const legacy = 'kadai:street:winter:v1:';
  const prefix = 'kadai:street:winter:v2:';
  const spots = [
    ['g1', 'gem', '书屋西侧', -12, -2.4],
    ['g2', 'gem', '北街路沿', -7.35, -2.1],
    ['g3', 'gem', '游戏厅东侧', 2.45, -2.3],
    ['g4', 'gem', '画廊东侧', 11.35, -2.5],
    ['g5', 'gem', '中央路口', -1.05, 1.5],
    ['c1', 'coin', '体验馆西侧', -11.25, 6.62],
    ['c2', 'coin', '南街西路', -4.6, 6.18],
    ['c3', 'coin', '邮局西侧', 12.8, 6.52]
  ];
  const tokens = spots.map(([id, type, spot, x, z]) => ({
    id, type, spot, x, z, name:spot + (type === 'gem' ? '的粉钻' : '的金币')
  }));
  const items = [...tokens,
    {id:'mio', type:'npc', name:'大喵', spot:'AIGC 体验馆门前', x:-6.25, z:6.08, approach:{x:-6.25, z:7.10}},
    {id:'lin', type:'npc', patrol:true, name:'小栗', role:'邮差', x:10.32, z:6.48, approach:{x:10.30, z:7.20}},
    {id:'nana', type:'npc', seated:true, name:'南南', role:'街坊', spot:'北街长椅', x:-5.6, z:-2.68, approach:{x:-5.52, z:-1.9}},
    {id:'gacha', type:'machine', name:'街角扭蛋机', spot:'二次元游戏厅旁', x:1.38, z:-3.35, approach:{x:1.38, z:-2.29}}
  ];
  const residents = items.filter(item => item.type === 'npc');

  // In-page memory is the source of truth while the page is open. Some
  // embedded preview browsers accept localStorage.setItem without storing
  // anything, and some throw on getItem right after a successful write —
  // either way a pickup would toast "+1" yet never appear in state(), leaving
  // the purse at 0 and the item visible. So every value lives in memory
  // first; storage only layers best-effort persistence for reloads and tabs.
  const memory = new Map();
  const observers = new Set();
  let database;
  // Ownership carries over, but each walk starts with the umbrella put away.
  let canopyOpenThisVisit = false;

  function read(key) {
    if (memory.has(key)) return memory.get(key);
    let stored = null;
    try { stored = localStorage.getItem(key); } catch { return null; }
    if (stored !== null) memory.set(key, stored);
    return stored;
  }
  function write(key, value) {
    memory.set(key, value);
    try {
      localStorage.setItem(key, value);
      if (localStorage.getItem(key) !== value) throw 0;
    } catch { /* Kept in memory only for this visit. */ }
  }
  function erase(key) {
    memory.delete(key);
    try { localStorage.removeItem(key); } catch {}
  }

  // A fresh browsing session starts a new walk: diamonds, coins, umbrella
  // ownership and capsule draws are collectible again. Within the same tab a
  // refresh / iframe reload must NOT wipe what the visitor just picked up —
  // sessionStorage survives reloads but not a genuinely new session, so use it
  // as the one-time reset marker instead of clearing on every script load.
  const sessionMark = 'kadai:street:winter:session';
  function resetForNewVisit() {
    let fresh = true;
    try { fresh = sessionStorage.getItem(sessionMark) !== '1'; } catch {}
    if (!fresh) return;
    const keep = new Set([legacy + 'umbrellaInvite']);
    const keys = [];
    try {
      const total = localStorage.length;
      for (let i = 0; i < total; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith(legacy) || key.startsWith(prefix)) && !keep.has(key)) keys.push(key);
      }
      for (const key of keys) erase(key);
      sessionStorage.setItem(sessionMark, '1');
    } catch { /* Storage unavailable: memory starts empty anyway. */ }
    memory.clear();
  }
  resetForNewVisit();

  function previousVisit() {
    const oldGems = [];
    for (let i = 1; i <= 8; i++) if (read(legacy + 'g' + i) === '1') oldGems.push(i);
    const umbrella = read(legacy + 'umbrella');
    const ownsUmbrella = oldGems.length >= price && ['open','closed'].includes(umbrella);
    const paid = {scarf:1, mittens:2, both:3};
    const outfit = read(legacy + 'clothing');
    const draws = [];
    let cost = 0;
    if (ownsUmbrella && paid[outfit] <= oldGems.length - price) {
      cost = paid[outfit];
      if (outfit === 'scarf' || outfit === 'both') draws.push('scarf');
      if (outfit === 'mittens' || outfit === 'both') draws.push('mittens');
    }

    // Honor any five previously found diamonds, including ones on the south road.
    const gems = tokens.filter(t => t.type === 'gem');
    const collected = new Set(gems.filter(t => oldGems.includes(Number(t.id.slice(1)))).map(t => t.id));
    for (const gem of gems) {
      if (collected.size >= Math.min(price, oldGems.length)) break;
      collected.add(gem.id);
    }
    // Each retained garment counts as one opened capsule. The unspent old balance
    // above five carries over as coins, leaving the rest physically collectible.
    const coinCount = Math.max(0, oldGems.length - price - cost + draws.length);
    const oldCoinSpots = tokens.filter(t => t.type === 'coin' && oldGems.includes(Number(t.id.slice(1)) + price));
    for (const coin of oldCoinSpots.slice(0, coinCount)) collected.add(coin.id);
    return {collected, umbrella:ownsUmbrella, draws};
  }

  const original = previousVisit();

  function ledger() {
    let record;
    try { record = JSON.parse(read(prefix + 'capsules')); } catch { /* Start from previous visit. */ }
    if (record && Array.isArray(record.draws)) return record;
    return {umbrella:original.umbrella, draws:[...original.draws], pending:null};
  }

  function state() {
    const record = ledger();
    const collected = tokens.filter(t => original.collected.has(t.id) || read(prefix + t.id) === '1');
    return {
      collected:collected.map(t => t.id),
      greeted:residents.filter(person => (person.id === 'mio' && record.umbrella) ||
        read(prefix + 'greeted:' + person.id) === '1').map(person => person.id),
      umbrella:record.umbrella, equipped:Boolean(record.umbrella && canopyOpenThisVisit),
      scarf:record.draws.includes('scarf'), mittens:record.draws.includes('mittens'), note:record.draws.includes('note'),
      balance:collected.filter(t => t.type === 'gem').length - (record.umbrella ? price : 0),
      coins:collected.filter(t => t.type === 'coin').length - record.draws.length - Number(Boolean(record.pending)),
      draws:[...record.draws], pending:record.pending
    };
  }

  function notify() {
    if (observers.size) {
      const current = state();
      for (const observer of observers) observer(current);
    }
  }

  function collect(id) {
    if (!tokens.some(t => t.id === id) || state().collected.includes(id)) return false;
    // A separate key for each pickup allows two tabs to find different coins simultaneously.
    write(prefix + id, '1');
    notify();
    return true;
  }

  function finishTalk(id) {
    if (!residents.some(person => person.id === id) || state().greeted.includes(id)) return;
    write(prefix + 'greeted:' + id, '1');
    notify();
  }

  function toggle() {
    const current = state();
    if (!current.umbrella) return false;
    canopyOpenThisVisit = !current.equipped;
    notify();
    return true;
  }

  function lockWithDatabase(operation) {
    let indexed;
    try { indexed = window.indexedDB; } catch { /* Sandboxed local file. */ }
    if (!indexed) return Promise.resolve(operation());
    database ||= new Promise((resolve, reject) => {
      const request = indexed.open('kadai-winter-capsules', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('counter');
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = reject;
    });
    return database.then(db => new Promise((resolve, reject) => {
      const transaction = db.transaction('counter', 'readwrite');
      const request = transaction.objectStore('counter').get('ledger');
      request.onsuccess = () => resolve(operation());
      transaction.onabort = reject;
    })).catch(operation);
  }

  function change(update) {
    let result, called = false;
    const transaction = () => {
      if (called) return result;
      called = true;
      const current = state();
      const record = {umbrella:current.umbrella, draws:current.draws, pending:current.pending};
      result = update(record, current);
      if (result) {
        // Spending the coin and sealing its prize are one synchronous write.
        write(prefix + 'capsules', JSON.stringify(record));
        notify();
      }
      return result;
    };
    try {
      const locks = window.navigator?.locks;
      if (locks) return locks.request(prefix + 'counter', transaction).catch(() => lockWithDatabase(transaction));
    } catch { /* Browser may deny Web Locks for local HTML. */ }
    return lockWithDatabase(transaction);
  }

  function redeem() {
    return change((record, current) => {
      if (record.umbrella || current.balance < price) return false;
      record.umbrella = true;
      return true;
    });
  }

  function draw() {
    return change((record, current) => {
      if (!current.umbrella || current.coins < 1 || record.pending || record.draws.length >= 3) return false;
      const clothing = ['scarf','mittens'].filter(id => !record.draws.includes(id));
      record.pending = clothing.length ? clothing[Math.floor(Math.random() * clothing.length)] : 'note';
      return record.pending;
    });
  }

  function reveal() {
    return change(record => {
      if (!record.pending) return false;
      const prize = record.pending;
      record.draws.push(prize);
      record.pending = null;
      return prize;
    });
  }

  window.addEventListener('storage', event => {
    // Keep the in-memory mirror in step with another tab's writes so the
    // purse reflects cross-tab pickups, matching what a storage re-read did.
    if (event.key === null) memory.clear();
    else if (event.key.startsWith(prefix) || event.key.startsWith(legacy)) {
      if (event.newValue === null) memory.delete(event.key);
      else memory.set(event.key, event.newValue);
    } else return;
    notify();
  });

  window.StreetBag = {items, price, state, collect, finishTalk, toggle, toggleUmbrella:toggle, redeem, draw, reveal,
    subscribe(observer) { observers.add(observer); return () => observers.delete(observer); }
  };
})();
