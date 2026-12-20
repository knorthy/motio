import { DurableObject } from "cloudflare:workers";

// A live booth for two. The room only passes messages between them (connection setup for the
// live video, "start", and each finished photo). Nothing is stored.
const MAX_MESSAGE_CHARS = 400_000;
const ROUTE = /^\/rooms\/([0-9a-f-]{36})$/;
const CLIENT_ID = /^[0-9a-f-]{36}$/;

// A take-turns strip is stored until the other person adds their half, then for a while after.
const KEEP_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 1_700_000;
const PAIR_ROUTE = /^\/pairs\/([0-9a-f-]{36})$/;
const NAME = /^[a-z]{1,20}$/;
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;

// The public wall: strips people chose to show. Small pictures only, the newest few, for a limited time.
const WALL_ROUTE = /^\/wall(?:\/([0-9a-f-]{36}|all))?$/;
const WALL_MAX = 100;
const PENDING_MAX = 60;
const WALL_PHOTO_CHARS = 120_000;
const HANDLE = /^[A-Za-z0-9_.]{1,20}$/;

// Feedback and suggestions from the footer box. Only the owner (WALL_ADMIN) can read them.
const SUGGESTION_ROUTE = /^\/suggestions(?:\/([0-9a-f-]{36}))?$/;
const SUGGESTIONS_MAX = 500; // oldest dropped first
const SUGGESTION_CHARS = 1000;
const SUGGESTION_KINDS = ["feedback", "suggestion"];

const isStrip = (photos) =>
  Array.isArray(photos) && photos.length >= 2 && photos.length <= 4 && photos.every((p) => typeof p === "string" && p.length <= MAX_MESSAGE_CHARS && PHOTO.test(p));

export class Room extends DurableObject {
  // One socket per role ("host" and "guest"), so a room never holds more than two people.
  async fetch(request) {
    const params = new URL(request.url).searchParams;
    const role = params.get("role");
    const cid = params.get("cid");
    const [client, server] = Object.values(new WebSocketPair());
    const current = this.#open(this.ctx.getWebSockets(role));

    if (current.some((ws) => ws.deserializeAttachment() !== cid)) {
      server.accept();
      // A message arrives at once; a close event can reach the other side late.
      server.send(JSON.stringify({ type: "full" }));
      server.close(4001, "This booth already has two people");
    } else {
      // The same person reconnecting replaces their old connection.
      for (const ws of current) {
        ws.send(JSON.stringify({ type: "replaced" }));
        ws.close(4000, "Opened somewhere else");
      }
      this.ctx.acceptWebSocket(server, [role]); // hibernates between messages, costing nothing while idle
      server.serializeAttachment(cid);
      this.#announce();
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  #open(sockets, except) {
    return sockets.filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN);
  }

  #announce(leaving) {
    const open = this.#open(this.ctx.getWebSockets(), leaving);
    for (const ws of open) ws.send(JSON.stringify({ type: "peers", count: open.length }));
  }

  webSocketMessage(sender, message) {
    if (typeof message !== "string" || message.length > MAX_MESSAGE_CHARS) return sender.close(1009, "Message too big");
    for (const ws of this.#open(this.ctx.getWebSockets(), sender)) ws.send(message);
  }

  webSocketClose(ws) {
    this.#announce(ws);
  }

  webSocketError(ws) {
    this.#announce(ws);
  }
}

// One take-turns strip. Each photo has its own key, well under the per-value size limit.
export class Pair extends DurableObject {
  async create({ layout, design, kind, memes, hide, email, photos }) {
    if (await this.ctx.storage.get("info")) return false;
    const entries = { info: { layout, design, kind, memes, hide, count: photos.length, done: false, message: "" } };
    photos.forEach((photo, i) => (entries[`first${i}`] = photo));
    if (email) entries.email = email;
    await this.ctx.storage.put(entries);
    await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    return true;
  }

  async #strip(name, count) {
    const stored = await this.ctx.storage.get(Array.from({ length: count }, (_, i) => `${name}${i}`));
    return [...Array(count).keys()].map((i) => stored.get(`${name}${i}`));
  }

  // What anyone holding the link may see. The email address never leaves.
  async view() {
    const info = await this.ctx.storage.get("info");
    if (!info) return null;
    const { layout, design, kind, memes, hide, count, done, message } = info;
    return {
      layout,
      design,
      kind,
      memes,
      message,
      first: hide && !done ? null : await this.#strip("first", count),
      second: done ? await this.#strip("second", count) : null,
    };
  }

  // The second half can be added once. Returns the address to notify, which is then forgotten.
  async reply(photos, message) {
    const info = await this.ctx.storage.get("info");
    if (!info) return { status: 404 };
    if (info.done) return { status: 409 };
    if (photos.length !== info.count) return { status: 400 };
    const entries = { info: { ...info, done: true, message } };
    photos.forEach((photo, i) => (entries[`second${i}`] = photo));
    await this.ctx.storage.put(entries);
    const email = await this.ctx.storage.get("email");
    await this.ctx.storage.delete("email");
    await this.ctx.storage.setAlarm(Date.now() + KEEP_MS); // time for the first person to collect it
    return { status: 200, email };
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

// The wall is one object. A short index (who, when, token, approved) is kept apart from the pictures.
// A new picture waits for the owner (WALL_ADMIN) to accept it; only accepted ones are shown.
export class Wall extends DurableObject {
  // Accepted pictures stay until the owner (or their sender) takes them down; only a safety limit of WALL_MAX
  // applies. Waiting ones that nobody has answered expire after KEEP_MS. A flood of waiting pictures can never
  // push accepted ones off the wall.
  async #prune(index) {
    const approved = new Set(index.filter((e) => e.approved).slice(-WALL_MAX).map((e) => e.id));
    const waiting = new Set(index.filter((e) => !e.approved && e.at >= Date.now() - KEEP_MS).slice(-PENDING_MAX).map((e) => e.id));
    const kept = index.filter((e) => approved.has(e.id) || waiting.has(e.id));
    const gone = index.filter((e) => !approved.has(e.id) && !waiting.has(e.id));
    if (gone.length) await this.ctx.storage.delete(gone.map((e) => `p:${e.id}`));
    const oldest = kept.find((e) => !e.approved);
    if (oldest) await this.ctx.storage.setAlarm(oldest.at + KEEP_MS);
    return kept;
  }

  async add(photo, name, ratio, pairId) {
    const index = (await this.ctx.storage.get("index")) ?? [];
    const entry = { id: crypto.randomUUID(), at: Date.now(), name, ratio, pairId, token: crypto.randomUUID(), approved: false };
    index.push(entry);
    await this.ctx.storage.put(`p:${entry.id}`, photo);
    await this.ctx.storage.put("index", await this.#prune(index));
    return { id: entry.id, token: entry.token };
  }

  // Newest first, without the removal tokens. `all` (for the owner) also lists the ones still waiting.
  async view(all = false) {
    const index = ((await this.ctx.storage.get("index")) ?? []).filter((e) => e.approved || (all && e.at >= Date.now() - KEEP_MS));
    const photos = await this.ctx.storage.get(index.map((e) => `p:${e.id}`));
    return index.map(({ id, at, name, ratio, pairId, approved }) => ({ id, at, name, ratio, pairId, approved, src: photos.get(`p:${id}`) })).reverse();
  }

  async approve(id) {
    const index = (await this.ctx.storage.get("index")) ?? [];
    const entry = index.find((e) => e.id === id);
    if (!entry) return false;
    entry.approved = true;
    await this.ctx.storage.put("index", await this.#prune(index));
    return true;
  }

  // The person who added it, or the site's owner, can take a picture down.
  async remove(id, token, admin) {
    const index = (await this.ctx.storage.get("index")) ?? [];
    const at = index.findIndex((e) => e.id === id && (admin || e.token === token));
    if (at < 0) return false;
    index.splice(at, 1);
    await this.ctx.storage.delete(`p:${id}`);
    await this.ctx.storage.put("index", index);
    return true;
  }

  async alarm() {
    await this.ctx.storage.put("index", await this.#prune((await this.ctx.storage.get("index")) ?? []));
  }
}

// Every message is its own key, ordered by time, so no single value grows past the storage limit.
export class Inbox extends DurableObject {
  async add(entry) {
    const id = crypto.randomUUID();
    const at = Date.now();
    await this.ctx.storage.put(`s:${String(at).padStart(15, "0")}:${id}`, { id, at, ...entry });
    const all = await this.ctx.storage.list({ prefix: "s:" });
    if (all.size > SUGGESTIONS_MAX) await this.ctx.storage.delete([...all.keys()].slice(0, all.size - SUGGESTIONS_MAX));
    return id;
  }

  // Newest first.
  async view() {
    return [...(await this.ctx.storage.list({ prefix: "s:", reverse: true })).values()];
  }

  async remove(id) {
    const key = [...(await this.ctx.storage.list({ prefix: "s:" })).keys()].find((k) => k.endsWith(`:${id}`));
    return key ? this.ctx.storage.delete(key) : false;
  }
}

function fail(status, error) {
  return Response.json({ error }, { status });
}

const mailOn = (env) => Boolean(env.MAIL_URL && env.MAIL_KEY);

// The mailer (mailer.gs) writes the words itself; it only gets an address and a link to our site.
async function notify(env, to, id) {
  const response = await fetch(env.MAIL_URL, {
    method: "POST",
    body: JSON.stringify({ key: env.MAIL_KEY, to, link: `${env.ALLOWED_ORIGIN}/booth/turns?pair=${id}` }),
  });
  if (!response.ok || !(await response.json()).ok) throw new Error(`Mail was not sent (${response.status})`);
}

async function limited(limiter, request) {
  const { success } = await limiter.limit({ key: request.headers.get("CF-Connecting-IP") ?? "unknown" });
  return !success;
}

async function room(request, url, env) {
  const match = url.pathname.match(ROUTE);
  if (!match) return fail(404, "Not found");
  if (request.headers.get("Upgrade") !== "websocket") return fail(426, "WebSocket only");
  // Browsers always send Origin on WebSockets and CORS does not apply to them, so check here.
  if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return fail(403, "Origin not allowed");
  if (!["host", "guest"].includes(url.searchParams.get("role")) || !CLIENT_ID.test(url.searchParams.get("cid") ?? ""))
    return fail(400, "Bad role or id");
  if (await limited(env.JOINS, request)) return fail(429, "Too many tries, wait a minute");
  return env.ROOMS.getByName(match[1]).fetch(request);
}

async function wall(request, url, env) {
  const id = url.pathname.match(WALL_ROUTE)[1];
  const room = env.WALL.getByName("wall");
  const token = request.headers.get("X-Wall-Token") ?? "";
  // shortcut: a plain string compare, safe enough because guesses are rate limited per address; use a long key.
  const admin = Boolean(env.WALL_ADMIN) && token === env.WALL_ADMIN;
  if (request.method === "GET" && !id) return Response.json(await room.view());
  if (request.method === "GET" && id === "all") return admin ? Response.json(await room.view(true)) : fail(403, "Wrong key");
  if (request.method === "POST" && id && id !== "all") {
    if (!admin) return fail(403, "Wrong key");
    return (await room.approve(id)) ? Response.json({ ok: true }) : fail(404, "That picture isn't there any more");
  }
  if (request.method === "DELETE" && id && id !== "all")
    return (await room.remove(id, token, admin)) ? Response.json({ ok: true }) : fail(404, "That picture isn't on the wall, or the key is wrong");
  if (request.method === "POST" && !id) {
    if (!(Number(request.headers.get("Content-Length")) <= WALL_PHOTO_CHARS + 2000)) return fail(413, "That picture is too big");
    const body = await request.json().catch(() => null);
    const photo = body?.photo;
    if (typeof photo !== "string" || photo.length > WALL_PHOTO_CHARS || !PHOTO.test(photo)) return fail(400, "That picture can't go on the wall");
    const name = typeof body.name === "string" ? body.name.trim().replace(/^@/, "") : "";
    if (name && !HANDLE.test(name)) return fail(400, "Names can use letters, numbers, dots and underscores");
    const ratio = Number(body.ratio);
    if (!(ratio >= 0.2 && ratio <= 5)) return fail(400, "That picture can't go on the wall");
    const pairId = typeof body.pairId === "string" && /^[0-9a-f-]{36}$/.test(body.pairId) ? body.pairId : "";
    return Response.json(await room.add(photo, name, Math.round(ratio * 1000) / 1000, pairId), { status: 201 });
  }
  return fail(405, "Not allowed");
}

const clean = (value, max) => (typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max) : "");

async function suggestions(request, url, env) {
  const id = url.pathname.match(SUGGESTION_ROUTE)[1];
  const inbox = env.INBOX.getByName("inbox");
  const admin = Boolean(env.WALL_ADMIN) && request.headers.get("X-Wall-Token") === env.WALL_ADMIN;
  if (request.method === "POST" && !id) {
    if (!(Number(request.headers.get("Content-Length")) <= 4000)) return fail(413, "That message is too long");
    const body = await request.json().catch(() => null);
    const kind = SUGGESTION_KINDS.includes(body?.kind) ? body.kind : "suggestion";
    const message = clean(body?.message, SUGGESTION_CHARS);
    if (message.length < 3) return fail(400, "Write a little more first");
    if (typeof body.message === "string" && body.message.trim().length > SUGGESTION_CHARS) return fail(400, `Keep it under ${SUGGESTION_CHARS} characters`);
    const entry = { kind, message, contact: clean(body.contact, 80), page: clean(body.page, 200), device: clean(body.device, 300) };
    return Response.json({ id: await inbox.add(entry) }, { status: 201 });
  }
  if (!admin) return fail(403, "Wrong key");
  if (request.method === "GET" && !id) return Response.json(await inbox.view());
  if (request.method === "DELETE" && id) return (await inbox.remove(id)) ? Response.json({ ok: true }) : fail(404, "That message isn't there any more");
  return fail(405, "Not allowed");
}

async function api(request, url, env, ctx) {
  if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return fail(403, "Origin not allowed");
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  const writing = request.method === "PUT" || request.method === "POST" || request.method === "DELETE";
  // Saving is far more costly than reading, so it has its own, tighter limit.
  if (await limited(writing ? env.SAVES : env.JOINS, request)) return fail(429, "Too many tries, wait a minute");
  if (url.pathname === "/features") return Response.json({ mail: mailOn(env) });
  if (WALL_ROUTE.test(url.pathname)) return wall(request, url, env);
  if (SUGGESTION_ROUTE.test(url.pathname)) return suggestions(request, url, env);

  const id = url.pathname.match(PAIR_ROUTE)[1];
  const pair = env.PAIRS.getByName(id);

  if (request.method === "GET") {
    const view = await pair.view();
    return view ? Response.json(view) : fail(404, "This strip isn't here. Links last 14 days.");
  }
  if (!writing || request.method === "DELETE") return fail(405, "Not allowed");

  const length = Number(request.headers.get("Content-Length"));
  if (!(length <= MAX_BODY_BYTES)) return fail(413, "Those photos are too big");
  const body = await request.json().catch(() => null);
  if (!isStrip(body?.photos)) return fail(400, "Those photos can't be saved");

  if (request.method === "PUT") {
    const { layout, design, hide, photos } = body;
    const kind = ["song", "meme"].includes(body.kind) ? body.kind : "regular";
    // Which drawn poses a meme strip copies; the website holds the pictures.
    const memes = Array.isArray(body.memes) && body.memes.length <= 4 && body.memes.every((i) => Number.isInteger(i) && i >= 0 && i < 100) ? body.memes : [];
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!NAME.test(layout) || !NAME.test(design)) return fail(400, "Unknown layout or design");
    if (email && (email.length > 254 || !EMAIL.test(email))) return fail(400, "That email address doesn't look right");
    const made = await pair.create({ layout, design, kind, memes, hide: hide === true, photos, email: mailOn(env) ? email : "" });
    return made ? Response.json({ ok: true }, { status: 201 }) : fail(409, "That link is already taken");
  }

  const message = typeof body.message === "string" ? body.message.replace(/\s+/g, " ").trim().slice(0, 60) : "";
  const { status, email } = await pair.reply(body.photos, message);
  if (status === 404) return fail(404, "This strip isn't here. Links last 14 days.");
  if (status === 409) return fail(409, "Someone already added the other half");
  if (status === 400) return fail(400, "Wrong number of photos");
  // Sending happens after the answer; a mail problem never loses the photos.
  if (email && mailOn(env)) ctx.waitUntil(notify(env, email, id).catch(console.error));
  return Response.json({ ok: true });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const isApi = url.pathname === "/features" || PAIR_ROUTE.test(url.pathname) || WALL_ROUTE.test(url.pathname) || SUGGESTION_ROUTE.test(url.pathname);
    let response;
    try {
      response = isApi ? await api(request, url, env, ctx) : await room(request, url, env);
    } catch (err) {
      // A free daily limit was reached, or Cloudflare is having trouble: answer cleanly.
      console.error(err);
      response = fail(503, "The booth is full right now, try again later");
    }
    if (!isApi) return response;
    const headers = new Headers(response.headers);
    headers.set("Access-Control-Allow-Origin", env.ALLOWED_ORIGIN);
    headers.set("Access-Control-Allow-Methods", "GET, PUT, POST, DELETE");
    headers.set("Access-Control-Allow-Headers", "Content-Type, X-Wall-Token");
    headers.set("Cache-Control", "no-store");
    return new Response(response.body, { status: response.status, headers });
  },
};
