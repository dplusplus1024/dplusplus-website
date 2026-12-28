# D++ website

The D++ homepage, Power On intro and 27 project pages. This is a draft. The
project tools use preview data. Payment handling, Lightning addresses and
NIP-05 stay with the existing service.

## Run locally

Use Node.js 24. Run `npm ci`, `npm run build` and `npm test`. Serve `dist` on
loopback, for example with `python -m http.server 8080 --bind 127.0.0.1 --directory dist`.
A static server omits Vercel's preview gate. Use `/?skip` to skip the intro
locally. On Vercel, `/skip` opens the same page with autoplay off.

## Edit the site

- `site/home.html` contains the homepage, project index and styles.
- The greeting defaults to plain text. Use `/?highlight=1` or
  `/skip?highlight=1` to preview the green frame on desktop. The choice
  applies only to that URL. The frame styles live in `intro/intro.css`.
- `site/footer.css` is included in the homepage and each project document.
- Replay replaces the X profile link at the right end of the homepage footer.
  Compare `/skip` with `/skip?replay=left` and `/skip?replay=right` to
  try either gradient corner without waiting for the intro.
- `site/router.js`, `site/search.js` and `site/ticker.js` handle navigation,
  search and the network ticker. The ticker can use saved values offline.
- `site/projects/` holds each project document. The build embeds its
  full-size illustration in a text file, fetched on selection and loaded
  into the sandboxed project frame. The index loads separate thumbnails.
- `intro/score.js` controls timing. The WebGL player and its Three.js
  dependency are bundled locally. Browsers without WebGL 2 request
  `/dplus-frames.html` on demand. To update the recording after changing
  the 3D scene, install Chrome and Playwright locally, run
  `node intro/render-sequence.cjs` and rebuild.

## The little computer

Type `DIR` or `ls` on the homepage to list the apps. Press Ctrl+C to quit any
running app and return to DOS.

- `RALLY` starts a paddle duel. Move with W and S, the arrow keys, or a
  drag on the CRT. Space, Enter or a tap serves.
- `HOP` starts a side-scroller. Tap the glass or press Space to jump.
  Jump again in the air to reach the high coins. Pink hearts shield a
  crash. Every ten coins give you four seconds of magnetic boots.

Both games pause with P or when you switch tabs. Tap or press P to resume.
Escape also returns to DOS from either game.

`ELIZA` runs a conversation inside the CRT.
`CLASSIC` at its prompt selects the local 1977 BASIC port before any
message is sent. When a reply ends in ↓, press Enter or Down Arrow, or
tap the glass to continue. Switching tabs or views keeps the program on
screen. `BYE` returns to DOS. The screen also works offline once loaded.
A static server or an unavailable API selects classic mode on the first reply.

The authenticated, same-origin `POST /api/eliza` handler runs in Node
middleware. Set `OPENAI_KEY` as a sensitive Vercel variable only where you
want online replies. Each turn sends the latest message and up to three
previous exchanges to the OpenAI Responses API with `store: false`.
Sessions live in browser memory. Leaving the program discards them.
The response limit and per-instance throttles reduce usage. They do
not enforce a global spending cap.

## Preview deployment

The Vercel project runs `npm run build` and serves only `dist`. Keep
`DPLUSPLUS_PREVIEW_PASSWORD` set as a sensitive server-side variable on both
Production and Preview. A missing value blocks access. To rotate the
password, change the variable and redeploy. Sessions last seven days and
are scoped to one host. Older deployments retain the values used when
they were built.

For a temporary share link, generate 32 random bytes encoded as base64url.
Set the sensitive Vercel variable `DPLUSPLUS_PREVIEW_SHARE` to the expiration time
in Unix seconds, a dot and the lowercase SHA-256 hex digest of that encoded
string. Redeploy and share `/?share=<encoded-string>#whois` privately. Anyone
with the link can view the entire preview until expiry. The redirect removes
the query and keeps the page fragment. To revoke access early on the current
deployment, remove or rotate the variable and redeploy. Keep the link itself
out of Git. The password gate works without this optional variable.

The password protects the deployed draft. The GitHub source and artwork
are public. Keep credentials, development exports and any private work out
of this repository. Leave the existing live domains in place until launch.
