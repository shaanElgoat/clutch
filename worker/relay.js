import { handleShop, Shop } from './shop.js';
export { Shop };
// CLUTCH online rooms relay. The site's own server, so friends play works on any network that can open
// clutchgame.app (no public brokers, no odd ports that school/work Wi-Fi blocks).
// Each room code is one Durable Object. Phones open wss://clutchgame.app/ws/CODE and speak a tiny
// MQTT-style protocol:
//   -> {t:'will', k, p}          what to publish (retained) if this phone drops without saying bye
//   -> {t:'pub', k, p, r}        publish p on key k to everyone in the room; r=1 keeps it as the
//                                 key's latest value ('' deletes it), sent to anyone who joins later
//   -> 'ping'                    keepalive (answered 'pong' without waking the room)
//   <- {k, p}                    a message; on connect, every kept value is sent first
// A phone that stops pinging for 25s is dropped and its will is published, so "who is here" stays true.
export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ will: null, at: Date.now() });
    // everything kept in this room, so a joiner sees the room straight away
    await this.ctx.storage.delete('_last');
    const kept = await this.ctx.storage.list();
    for (const [k, p] of kept) if (k !== '_last') server.send(JSON.stringify({ k, p }));
    await this.ctx.storage.setAlarm(Date.now() + 20000);
    return new Response(null, { status: 101, webSocket: client });
  }
  async publish(k, p, retain, except) {
    if (typeof k !== 'string' || k.length > 120) return;
    p = typeof p === 'string' ? p : '';
    if (p.length > 400000) return;
    if (retain) { if (p) await this.ctx.storage.put(k, p); else await this.ctx.storage.delete(k); }
    const msg = JSON.stringify({ k, p });
    for (const ws of this.ctx.getWebSockets()) { if (ws === except) continue; try { ws.send(msg); } catch (_) {} }
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string') return;
    if (raw === 'ping') { ws.send('pong'); return; }
    let m; try { m = JSON.parse(raw); } catch (_) { return; }
    const a = ws.deserializeAttachment() || {};
    a.at = Date.now();
    if (m.t === 'will') { a.will = typeof m.k === 'string' ? { k: m.k, p: typeof m.p === 'string' ? m.p : '' } : null; ws.serializeAttachment(a); return; }
    if (m.t === 'bye') { a.will = null; ws.serializeAttachment(a); return; }
    ws.serializeAttachment(a);
    if (m.t === 'pub') await this.publish(m.k, m.p, !!m.r, null);
  }
  async gone(ws) {
    const a = ws.deserializeAttachment() || {};
    if (a.done) return;
    a.done = true; try { ws.serializeAttachment(a); } catch (_) {}
    try { ws.close(1000, 'bye'); } catch (_) {}
    if (a.will) await this.publish(a.will.k, a.will.p, true, ws);
  }
  async webSocketClose(ws) { await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  // every 20s while anyone is connected: drop phones that went silent. With nobody left for 6 hours,
  // the room's kept values are cleared.
  async alarm() {
    const now = Date.now(), all = this.ctx.getWebSockets();
    for (const ws of all) {
      const a = ws.deserializeAttachment() || {};
      const pinged = this.ctx.getWebSocketAutoResponseTimestamp(ws);
      const last = Math.max(a.at || 0, pinged ? pinged.getTime() : 0);
      if (now - last > 25000) await this.gone(ws);
    }
    const left = this.ctx.getWebSockets().filter((ws) => !(ws.deserializeAttachment() || {}).done);
    if (left.length) await this.ctx.storage.setAlarm(now + 20000);
    else {
      const last = (await this.ctx.storage.get('_last')) || 0;
      if (!last) { await this.ctx.storage.put('_last', now); await this.ctx.storage.setAlarm(now + 6 * 3600e3); }
      else if (now - last >= 6 * 3600e3 - 60000) await this.ctx.storage.deleteAll();
      else await this.ctx.storage.setAlarm(last + 6 * 3600e3);
    }
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/ws\/([A-Z0-9]{5})$/);
    if (m) return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    if (url.pathname.startsWith('/api/shop/')) return handleShop(req, env);
    return env.ASSETS.fetch(req);
  },
};
