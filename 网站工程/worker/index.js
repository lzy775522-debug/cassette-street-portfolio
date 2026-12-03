const MAX_BYTES = 4096;
const ENTRY_FIELDS = 'id, name, message, created_at AS createdAt';

function json(data, status = 200, extra = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
  });
}

async function readEntry(request) {
  if (!request.headers.get('content-type')?.match(/^application\/json(?:\s*;|$)/i)) {
    return json({ error: '请用留言表单寄出这段话。' }, 415);
  }
  if (Number(request.headers.get('content-length')) > MAX_BYTES) {
    return json({ error: '留言太长了。' }, 413);
  }
  const reader = request.body?.getReader();
  if (!reader) return json({ error: '还没有写下留言。' }, 400);

  const decoder = new TextDecoder();
  let length = 0;
  let raw = '';
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.byteLength;
    if (length > MAX_BYTES) {
      await reader.cancel();
      return json({ error: '留言太长了。' }, 413);
    }
    raw += decoder.decode(part.value, { stream: true });
  }
  raw += decoder.decode();
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ error: '留言格式有误，请再试一次。' }, 400);
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      typeof input.message !== 'string' ||
      (input.name != null && typeof input.name !== 'string') ||
      typeof input.clientId !== 'string' ||
      !/^[A-Za-z0-9._-]{8,96}$/.test(input.clientId)) {
    return json({ error: '留言格式有误，请再试一次。' }, 400);
  }
  const name = (input.name ?? '').trim() || '匿名访客';
  const message = input.message.replace(/\r\n?/g, '\n').trim();
  if (!message || Array.from(message).length > 280 || Array.from(name).length > 24 ||
      /[\u0000-\u0008\u000b-\u001f\u007f]/u.test(message) ||
      /[\u0000-\u001f\u007f]/u.test(name)) {
    return json({ error: '署名最多 24 字，留言需要 1 至 280 字。' }, 422);
  }
  return { name, message, clientId: input.clientId };
}

async function guestbook(request, db) {
  if (request.method === 'GET') {
    const result = await db.prepare(
      `SELECT ${ENTRY_FIELDS} FROM guestbook ORDER BY id DESC LIMIT 100`
    ).all();
    return json({ entries: result.results });
  }
  if (request.method !== 'POST') {
    return json({ error: '该请求方式不可用。' }, 405, { Allow: 'GET, POST' });
  }
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) ||
      request.headers.get('sec-fetch-site') === 'cross-site') {
    return json({ error: '请在这本街区留言簿内提交。' }, 403);
  }
  const input = await readEntry(request);
  if (input instanceof Response) return input;

  const { name, message, clientId } = input;
  const [insertion, selection] = await db.batch([
    db.prepare(
      'INSERT INTO guestbook (client_id, name, message, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(client_id) DO NOTHING'
    ).bind(clientId, name, message, new Date().toISOString()),
    db.prepare(`SELECT ${ENTRY_FIELDS} FROM guestbook WHERE client_id = ?`).bind(clientId),
  ]);
  const entry = selection.results[0];
  if (entry.name !== name || entry.message !== message) {
    return json({ error: '这次寄送已写入另一条留言，请重新提交。' }, 409);
  }
  return json({ entry }, insertion.meta.changes ? 201 : 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/guestbook') {
      if (!env.ASSETS) return new Response('Not found', { status: 404 });
      if (url.pathname === '/') {
        url.pathname = '/index.html';
        return env.ASSETS.fetch(new Request(url, request));
      }
      return env.ASSETS.fetch(request);
    }
    try {
      return await guestbook(request, env.DB);
    } catch (error) {
      // Keep visitors' messages and signatures out of application logs.
      console.error('guestbook request failed', request.method, error?.name);
      return json({ error: '留言簿暂时连不上，请稍后再试。' }, 503);
    }
  },
};
