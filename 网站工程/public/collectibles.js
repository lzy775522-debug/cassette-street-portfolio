(() => {
  'use strict';

  const bag = window.StreetBag;
  const streetLife = window.KadaiStreetLife;
  const {items, price} = bag;
  const byId = new Map(items.map(item => [item.id, item]));
  const pickups = items.filter(item => item.type === 'gem' || item.type === 'coin');
  const neighbors = items.filter(item => item.type === 'npc' || item.type === 'machine');
  const pieces = [{id:'scarf', name:'围巾'}, {id:'mittens', name:'手套'}];
  const fallbackMarkers = new Map();
  const residentMarks = new Map();
  const reminderKey = 'kadai:street:winter:v1:umbrellaInvite';
  let dismissed = false;
  try { dismissed = localStorage.getItem(reminderKey) === 'seen'; } catch {}
  let snapshot = bag.state();
  let collected = new Set(snapshot.collected);
  let hooks = {}, panel, hud, talkButton, gemPurse, coinPurse, canopyButton, notice, noticeTimer, umbrellaInvite;
  let currentNeighbor = null, view = '', origin = null, lastPosition = null;
  let waitingFor = null, talkingTo = null;
  let machineMode = 'machine', lastReward = null, visit = 0, busy = false, spinTimer = 0;

  function startHint() {
    const s = snapshot;
    if (s.umbrella || s.balance >= price) return '';
    if (s.balance) return '再捡 ' + (price - s.balance) + ' 颗粉钻，就能找大喵换伞。';
    return '点路边的粉钻，捡够 5 颗找大喵换伞。';
  }
  function change() {
    snapshot = bag.state();
    collected = new Set(snapshot.collected);
    updateHUD();
    if (panel?.open) renderPanel();
    hooks.onChange?.(snapshot);
  }
  function announce(message) {
    if (!notice) return;
    notice.textContent = message;
    notice.classList.add('winter-notice-visible');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => notice.classList.remove('winter-notice-visible'), 3100);
  }
  function collect(item) {
    if (!bag.collect(item.id)) return;
    if (item.type === 'coin') announce('金币+1');
  }
  function isWalker(item) {
    return item?.patrol === true;
  }
  function atStreetPosition(item) {
    const pose = isWalker(item) && streetLife?.pose(item.id);
    return pose ? {...item, x:pose.x, z:pose.z, approach:pose.approach} : item;
  }
  function nearNPC(x, z) {
    let nearest = null, best = 1.6;
    let atTalkSpot = null, spotDistance = .24;
    for (const item of neighbors) {
      const live = atStreetPosition(item);
      const distance = Math.hypot(x - live.x, z - live.z);
      if (distance > 1.6) continue;
      if (distance <= best) { nearest = live; best = distance; }
      // Standing at a conversation spot keeps E and the talk button on that
      // neighbor even when another resident walks past the visitor.
      const gap = Math.hypot(x - live.approach.x, z - live.approach.z);
      if (gap <= spotDistance) { atTalkSpot = live; spotDistance = gap; }
    }
    return atTalkSpot || nearest;
  }
  function updateNearby(firstStep = false) {
    if (!lastPosition) return;
    const near = nearNPC(lastPosition.x, lastPosition.z);
    const changed = currentNeighbor?.id !== near?.id;
    currentNeighbor = near;
    if (firstStep || changed) updateHUD();
  }
  function updateResidents(planVisible) {
    if (!streetLife) return;
    if (planVisible) {
      for (const item of neighbors) {
        if (!isWalker(item)) continue;
        const marker = fallbackMarkers.get(item.id);
        if (!marker) continue;
        const pose = streetLife.pose(item.id);
        marker.style.left = (800 + pose.x * 40).toFixed(1) + 'px';
        marker.style.top = (465 + pose.z * 40).toFixed(1) + 'px';
        marker.classList.toggle('is-walking', pose.walking);
        marker.classList.toggle('is-facing-left', Math.sin(pose.heading) < 0);
      }
    }
    updateNearby();
  }
  function projectResidents(project, actors) {
    for (const [id, {person, sceneMark}] of residentMarks) {
      if (sceneMark.hidden) continue;
      const pose = actors.find(actor => actor.model === id) || person;
      const head = project(pose.x, person.patrol ? 1.62 : 1.77, pose.z);
      const left = Math.round(head.x) + 'px', top = Math.round(head.y) + 'px';
      if (sceneMark.style.left !== left) sceneMark.style.left = left;
      if (sceneMark.style.top !== top) sceneMark.style.top = top;
    }
  }
  function move(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const firstStep = !lastPosition;
    lastPosition = {x, z};
    for (const item of pickups) {
      // Auto-walk routes never sweep up pickups along the way — collecting
      // should feel intentional, so only manual strolling triggers it.
      if (!collected.has(item.id) && !hooks.isEscorted?.() && Math.hypot(x - item.x, z - item.z) <= 1.4) collect(item);
    }
    updateNearby(firstStep);
  }
  function updateHUD() {
    if (!hud) return;
    const s = snapshot;
    const canRedeem = !s.umbrella && s.balance >= price;
    gemPurse.querySelector('strong').textContent = s.balance;
    gemPurse.setAttribute('aria-label', '打开口袋，余额 ' + s.balance + ' 颗粉钻' + (canRedeem ? '，可兑换雨伞' : ''));
    coinPurse.querySelector('strong').textContent = s.coins;
    coinPurse.setAttribute('aria-label', '打开口袋，余额 ' + s.coins + ' 枚金币');
    const inviteVisible = canRedeem && Boolean(lastPosition) && !dismissed;
    if (inviteVisible && umbrellaInvite.hidden) {
      clearTimeout(noticeTimer);
      notice.classList.remove('winter-notice-visible');
      notice.textContent = '粉钻够 5 颗了，可以去找大喵换伞。';
    }
    umbrellaInvite.hidden = !inviteVisible;
    hooks.onUmbrellaHint?.(canRedeem, inviteVisible);
    for (const [id, marker] of fallbackMarkers) marker.hidden = collected.has(id);
    for (const [id, {planMark, sceneMark}] of residentMarks) {
      const hide = s.greeted.includes(id) && !(id === 'mio' && canRedeem);
      planMark.hidden = hide;
      sceneMark.hidden = hide;
    }
    const avatar = document.getElementById('avatar');
    if (avatar) {
      avatar.classList.toggle('winter-under-umbrella', s.equipped);
      for (const p of pieces) avatar.classList.toggle('winter-wears-' + p.id, s[p.id]);
    }
    canopyButton.hidden = !s.umbrella;
    canopyButton.textContent = s.equipped ? '☂ 收伞' : '☂ 撑伞';
    canopyButton.setAttribute('aria-pressed', String(s.equipped));
    canopyButton.setAttribute('aria-label', s.equipped ? '收伞' : '撑伞');
    talkButton.hidden = !currentNeighbor;
    if (currentNeighbor) talkButton.textContent = currentNeighbor.type === 'machine' ? '转一颗扭蛋' : '和' + currentNeighbor.name + '说话';
  }
  function dismissInvite() {
    dismissed = true;
    try { localStorage.setItem(reminderKey, 'seen'); } catch {}
    updateHUD();
  }
  function blocked() {
    const detail = document.getElementById('detailOverlay');
    return document.querySelector('dialog[open]:not(#winterDialog)') ||
      (detail && !detail.hidden) || window.StreetGuestbook?.isOpen() ||
      document.getElementById('mapShell')?.classList.contains('is-dimming');
  }
  function resetVisit() {
    visit++;
    clearTimeout(spinTimer);
    busy = false;
    lastReward = null;
    machineMode = 'machine';
  }
  function cancelApproach(reservation) {
    if (!reservation || waitingFor !== reservation) return;
    waitingFor = null;
    streetLife?.release(reservation.id);
  }
  function endConversation() {
    if (!talkingTo) return;
    streetLife?.release(talkingTo);
    talkingTo = null;
  }
  function openPanel(nextView) {
    if (!panel || blocked()) return;
    if (!panel.open) { origin = document.activeElement; hooks.onOpen?.(); }
    cancelApproach(waitingFor);
    endConversation();
    if (isWalker(byId.get(nextView))) {
      talkingTo = nextView;
      streetLife?.hold(talkingTo);
    }
    resetVisit();
    view = nextView;
    renderPanel();
    if (!panel.open) panel.showModal();
    if (nextView === 'mio' && !dismissed && !snapshot.umbrella && snapshot.balance >= price) dismissInvite();
    else updateHUD();
    panel.querySelector('.winter-dialog-title').focus();
  }
  function interact(value) {
    const item = byId.get(typeof value === 'string' ? value : value?.id);
    if (!item || blocked()) return;
    if (item.type === 'gem' || item.type === 'coin') collect(item);
    else {
      // Greeting a resident shakes the snow off their head.
      if (item.type === 'npc') document.dispatchEvent(new CustomEvent('kadai-resident-shake', {detail: item.id}));
      openPanel(item.id);
    }
  }
  function target(id) {
    const item = byId.get(id);
    if (!item || blocked() || !hooks.walkTo || collected.has(id)) return;
    if (panel?.open) {
      endConversation();
      origin = null;
      panel.close();
    }
    cancelApproach(waitingFor);
    if (!isWalker(item)) {
      hooks.walkTo(item, () => interact(item));
      if (id === 'mio' && !dismissed && !snapshot.umbrella && snapshot.balance >= price) dismissInvite();
      return;
    }
    // Keep the resident here until the visitor arrives. A previous route
    // cancelled while retargeting must not release the new encounter.
    const reservation = {id};
    waitingFor = reservation;
    streetLife?.hold(id);
    hooks.walkTo(atStreetPosition(item), () => {
      if (waitingFor !== reservation) return;
      if (blocked()) { cancelApproach(reservation); return; }
      waitingFor = null;
      interact(item);
    }, () => cancelApproach(reservation));
  }
  function nextPickup(type) {
    const remaining = pickups.filter(item => item.type === type && !collected.has(item.id));
    if (lastPosition) {
      const distance = item => Math.hypot(item.x - lastPosition.x, item.z - lastPosition.z);
      remaining.sort((a,b) => distance(a) - distance(b));
    }
    return remaining[0];
  }
  function wardrobeContent() {
    if (!snapshot.umbrella) return '';
    return `<div class="winter-wardrobe" aria-label="随身装备">
      <span><b>雨伞</b>${snapshot.equipped ? '已撑开' : '已收起'}</span>
      ${pieces.filter(p => snapshot[p.id]).map(p => `<span><b>${p.name}</b>已穿戴</span>`).join('')}
    </div>`;
  }
  function walletContent() {
    const remaining = pickups.filter(item => !collected.has(item.id));
    return {
      icon:'◆', title:'随身口袋',
      content:`<div class="winter-pocket winter-balances">
        <div><strong>${snapshot.balance}</strong><span>颗粉钻 · 换伞</span></div>
        <div><strong>${snapshot.coins}</strong><span>枚金币 · 扭蛋</span></div>
        </div>${wardrobeContent()}
        <div class="winter-pocket-links">
          <button type="button" data-walk="mio"><b>找大喵</b><span>${byId.get('mio').spot}</span></button>
          <button type="button" data-walk="gacha"><b>去扭蛋</b><span>二次元游戏厅旁</span></button>
        </div>
        ${remaining.length ? `<details class="winter-locations"><summary>查看路边的粉钻和金币</summary><div>
          ${remaining.map(item => `<button type="button" data-walk="${item.id}">${item.spot} · ${item.type === 'gem' ? '粉钻' : '金币'}</button>`).join('')}
        </div></details>` : ''}
        <button class="winter-postman-link" type="button" data-walk="lin">找送信的小栗问路 ›</button>`
    };
  }
  function residentContent() {
    const s = snapshot;
    const vendor = view === 'mio';
    const person = byId.get(vendor ? 'mio' : view);
    let speech, action = '';
    if (person.seated) {
      if (s.draws.length < 3) {
        speech = s.draws.length
          ? `扭蛋机那儿还留着 ${3 - s.draws.length} 颗扭蛋的位置，凑够金币就去把它们都转出来吧。`
          : '听说游戏厅旁的扭蛋机又上新了。一枚金币转一颗，说不定能拆出暖乎乎的围巾和手套呢。';
        action = '<button class="winter-primary" data-walk="gacha">去转扭蛋</button>';
      } else {
        speech = '坐这儿看雪，手里的可可都快喝完了。杯底还有一颗棉花糖呢。';
      }
    } else if (vendor && s.umbrella) {
      speech = '游戏厅旁的粉色扭蛋机，一枚金币就能转一次。';
      action = '<button class="winter-primary" data-walk="gacha">去看看扭蛋机</button>';
    } else if (vendor && s.balance >= price) {
      speech = '粉钻够啦！五颗换这把伞。我给你抖抖伞面上的雪。';
      action = '<button class="winter-primary" data-winter-action="redeem">用 5 颗粉钻换伞</button>';
    } else if (vendor) {
      speech = s.balance ? `再找 ${price - s.balance} 颗粉钻，就能跟我换这把伞啦。` : '街上有五颗粉钻。看到雪上那点粉色的光了吗？走近就能捡起来，攒齐了来找我吧。';
      action = '<button class="winter-secondary" data-walk="lin">找邮差问问路</button>';
    } else {
      const hint = nextPickup(s.umbrella ? 'coin' : 'gem');
      if (hint) {
        speech = `我刚从${hint.spot}送信回来，那里落了${hint.type === 'coin' ? '一枚金币' : '一颗粉钻'}，还在雪地上闪呢。`;
        action = `<button class="winter-primary" data-walk="${hint.id}">去${hint.spot}看看</button>`;
      } else if (!s.umbrella) {
        speech = '你的粉钻都集齐啦。大喵就在AIGC 体验馆门前，我带你去找它换伞。';
        action = '<button class="winter-primary" data-walk="mio">找大喵换伞</button>';
      } else if (s.coins || s.pending) {
        speech = '游戏厅门前有台粉色扭蛋机。带上你的金币，在这儿就能听见扭蛋咕噜噜落下来的声音。';
        action = '<button class="winter-primary" data-walk="gacha">去转扭蛋</button>';
      } else speech = '邮局的留言本还摊着。要不要进屋坐坐，写上两句？';
    }
    return {
      icon:vendor ? '' : person.seated ? '☕' : '✉', title:person.name,
      content:`<p class="winter-speech">${speech}</p>
        <div class="winter-dialog-actions">${action}<button class="winter-dismiss" data-winter-action="finish-talk">聊完了</button></div>`
    };
  }
  function machineContent() {
    const mode = machineMode === 'machine' && snapshot.pending ? 'sealed' : machineMode;
    const result = window.KadaiGacha.view(mode, snapshot, lastReward);
    return typeof result === 'string' ? {icon:'✿', title:'街角扭蛋机', content:result} : result;
  }
  function renderPanel() {
    const machine = view === 'gacha';
    panel.classList.toggle('gacha-mode', machine);
    const {icon, title, content} = machine ? machineContent() : view === 'wallet' ? walletContent() : residentContent();
    const selected = panel.contains(document.activeElement) ? document.activeElement.dataset : null;
    const expanded = panel.querySelector('details')?.open;
    const portrait = panel.querySelector('.winter-dialog-icon');
    portrait.classList.toggle('is-damiao', view === 'mio');
    portrait.textContent = icon;
    panel.querySelector('.winter-dialog-title').textContent = title;
    panel.querySelector('.winter-dialog-body').innerHTML = content;
    const details = panel.querySelector('details');
    if (expanded && details) details.open = true;
    if (selected?.winterAction || selected?.walk) {
      const match = [...panel.querySelectorAll('button')].find(button =>
        selected.walk ? button.dataset.walk === selected.walk : button.dataset.winterAction === selected.winterAction);
      (match && !match.disabled ? match : panel.querySelector('.winter-dialog-title')).focus({preventScroll:true});
    }
  }
  async function redeem() {
    if (busy || view !== 'mio' || !panel.open) return;
    const token = visit;
    busy = true;
    try {
      const done = await bag.redeem();
      if (!done || token !== visit || !panel.open) return;
      origin = canopyButton;
      panel.close();
    } finally { if (token === visit) busy = false; }
  }
  async function machineAction(action) {
    if (busy || view !== 'gacha' || !panel.open) return;
    if (action === 'machine' || (action === 'note' && snapshot.note)) {
      machineMode = action;
      lastReward = action === 'note' ? 'note' : null;
      renderPanel();
      return;
    }
    const token = visit;
    if (action === 'spin' && machineMode === 'machine' && !snapshot.pending) {
      busy = true;
      machineMode = 'turning';
      renderPanel();
      const won = await bag.draw();
      if (token !== visit || !panel.open) return;
      const finish = () => {
        if (token !== visit || !panel.open) return;
        busy = false;
        machineMode = 'machine';
        renderPanel();
        panel.querySelector('[data-winter-action="reveal"]')?.focus();
      };
      if (won && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) spinTimer = setTimeout(finish,760);
      else finish();
    } else if (action === 'reveal' && snapshot.pending && machineMode !== 'turning') {
      busy = true;
      const won = await bag.reveal();
      if (token !== visit || !panel.open) return;
      busy = false;
      if (won) { lastReward = won; machineMode = 'reward'; }
      renderPanel();
      panel.querySelector('.winter-dialog-title').focus();
    }
  }
  function makeTalkMark(className) {
    const mark = document.createElement('span');
    mark.className = className;
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '!';
    return mark;
  }
  function addMapMarkers() {
    const stage = document.getElementById('mapStage');
    if (!stage) return;
    const layer = document.createElement('div');
    layer.className = 'winter-map-markers';
    for (const item of items) {
      if (item.type === 'machine') continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'winter-map-item winter-map-' + item.type;
      if (item.seated) button.classList.add('is-seated');
      button.style.left = (800 + item.x * 40) + 'px';
      button.style.top = (465 + item.z * 40) + 'px';
      let markup, label;
      if (item.type === 'npc') {
        const portrait = item.id === 'mio' ? '<i class="damiao-sprite"></i>' : '';
        markup = `<span class="winter-figure winter-figure-${item.id}" aria-hidden="true">${portrait}</span><b>${item.name}</b><i class="winter-snowcap" aria-hidden="true"></i>`;
        label = '去和' + item.name + '说话';
      } else {
        markup = `<i class="winter-${item.type}-icon" aria-hidden="true"></i>`;
        label = '拾取' + item.name;
      }
      button.setAttribute('aria-label', label);
      button.title = label;
      button.innerHTML = markup;
      if (item.type === 'npc') {
        const planMark = makeTalkMark('winter-talk-mark');
        const sceneMark = makeTalkMark('winter-talk-mark winter-head-mark');
        button.append(planMark);
        stage.append(sceneMark);
        residentMarks.set(item.id, {person:item, planMark, sceneMark});
      }
      button.addEventListener('click', () => target(item.id));
      fallbackMarkers.set(item.id, button);
      layer.append(button);
    }
    stage.append(layer);
  }
  function init(options = {}) {
    hooks = options;
    if (hud) { change(); return; }
    hud = document.createElement('div');
    hud.className = 'winter-tools';
    hud.innerHTML = `<div class="winter-pocket-tools">
      <button type="button" class="winter-purse" aria-controls="winterDialog" aria-haspopup="dialog">
        <i class="winter-gem-icon" aria-hidden="true"></i><span>粉钻</span><strong>0</strong>
      </button><button type="button" class="winter-purse winter-coin-purse" aria-controls="winterDialog" aria-haspopup="dialog"><i class="winter-coin-icon" aria-hidden="true"></i><span>金币</span><strong>0</strong></button><button type="button" class="winter-canopy" hidden></button></div>
      <section class="winter-invite" aria-labelledby="winterInviteTitle" hidden>
        <div class="winter-invite-title"><span aria-hidden="true">☂</span><strong id="winterInviteTitle">可以换伞啦</strong></div>
        <p>粉钻攒够 5 颗了，大喵给你留了把伞。</p>
        <div class="winter-invite-actions"><button type="button" data-invite="visit">去找大喵 <span aria-hidden="true">→</span></button><button type="button" data-invite="later">稍后</button></div>
      </section>
      <button type="button" class="winter-neighbor" aria-haspopup="dialog" aria-controls="winterDialog" hidden></button>
      <span class="winter-notice" role="status" aria-live="polite"></span>`;
    (document.getElementById('mapShell') || document.body).append(hud);
    gemPurse = hud.querySelector('.winter-purse');
    coinPurse = hud.querySelector('.winter-coin-purse');
    talkButton = hud.querySelector('.winter-neighbor');
    canopyButton = hud.querySelector('.winter-canopy');
    notice = hud.querySelector('.winter-notice');
    umbrellaInvite = hud.querySelector('.winter-invite');
    umbrellaInvite.addEventListener('click', event => {
      const action = event.target.closest('button')?.dataset.invite;
      if (!action || panel?.open || blocked()) return;
      if (action === 'visit') target('mio');
      if (!dismissed) dismissInvite();
      if (action === 'later') { hooks.onDeferUmbrella?.(); hooks.focusMap?.(); }
    });
    panel = document.createElement('dialog');
    panel.className = 'winter-dialog';
    panel.id = 'winterDialog';
    panel.setAttribute('aria-labelledby', 'winterDialogTitle');
    panel.innerHTML = `<header class="winter-dialog-head"><span class="winter-dialog-icon" aria-hidden="true"></span>
      <h2 id="winterDialogTitle" class="winter-dialog-title" tabindex="-1"></h2>
      <button type="button" class="winter-close" data-winter-action="close" aria-label="关闭">×</button></header>
      <div class="winter-dialog-body"></div>`;
    document.body.append(panel);
    addMapMarkers();
    const avatar = document.getElementById('avatar');
    if (avatar) {
      for (const piece of pieces) {
        const accessory = document.createElement('i');
        accessory.className = 'winter-avatar-' + piece.id;
        accessory.setAttribute('aria-hidden', 'true');
        avatar.append(accessory);
      }
    }
    for (const purse of [gemPurse, coinPurse]) purse.addEventListener('click', () => openPanel('wallet'));
    talkButton.addEventListener('click', () => {
      const shown = currentNeighbor;
      updateNearby();
      if (shown && shown.id === currentNeighbor?.id) interact(currentNeighbor);
    });
    canopyButton.addEventListener('click', () => { if (!blocked()) bag.toggle(); });
    panel.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled || !panel.contains(button)) return;
      if (button.dataset.walk) {
        const destination = button.dataset.walk;
        if (byId.get(view)?.type === 'npc') bag.finishTalk(view);
        target(destination);
        return;
      }
      const action = button.dataset.winterAction;
      if (action === 'close') panel.close();
      else if (action === 'finish-talk') { bag.finishTalk(view); panel.close(); }
      else if (action === 'redeem') redeem();
      else if (action) machineAction(action);
    });
    panel.addEventListener('close', () => {
      if (panel.open) return;
      updateHUD();
      endConversation();
      resetVisit();
      if (blocked()) return;
      if (origin && origin !== document.body && origin.isConnected && !origin.hidden) origin.focus({preventScroll:true});
      else hooks.focusMap?.();
      origin = null;
      view = '';
    });
    bag.subscribe(change);
    change();
  }
  window.KadaiCollectibles = {items, state:bag.state, startHint, init, move, updateResidents, projectResidents, nearNPC, interact, target, isOpen:() => Boolean(panel?.open), setResidentSnow};
  // Snow builds up on plan markers (level per resident id); a drop back to
  // zero plays the shake-off wiggle.
  const snowLevels = new Map();
  function setResidentSnow(levels = {}) {
    for (const [id, marker] of fallbackMarkers) {
      const person = byId.get(id);
      if (person?.type !== 'npc') continue;
      const level = Math.max(0, Math.min(1, levels[id] || 0));
      const previous = snowLevels.get(id) || 0;
      marker.style.setProperty('--npc-snow', level.toFixed(3));
      if (previous > .08 && level <= .02) {
        marker.classList.add('is-shaking');
        setTimeout(() => marker.classList.remove('is-shaking'), 700);
      }
      snowLevels.set(id, level);
    }
  }
})();
