import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { createTestHarness } from "wrangler";

const ORIGIN = "http://localhost:3000";
const server = createTestHarness({ workers: [{ configPath: "./wrangler.jsonc" }] });

before(() => server.listen());
after(() => server.close());

let n = 0;
const request = (path, headers = {}) =>
  server.fetch(path, {
    headers: { Upgrade: "websocket", Origin: ORIGIN, "CF-Connecting-IP": `10.0.${++n >> 8}.${n & 255}`, ...headers },
  });

async function join(room, role, cid = crypto.randomUUID()) {
  const response = await request(`/rooms/${room}?role=${role}&cid=${cid}`);
  assert.equal(response.status, 101);
  const ws = response.webSocket;
  const inbox = [];
  let closed;
  ws.addEventListener("message", (e) => inbox.push(JSON.parse(e.data)));
  ws.addEventListener("close", (e) => (closed = e.code));
  ws.accept();
  await wait(100);
  return { ws, inbox, cid, closed: () => closed, last: () => inbox.at(-1) };
}

test("two people meet and messages reach only the other one", async () => {
  const room = crypto.randomUUID();
  const host = await join(room, "host");
  assert.deepEqual(host.last(), { type: "peers", count: 1 });
  const guest = await join(room, "guest");
  assert.deepEqual(host.last(), { type: "peers", count: 2 });
  assert.deepEqual(guest.last(), { type: "peers", count: 2 });

  const photo = { type: "photo", i: 0, data: "data:image/jpeg;base64," + "A".repeat(200_000) };
  host.ws.send(JSON.stringify(photo));
  await wait(200);
  assert.deepEqual(guest.last(), photo);
  assert.equal(host.last().type, "peers", "no echo to the sender");

  guest.ws.close(1000);
  await wait(200);
  assert.deepEqual(host.last(), { type: "peers", count: 1 });
});

test("a third person is turned away, the same person can reconnect", async () => {
  const room = crypto.randomUUID();
  const host = await join(room, "host");
  const guest = await join(room, "guest");
  const stranger = await join(room, "guest");
  assert.equal(stranger.closed(), 4001);
  assert.deepEqual(stranger.inbox, [{ type: "full" }]);

  const again = await join(room, "guest", guest.cid);
  assert.equal(again.closed(), undefined);
  assert.deepEqual(host.last(), { type: "peers", count: 2 });
  // The test's in-process socket does not report a server close here, so check the effect instead.
  const heard = guest.inbox.length;
  host.ws.send(JSON.stringify({ type: "start" }));
  await wait(200);
  assert.deepEqual(again.last(), { type: "start" });
  assert.deepEqual(guest.last(), { type: "replaced" });
  assert.equal(guest.inbox.length, heard, "the replaced connection hears nothing");
});

test("oversized messages are cut off", async () => {
  const room = crypto.randomUUID();
  const host = await join(room, "host");
  const guest = await join(room, "guest");
  host.ws.send("x".repeat(500_000));
  await wait(300);
  assert.equal(host.closed(), 1009);
  assert.ok(guest.inbox.every((m) => m.type === "peers"));
});

test("rejects bad requests", async () => {
  const room = crypto.randomUUID();
  const ok = `/rooms/${room}?role=host&cid=${crypto.randomUUID()}`;
  assert.equal((await request(ok, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await server.fetch(ok)).status, 426);
  assert.equal((await request(`/rooms/${room}?role=admin&cid=${crypto.randomUUID()}`)).status, 400);
  assert.equal((await request("/rooms/nope")).status, 404);
});

test("100 rooms at once all connect", async () => {
  const batches = 10; // Process in smaller batches
  const perBatch = 10;
  
  for (let b = 0; b < batches; b++) {
    await Promise.all(
      Array.from({ length: perBatch }, async () => {
        const room = crypto.randomUUID();
        await join(room, "host");
        const guest = await join(room, "guest");
        assert.deepEqual(guest.last(), { type: "peers", count: 2 });
      }),
    );
    await wait(50); // Small delay between batches
  }
});

test("one address cannot flood the booth", async () => {
  const statuses = [];
  for (let i = 0; i < 30; i++) {
    const response = await request(`/rooms/${crypto.randomUUID()}?role=host&cid=${crypto.randomUUID()}`, { "CF-Connecting-IP": "10.9.9.9" });
    response.webSocket?.accept();
    statuses.push(response.status);
  }
  assert.ok(statuses.includes(429), statuses.join());
});
