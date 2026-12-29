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
- Direct visits and early skips use Soft pop by default. Open `/#entrances`
  to choose Scan in or Soft pop for this browser. Preview either on its own
  with `/skip#scan-in` or `/skip#soft-pop` without changing the saved choice.
  The full Power On sequence runs as usual.
- Open `/#greetings` to compare the greeting animations with Soft pop.
  Use Replay, Half speed or the slider to inspect each entrance.
  This study leaves the live homepage and browser preferences unchanged.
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
running app and return to DOS. At the prompt, Up recalls earlier commands,
and Down returns to your draft. Exiting DOS clears the 32-entry history.
Chat messages, raw transaction arguments and hex dump arguments
are excluded.

- `RALLY` starts a paddle duel. Move with W and S, the arrow keys, or a
  drag on the CRT. Space, Enter or a tap serves.
- `HOP` starts a side-scroller. Tap the glass or press Space to jump.
  Jump again in the air to reach the high coins. Pink hearts shield a
  crash. Every ten coins give you four seconds of magnetic boots.

Both games pause with P or when you switch tabs. Tap or press P to resume.
Escape also returns to DOS from either game.

`ELIZA` runs a conversation inside the CRT.
`CLASSIC` at its prompt opens Joseph Weizenbaum’s 1966 DOCTOR script.
Type `DOCTOR` at the DOS prompt or visit `/#doctor` to start there directly.
`BASIC` at either ELIZA prompt selects the 1977 adaptation. Both historical
versions run entirely in the browser. Switching versions starts a fresh
session. Only the modern version sends messages to the AI endpoint.

The 1966 interpreter follows [Anthony and Max Hay’s reconstruction](https://github.com/anthay/ELIZA)
and uses Anthony Hay’s transcription of the published DOCTOR rules, with
the six duplicated lines in the print edition commented out. Each session
has its own reply counters and memory queue. For a quick demonstration,
try `my robot dances`, then `ok`, then `hmm`.

The AI endpoint uses IP-based counters in memory for
rate limiting. The broadcast command never contacts ELIZA.
When a reply ends in ↓, press Enter or Down Arrow, or
tap the glass to continue. Switching tabs or views keeps the program on
screen. `BYE` returns to DOS. The screen also works offline once loaded.
Missing API configuration or exhausted credits select classic mode for
the session. Temporary failures keep the AI conversation intact. Type
`RETRY` to resend the missed turn, ask a new question, or choose `CLASSIC`
to stay local. There are no automatic retries.

The authenticated, same-origin `POST /api/eliza` handler runs in Node
middleware. Set `OPENAI_KEY` as a sensitive Vercel variable only where you
want online replies. Each turn sends the latest message and up to three
previous exchanges to the OpenAI Responses API with `store: false`.
Sessions live in browser memory. Leaving the program discards them.
The response limit and per-instance throttles reduce usage. They do
not enforce a global spending cap.

## CRT utilities

Open `/#dos` for the directory or `/#eliza` for the chat. In the directory,
tap an app or press its number to open it. Enter or Down advances, Up goes back,
and Escape or Ctrl+C returns to DOS. The shortcuts use literal matches
and never take commands or transaction data from a URL.

- `FEES`, `BLOCK 0`, `TX <txid>`, `CONVERT $5`, and `PING` use public
  mempool.space endpoints. FEES uses the precise feed, with rates in ₿/vb
  to three decimal places. CONVERT accepts `₿1`, `1 sat`, or `0.00000001 BTC`
  for the same amount. PING times four HTTPS requests.
  `NSLOOKUP example.org` and `PING dns.google` use Google Public DNS. The chosen
  provider sees the connection and requested public data.
- `CALC (21+3)*4`, `HEXDUMP Hello` and `VER` run locally.
  `TYPE WHITEPAPER.TXT` loads the text from the site. `TYPE 10` jumps
  to Privacy. Tap Down to turn one page or hold it to skim. Releasing
  the key stops on the current page. This text edition omits diagrams.
- `DECODE` parses raw Bitcoin transaction hex locally. `BROADCAST DEMO`
  rehearses the workflow entirely offline with a fictitious input.
  `BROADCAST` accepts already signed mainnet hex, up to 100 kB. It never
  requests signing keys. Verify the outputs, network and fee in your wallet.
  No previous outputs are fetched, so the fee and signatures cannot be
  verified here. Only after reviewing and manually typing SEND followed by
  Enter does the browser POST the signed transaction directly to
  mempool.space. That service can see the connection IP and transaction.
  There is no proxy, automatic retry, or subsequent lookup. A timeout
  can mean the transaction was sent. Check your wallet before retrying.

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
