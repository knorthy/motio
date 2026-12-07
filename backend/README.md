# motio backend

Runs the two **shared strip** modes. Solo strips and flipbooks never touch this server.

A Cloudflare Worker (`src/index.js`) with two kinds of Durable Object:

- **Live, together** (`Room`): relays messages between two people over a WebSocket. Nothing is stored.
  Live video goes directly between the two browsers (WebRTC).
- **Take turns** (`Pair`): stores one half of a strip, then the other half and a note. Everything is
  deleted 14 days after the last half was added. An optional email address is used for one notice and
  then deleted.

## Run, test, deploy

    npm install
    npm run dev     # http://localhost:8787
    npm test        # real Workers runtime, on your machine; no mail is sent

For the website in development no setting is needed. To go live:

1. Create a free Cloudflare account.
2. Set `ALLOWED_ORIGIN` in `wrangler.jsonc` to the site's address.
3. `npx wrangler login`, then `npm run deploy`.
4. Build the website with `NEXT_PUBLIC_BOOTH_API=https://<your-worker>.workers.dev`.

The website must be served over HTTPS, or browsers refuse the camera.

## Switching on the email notice (optional, free)

Without this, take-turns works and the site says to check the link later.

1. Open https://script.google.com, make a new project and paste in `mailer.gs`.
2. Project settings, Script properties: add `MAIL_KEY` with a long random value.
3. Deploy, New deployment, Web app. Execute as **Me**, who has access **Anyone**. Allow it to send mail.
4. Give the Worker both values:

       npx wrangler secret put MAIL_URL    # the web app address ending in /exec
       npx wrangler secret put MAIL_KEY    # the same value as in step 2

   To try it locally, add both lines to `.dev.vars` instead (it is gitignored).

Mail comes from the Google account that deployed the script, so recipients see that address. Use a
separate account if you do not want yours shown. The limit is 100 emails a day.

## Protocol

`GET /rooms/:uuid?role=host|guest&cid=:uuid` upgraded to a WebSocket. The server sends
`{ type: "peers", count }`, `{ type: "full" }` or `{ type: "replaced" }` (your own newer connection took
over), closing after the last two. Every message from a person (up to 400,000 characters) is forwarded
to the other one.

All other routes require the site's `Origin`:

| Route | Body | Result |
|-------|------|--------|
| `GET /features` | | `{ mail }`: whether notices can be sent |
| `PUT /pairs/:uuid` | `{ layout, design, kind, memes, hide, email, photos }` | 201, or 409 if taken |
| `GET /pairs/:uuid` | | `{ layout, design, kind, memes, message, first, second }` |
| `POST /pairs/:uuid` | `{ photos, message }` | adds the second half once, then 409 |
| `GET /wall` | | the accepted wall strips |
| `POST /wall` | `{ photo, ratio, name }` | sends a small JPEG for review (waits until accepted) |
| `DELETE /wall/:uuid` | header `X-Wall-Token` | removes a strip: its sender's key, or the owner's |
| `GET /wall/all`, `POST /wall/:uuid` | header `X-Wall-Token` = `WALL_ADMIN` | owner only: list everything, accept one |
| `POST /suggestions` | `{ kind, message, contact, page, device }` | sends feedback (`kind: "feedback"`) or a suggestion; message up to 1,000 characters |
| `GET /suggestions`, `DELETE /suggestions/:uuid` | header `X-Wall-Token` = `WALL_ADMIN` | owner only: read them (newest first, last 500 kept), delete one |

Photos are 2 to 4 JPEG data URLs, each up to 400,000 characters. `first` is null while a surprise.

## The wall and its owner key

People can send a strip for the public wall. It stays hidden until the owner accepts it on the website's
`/moderate` page. Accepted strips stay until they are taken down (at most 100 are kept, oldest dropped first); ones
nobody has answered are deleted after 14 days. Set the owner's key once (use a long random one), and keep it to yourself:

    npx wrangler secret put WALL_ADMIN

Without it, nothing can be accepted and the wall stays empty. For local work, put `WALL_ADMIN=...` in
`.dev.vars`. The page itself is not secret; the backend sends nothing without the key.

## Staying free

Cloudflare free plan, as seen in December 2026 (check their pricing pages again before relying on
this): 100,000 requests a day, resetting at 00:00 UTC, and 5 GB of Durable Object storage. Going over
causes errors, not a bill. A live session is two connections plus a few dozen messages, and idle rooms
hibernate. A take-turns strip is under 1 MB and lasts at most about four weeks.

## Known limits

- **No TURN relay.** Only a free STUN server is used, so on some networks (often mobile data or
  office Wi-Fi) the live video cannot connect. Photos still arrive. Adding Cloudflare Realtime TURN
  fixes this; check its free allowance first.
- Anyone with a link can take the second seat, add the second half, or view a stored strip.
- Per IP address, each minute: 20 joins or reads and 5 saves. Someone using many addresses could
  still fill the storage or use up the day's emails.
- The origin check stops other websites, not scripts.
