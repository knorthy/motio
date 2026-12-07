import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { createTestHarness } from "wrangler";

const ORIGIN = "http://localhost:3000";
const CONFIG = new URL("./.test-pairs.wrangler.json", import.meta.url);

// A stand-in for the mailer: nothing real is ever sent.
const mails = [];
const mailer = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    mails.push(JSON.parse(body));
    res.setHeader("Content-Type", "application/json").end(JSON.stringify({ ok: true }));
  });
});

let server;
before(async () => {
  await new Promise((done) => mailer.listen(0, "127.0.0.1", done));
  // The real config plus the two mail settings, which are secrets in production.
  const config = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
  Object.assign(config.vars, { MAIL_URL: `http://127.0.0.1:${mailer.address().port}/`, MAIL_KEY: "test-key", WALL_ADMIN: "owner-key" });
  writeFileSync(CONFIG, JSON.stringify(config));
  server = createTestHarness({ workers: [{ configPath: CONFIG }] });
  await server.listen();
});
after(async () => {
  await server?.close();
  mailer.close();
  rmSync(CONFIG, { force: true });
});

let n = 0;
async function api(path, method = "GET", body, headers = {}) {
  const text = body === undefined ? undefined : JSON.stringify(body);
  const response = await server.fetch(path, {
    method,
    body: text,
    headers: { Origin: ORIGIN, "CF-Connecting-IP": `10.1.${++n >> 8}.${n & 255}`, ...(text && { "Content-Length": String(Buffer.byteLength(text)) }), ...headers },
  });
  return { status: response.status, headers: response.headers, data: response.status === 204 ? null : await response.json() };
}

const photo = (letter) => `data:image/jpeg;base64,${letter.repeat(100)}`;
const half = (extra = {}) => ({ layout: "classic", design: "hearts", hide: false, photos: ["A", "B", "C", "D"].map(photo), ...extra });
const reply = (message = "miss you") => ({ photos: ["E", "F", "G", "H"].map(photo), message });

test("one half is saved, the other added once, and the first person is emailed", async () => {
  const id = crypto.randomUUID();
  assert.deepEqual((await api("/features")).data, { mail: true });
  assert.equal((await api(`/pairs/${id}`, "PUT", half({ email: "someone@example.com" }))).status, 201);

  const waiting = (await api(`/pairs/${id}`)).data;
  assert.deepEqual(waiting.first, half().photos);
  assert.equal(waiting.second, null);
  assert.ok(!JSON.stringify(waiting).includes("example.com"), "address is never shown");
  assert.equal(mails.length, 0);

  assert.equal((await api(`/pairs/${id}`, "POST", reply("  miss\n you  "))).status, 200);
  const done = (await api(`/pairs/${id}`)).data;
  assert.deepEqual(done.second, reply().photos);
  assert.equal(done.message, "miss you");
  await wait(500);
  assert.deepEqual(mails, [{ key: "test-key", to: "someone@example.com", link: `${ORIGIN}/booth/turns?pair=${id}` }]);

  assert.equal((await api(`/pairs/${id}`, "POST", reply("changed"))).status, 409);
  assert.equal((await api(`/pairs/${id}`, "PUT", half())).status, 409);
  assert.equal((await api(`/pairs/${id}`)).data.message, "miss you");
  await wait(300);
  assert.equal(mails.length, 1, "one notice only");
});

test("a surprise stays hidden until both halves are in", async () => {
  const id = crypto.randomUUID();
  await api(`/pairs/${id}`, "PUT", half({ hide: true }));
  assert.equal((await api(`/pairs/${id}`)).data.first, null);
  await api(`/pairs/${id}`, "POST", reply());
  assert.deepEqual((await api(`/pairs/${id}`)).data.first, half().photos);
});

test("the kind of strip and its poses are kept, junk is dropped", async () => {
  const good = `/pairs/${crypto.randomUUID()}`;
  await api(good, "PUT", half({ kind: "meme", memes: [0, 3, 5, 7] }));
  const kept = (await api(good)).data;
  assert.deepEqual([kept.kind, kept.memes], ["meme", [0, 3, 5, 7]]);
  const junk = `/pairs/${crypto.randomUUID()}`;
  await api(junk, "PUT", half({ kind: "<b>", memes: ["x", 500] }));
  const cleaned = (await api(junk)).data;
  assert.deepEqual([cleaned.kind, cleaned.memes], ["regular", []]);
});

test("bad saves are refused and other sites are shut out", async () => {
  const path = `/pairs/${crypto.randomUUID()}`;
  for (const bad of [
    half({ photos: [photo("A")] }),
    half({ photos: Array(5).fill(photo("A")) }),
    half({ photos: ["data:text/html;base64,AAAA", photo("B")] }),
    half({ photos: [`${photo("A")}"><script>`, photo("B")] }),
    half({ layout: "../x" }),
    half({ email: "not an address" }),
    null,
  ])
    assert.equal((await api(path, "PUT", bad)).status, 400, JSON.stringify(bad).slice(0, 80));
  assert.equal((await api(path, "PUT", half({ photos: [`data:image/jpeg;base64,${"A".repeat(450_000)}`, photo("B")] }))).status, 400);
  assert.equal((await api(path, "PUT", half({ junk: "x".repeat(2_000_000) }))).status, 413);
  assert.equal((await api(path)).status, 404);
  assert.equal((await api(path, "POST", reply())).status, 404);
  assert.equal((await api(path, "GET", undefined, { Origin: "https://evil.example" })).status, 403);
  const preflight = await api(path, "OPTIONS");
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), ORIGIN);

  const short = `/pairs/${crypto.randomUUID()}`;
  await api(short, "PUT", half());
  assert.equal((await api(short, "POST", { photos: [photo("E"), photo("F")] })).status, 400);
});

test("one address cannot fill the storage", async () => {
  const statuses = [];
  for (let i = 0; i < 12; i++) statuses.push((await api(`/pairs/${crypto.randomUUID()}`, "PUT", half(), { "CF-Connecting-IP": "10.8.8.8" })).status);
  assert.ok(statuses.includes(429), statuses.join());
});

test("a wall picture waits for the owner, who can accept or remove it; its sender can withdraw it", async () => {
  const wall = (extra = {}) => ({ photo: photo("W"), ratio: 0.333, name: "@tiff_a", ...extra });
  const owner = { "X-Wall-Token": "owner-key" };
  const added = await api("/wall", "POST", wall());
  assert.equal(added.status, 201);
  const { id, token } = added.data;

  assert.ok(!(await api("/wall")).data.some((p) => p.id === id), "not shown before it is accepted");
  assert.equal((await api("/wall/all")).status, 403);
  assert.equal((await api("/wall/all", "GET", undefined, { "X-Wall-Token": token })).status, 403, "a sender is not the owner");
  const waiting = (await api("/wall/all", "GET", undefined, owner)).data.find((p) => p.id === id);
  assert.equal(waiting.approved, false);
  assert.equal(waiting.name, "tiff_a");
  assert.ok(!JSON.stringify(waiting).includes(token), "the removal key never leaves");

  assert.equal((await api(`/wall/${id}`, "POST", undefined, { "X-Wall-Token": token })).status, 403);
  assert.equal((await api(`/wall/${id}`, "POST", undefined, owner)).status, 200);
  const shown = (await api("/wall")).data.find((p) => p.id === id);
  assert.equal(shown.src, photo("W"));
  assert.equal(shown.approved, true);

  assert.equal((await api("/wall", "POST", wall({ photo: "data:image/png;base64,AAAA" }))).status, 400);
  assert.equal((await api("/wall", "POST", wall({ name: "<script>" }))).status, 400);
  assert.equal((await api("/wall", "POST", wall({ ratio: 40 }))).status, 400);

  assert.equal((await api(`/wall/${id}`, "DELETE", undefined, { "X-Wall-Token": "nope" })).status, 404);
  assert.equal((await api(`/wall/${id}`, "DELETE", undefined, { "X-Wall-Token": token })).status, 200);
  assert.ok(!(await api("/wall/all", "GET", undefined, owner)).data.some((p) => p.id === id));

  const second = (await api("/wall", "POST", wall())).data.id;
  assert.equal((await api(`/wall/${second}`, "DELETE", undefined, owner)).status, 200, "the owner can reject one");
});

test("feedback and suggestions reach only the owner, who can delete them", async () => {
  const owner = { "X-Wall-Token": "owner-key" };
  const sent = await api("/suggestions", "POST", { kind: "feedback", message: "  Download didn't work on my iPad  ", contact: "@tiff_a", page: "/booth/strip", device: "Safari" });
  assert.equal(sent.status, 201);
  const { id } = sent.data;

  assert.equal((await api("/suggestions")).status, 403, "people can send, not read");
  assert.equal((await api("/suggestions", "GET", undefined, { "X-Wall-Token": "nope" })).status, 403);
  const mine = (await api("/suggestions", "GET", undefined, owner)).data.find((s) => s.id === id);
  assert.equal(mine.kind, "feedback");
  assert.equal(mine.message, "Download didn't work on my iPad");
  assert.equal(mine.contact, "@tiff_a");
  assert.equal(mine.page, "/booth/strip");
  assert.equal(typeof mine.at, "number");

  assert.equal((await api("/suggestions", "POST", { kind: "rant", message: "more stickers please" })).status, 201, "an unknown kind becomes a suggestion");
  assert.equal((await api("/suggestions", "GET", undefined, owner)).data[0].kind, "suggestion", "newest first");
  assert.equal((await api("/suggestions", "POST", { message: " " })).status, 400);
  assert.equal((await api("/suggestions", "POST", { message: "x".repeat(1001) })).status, 400);

  assert.equal((await api(`/suggestions/${id}`, "DELETE")).status, 403);
  assert.equal((await api(`/suggestions/${id}`, "DELETE", undefined, owner)).status, 200);
  assert.ok(!(await api("/suggestions", "GET", undefined, owner)).data.some((s) => s.id === id));
  assert.equal((await api(`/suggestions/${id}`, "DELETE", undefined, owner)).status, 404);
});
