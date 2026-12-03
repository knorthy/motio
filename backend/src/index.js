import { DurableObject } from "cloudflare:workers";

// A live booth for two. The room only passes messages between them (connection setup for the
// live video, "start", and each finished photo). Nothing is stored.
const MAX_MESSAGE_CHARS = 400_000;
const ROUTE = /^\/rooms\/([0-9a-f-]{36})$/;
const CLIENT_ID = /^[0-9a-f-]{36}$/;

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

function fail(status, error) {
  return Response.json({ error }, { status });
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const match = url.pathname.match(ROUTE);
      if (!match) return fail(404, "Not found");
      if (request.headers.get("Upgrade") !== "websocket") return fail(426, "WebSocket only");
      // Browsers always send Origin on WebSockets and CORS does not apply to them, so check here.
      if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return fail(403, "Origin not allowed");
      if (!["host", "guest"].includes(url.searchParams.get("role")) || !CLIENT_ID.test(url.searchParams.get("cid") ?? ""))
        return fail(400, "Bad role or id");
      const { success } = await env.JOINS.limit({ key: request.headers.get("CF-Connecting-IP") ?? "unknown" });
      if (!success) return fail(429, "Too many tries, wait a minute");
      return await env.ROOMS.getByName(match[1]).fetch(request);
    } catch (err) {
      // A free daily limit was reached, or Cloudflare is having trouble: answer cleanly.
      console.error(err);
      return fail(503, "The booth is full right now, try again later");
    }
  },
};
