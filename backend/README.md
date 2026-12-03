# motio backend

Runs the **live shared strip**. Two people join a room from a link, see each other's camera and take
photos together. Solo strips and flipbooks never touch this server.

A Cloudflare Worker (`src/index.js`) with one Durable Object per room. It only relays messages over a
WebSocket. **Nothing is stored**: no database, no photos on disk, no accounts.

Live video goes directly between the two browsers (WebRTC). Finished photos pass through the room.

## Run, test, deploy

    npm install
    npm run dev     # http://localhost:8787
    npm test        # real Workers runtime, on your machine

For the website in development no setting is needed. To go live:

1. Create a free Cloudflare account.
2. Set `ALLOWED_ORIGIN` in `wrangler.jsonc` to the site's address.
3. `npx wrangler login`, then `npm run deploy`.
4. Build the website with `NEXT_PUBLIC_BOOTH_API=https://<your-worker>.workers.dev`.

The website must be served over HTTPS, or browsers refuse the camera.

## Protocol

`GET /rooms/:uuid?role=host|guest&cid=:uuid` upgraded to a WebSocket. The server sends
`{ type: "peers", count }`, `{ type: "full" }` or `{ type: "replaced" }` (your own newer connection took
over), closing after the last two. Every message from a person (up to 400,000 characters) is forwarded
to the other one.

## Staying free

Cloudflare free plan, as published in December 2026 (check their pricing pages again before relying
on this): 100,000 requests a day, resetting at 00:00 UTC. Going over causes errors, not a bill.
A session is two connections plus a few dozen messages, and incoming WebSocket messages are billed
at a fraction of a request, so the daily allowance covers thousands of sessions.
Idle rooms hibernate and cost nothing. There is no storage to fill up.

## Known limits

- **No TURN relay.** Only a free STUN server is used, so on some networks (often mobile data or
  office Wi-Fi) the live video cannot connect. Photos still arrive. Adding Cloudflare Realtime TURN
  fixes this; check its free allowance first.
- Anyone with the link can take the second seat.
- Joining is limited to 20 attempts a minute per IP address.
- The origin check stops other websites, not scripts.
