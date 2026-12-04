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

async function api(request, url, env, ctx) {
  if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return fail(403, "Origin not allowed");
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  const writing = request.method === "PUT" || request.method === "POST";
  // Saving is far more costly than reading, so it has its own, tighter limit.
  if (await limited(writing ? env.SAVES : env.JOINS, request)) return fail(429, "Too many tries, wait a minute");
  if (url.pathname === "/features") return Response.json({ mail: mailOn(env) });

  const id = url.pathname.match(PAIR_ROUTE)[1];
  const pair = env.PAIRS.getByName(id);

  if (request.method === "GET") {
    const view = await pair.view();
    return view ? Response.json(view) : fail(404, "This strip isn't here. Links last 14 days.");
  }
  if (!writing) return fail(405, "Not allowed");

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
    const isApi = url.pathname === "/features" || PAIR_ROUTE.test(url.pathname);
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
    headers.set("Access-Control-Allow-Methods", "GET, PUT, POST");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Cache-Control", "no-store");
    return new Response(response.body, { status: response.status, headers });
  },
};
