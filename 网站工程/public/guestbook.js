(() => {
  'use strict';

  const dialog = document.createElement('dialog');
  dialog.id = 'streetGuestbook';
  dialog.className = 'gb-room';
  dialog.setAttribute('aria-labelledby', 'gbTitle');
  dialog.innerHTML = `
    <div class="gb-binding">
      <header class="gb-cover">
        <h2 id="gbTitle" tabindex="-1">街角留言簿</h2>
        <div class="gb-actions">
          <button type="button" class="gb-refresh gb-round" aria-label="刷新留言" title="刷新留言">↻</button>
          <button type="button" class="gb-write gb-primary" aria-controls="gbForm">写留言</button>
          <button type="button" class="gb-back" hidden>返回</button>
          <button type="submit" form="gbForm" class="gb-submit gb-primary" hidden>贴上便签</button>
          <button type="button" class="gb-close gb-round" aria-label="离开留言室" title="离开留言室">×</button>
        </div>
      </header>
      <p class="gb-error" role="alert"></p>
      <div class="gb-feed" aria-busy="false" tabindex="0" role="region" aria-label="最近的访客留言"></div>
      <form id="gbForm" class="gb-form" aria-label="写留言" hidden>
        <div class="gb-note gb-draft">
          <label class="gb-sr-only" for="gbMessage">留言正文</label>
          <textarea id="gbMessage" rows="4" maxlength="280" required placeholder="想在这张便签上写些什么？"></textarea>
          <span class="gb-count" aria-hidden="true"></span>
          <label class="gb-signature" for="gbName">
            <span>署名</span>
            <input id="gbName" type="text" maxlength="24" autocomplete="off" placeholder="选填" aria-label="署名（选填）">
          </label>
        </div>
      </form>
      <span class="gb-status gb-sr-only" role="status" aria-live="polite"></span>
    </div>`;
  document.body.append(dialog);

  const pick = selector => dialog.querySelector(selector);
  const form = pick('.gb-form');
  const message = pick('#gbMessage');
  const signature = pick('#gbName');
  const feed = pick('.gb-feed');
  const status = pick('.gb-status');
  const errorNote = pick('.gb-error');
  const write = pick('.gb-write');
  const back = pick('.gb-back');
  const submit = pick('.gb-submit');
  const refresh = pick('.gb-refresh');
  const offline = Boolean(window.KADAI_OFFLINE) || location.protocol === 'file:';
  const localPrefix = 'kadai-street-v3.guestbook.entry.';
  const dateFormat = new Intl.DateTimeFormat('zh-CN', {month: 'long', day: 'numeric'});
  let opener;
  let previousOverflow;
  let entries = [];
  let readVersion = 0;
  let pending = false;
  let draftId;
  let draftFingerprint;
  let clickedOutside = false;

  function clientId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  function showPage(page) {
    const composing = page === 'write';
    form.hidden = !composing;
    feed.hidden = composing;
    refresh.hidden = write.hidden = composing;
    submit.hidden = back.hidden = !composing;
    errorNote.textContent = '';
    dialog.scrollTop = 0;
  }

  function itemDate(value) {
    if (typeof value === 'number' && value < 1e12) return new Date(value * 1000);
    return new Date(value);
  }

  function valid(entry) {
    return entry && (typeof entry.id === 'string' || typeof entry.id === 'number') &&
      typeof entry.name === 'string' && typeof entry.message === 'string';
  }

  function feedMessage(text) {
    const note = document.createElement('p');
    note.className = 'gb-empty';
    note.textContent = text;
    feed.replaceChildren(note);
  }

  function paint() {
    if (!entries.length) {
      feedMessage('来贴第一张留言吧。');
      return;
    }
    const fragment = document.createDocumentFragment();
    entries.forEach(entry => {
      const card = document.createElement('article');
      card.className = 'gb-note';
      const words = document.createElement('p');
      words.textContent = entry.message;
      const byline = document.createElement('footer');
      const author = document.createElement('span');
      author.textContent = entry.name || '街区访客';
      byline.append(author);
      const date = itemDate(entry.createdAt);
      if (!Number.isNaN(date.valueOf())) {
        const time = document.createElement('time');
        time.dateTime = date.toISOString();
        time.textContent = date.getFullYear() === new Date().getFullYear() ? dateFormat.format(date) : date.toLocaleDateString('zh-CN');
        byline.append(time);
      }
      card.append(words, byline);
      fragment.append(card);
    });
    feed.replaceChildren(fragment);
  }

  function readLocal() {
    const result = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(localPrefix)) continue;
      try {
        const entry = JSON.parse(localStorage.getItem(key));
        if (valid(entry)) result.push(entry);
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
    }
    return result.sort((a, b) => itemDate(b.createdAt) - itemDate(a.createdAt));
  }

  async function load() {
    const version = ++readVersion;
    refresh.disabled = true;
    feed.setAttribute('aria-busy', 'true');
    if (!entries.length) feedMessage('正在翻开留言簿…');
    try {
      let next;
      if (offline) {
        next = readLocal();
      } else {
        const response = await fetch('/api/guestbook', {cache: 'no-store', headers: {Accept: 'application/json'}});
        if (!response.ok) throw new Error('guestbook unavailable');
        const data = await response.json();
        if (!Array.isArray(data.entries)) throw new Error('invalid entries');
        next = data.entries.filter(valid);
      }
      if (version === readVersion) {
        entries = next;
        if (form.hidden) errorNote.textContent = '';
        paint();
      }
    } catch {
      if (version === readVersion) {
        const prompt = offline ? '当前浏览器无法读取本地留言。请在允许保存数据的浏览器中打开。' : '暂时读不到留言，稍后可以点「刷新」再试。';
        if (!entries.length) feedMessage(prompt);
        else if (form.hidden) errorNote.textContent = prompt;
      }
    } finally {
      if (version === readVersion) {
        refresh.disabled = pending;
        feed.setAttribute('aria-busy', 'false');
      }
    }
  }

  async function save(event) {
    event.preventDefault();
    if (pending) return;
    const content = message.value.trim();
    if (!content) {
      message.setCustomValidity('请先写下一句话。');
      message.reportValidity();
      return;
    }
    const name = signature.value.trim() || '街区访客';
    const fingerprint = JSON.stringify([name, content]);
    if (!draftId || fingerprint !== draftFingerprint) {
      draftId = clientId();
      draftFingerprint = fingerprint;
    }
    const payload = {name, message: content, clientId: draftId};
    pending = true;
    submit.disabled = true;
    refresh.disabled = true;
    message.readOnly = true;
    signature.readOnly = true;
    errorNote.textContent = '';
    back.disabled = true;
    submit.textContent = '正在贴…';
    status.textContent = '正在保存…';
    try {
      let entry;
      if (offline) {
        const key = localPrefix + draftId;
        const previous = localStorage.getItem(key);
        entry = previous ? JSON.parse(previous) : {id: draftId, name, message: content, createdAt: new Date().toISOString()};
        localStorage.setItem(key, JSON.stringify(entry));
        entries = readLocal();
      } else {
        const response = await fetch('/api/guestbook', {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body: JSON.stringify(payload)});
        if (!response.ok) {
          const error = new Error('save failed');
          if (response.status >= 400 && response.status < 500) {
            const result = await response.json().catch(() => ({}));
            if (typeof result.error === 'string') error.displayText = result.error.slice(0, 160);
          }
          throw error;
        }
        const data = await response.json();
        entry = data.entry;
        if (!valid(entry)) throw new Error('invalid entry');
        entries = [entry, ...entries.filter(item => String(item.id) !== String(entry.id))];
      }
      ++readVersion;
      feed.setAttribute('aria-busy', 'false');
      paint();
      form.reset();
      pick('.gb-count').textContent = '';
      draftId = null;
      showPage('read');
      feed.scrollTop = 0;
      status.textContent = '留言已贴好。';
      if (dialog.open) feed.focus({preventScroll: true});
    } catch (error) {
      showPage('write');
      errorNote.textContent = error?.displayText || (offline ? '这张便签没能保存。可以复制文字，再试一次。' : '这张便签还没贴好，请再试一次。');
      status.textContent = '';
    } finally {
      pending = false;
      submit.disabled = false;
      back.disabled = false;
      submit.textContent = '贴上便签';
      refresh.disabled = feed.getAttribute('aria-busy') === 'true';
      message.readOnly = false;
      signature.readOnly = false;
    }
  }

  function open(from) {
    if (dialog.open) return;
    opener = from instanceof HTMLElement ? from : document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!pending) status.textContent = '';
    showPage(pending ? 'write' : 'read');
    dialog.showModal();
    pick('#gbTitle').focus({preventScroll: true});
    void load();
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    document.body.style.overflow = previousOverflow || '';
    if (opener?.isConnected) opener.focus({preventScroll: true});
  });
  function outside(event) {
    if (event.target !== dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  }
  dialog.addEventListener('pointerdown', event => { clickedOutside = outside(event); });
  dialog.addEventListener('click', event => { if (clickedOutside && outside(event)) close(); });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const items = [...dialog.querySelectorAll('button:not(:disabled),input,textarea,[tabindex="0"]')].filter(node => node.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === pick('#gbTitle'))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  write.addEventListener('click', () => {
    showPage('write');
    message.focus({preventScroll: true});
  });
  back.addEventListener('click', () => {
    showPage('read');
    write.focus({preventScroll: true});
  });
  pick('.gb-close').addEventListener('click', close);
  refresh.addEventListener('click', load);
  form.addEventListener('submit', save);
  message.addEventListener('input', () => {
    message.setCustomValidity('');
    const length = message.value.length;
    pick('.gb-count').textContent = length >= 250 ? length + ' / 280' : '';
  });
  window.addEventListener('storage', event => {
    if (offline && dialog.open && (event.key === null || event.key.startsWith(localPrefix))) void load();
  });

  window.StreetGuestbook = Object.freeze({open, close, isOpen: () => dialog.open});
})();
