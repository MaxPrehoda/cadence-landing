# cadencevoice.ai

Marketing site, docs and blog for **Cadence**, the macOS app that keeps every coding agent moving from one inbox. The app itself lives in [`voice-flow`](https://github.com/MaxPrehoda/voice-flow).

Plain HTML, CSS and JS with no build step, deployed on Vercel.

## Layout

| Path | What it is |
|---|---|
| `index.html` | Homepage (inline styles and scripts, including the live window in the hero and the iPhone waitlist form) |
| `demo/` | The live window in the homepage hero (see below) |
| `embed/` | The earlier Inbox demo and the recorder for the clips in `media/`; the homepage no longer uses it |
| `pricing.html` | Plans and checkout. Carries its own copy of the homepage's styles, like the homepage itself |
| `site.css`, `site.js` | The same look for every other page: palette, bar, footer, buttons, the sky heading (`.top` + `.deck`), lists (`.rows`), folding questions (`.qs`) and text pages (`.prose`). Change a shared style in `index.html`, `pricing.html` and here together |
| `drive.html` | Cadence Drive, built from the homepage's tiles |
| `guides/`, `compare/` | How-to guides and comparisons; `guides/guides.css` sits on top of `site.css` |
| `docs.html` + `docs/*.md` | Docs browser; pages are listed in `docs/index.json`. Edit the `.md`, then run `npm i --no-save marked@12.0.0 && node scripts/build-docs.mjs`. Each page has its own URL, `/docs/<id>`; a local preview uses `docs.html#/<id>` |
| `changelog.html` | What changed in each release |
| `faq.html`, `privacy.html`, `terms.html` | Secondary pages |
| `blog/` | Writing (Cadence Labs); `blog/blog.css` sits on top of `site.css` |
| `art/` | Pixel art and the social card (see below) |
| `media/` | Recorded clips of the app UI used on the homepage |
| `api/waitlist.js` | Vercel serverless function for the iPhone and Windows waitlists |
| `api/download.js` | `/download`, `/download/mac`, `/download/windows`: redirects to the newest installer |
| `download-v2.js` | Fills the download card from the latest GitHub release of this repo |
| `platform.js` | Points a Windows visitor's Download buttons at the right place |
| `windows.html` | Cadence for Windows: what's coming and the waitlist |
| `launch/windows/` | Unpublished Windows launch copy and its script (see below) |
| `launch/windows-preview/` | Unpublished "untested Windows preview" state and its script (see below) |
| `llms.txt`, `robots.txt`, `sitemap.xml` | Crawler and AI-search metadata |

## Art

The pixel art is sculpted, not drawn. Each scene is a small 3D world written for [ink-studio](https://github.com/siliconjungle/shapeshift-labs-ink-studio) (MIT), which bakes signed-distance solids into pixel-art splats and renders them: `art/ink/meadow.js` (the hero), `art/ink/harbour.js` and `art/ink/lighthouse.js`. ink-studio is not a dependency of the site; keep a checkout at `~/Developer/ink-studio` or point `INK_STUDIO` at one. It needs Node 18+, and `encode.sh` needs ffmpeg.

Every scene is rendered as a seamless 12-second loop at 12 frames a second, then packed as a lossless animated WebP at the picture's own pixel size (one art pixel is shown as about three screen pixels):

```sh
node art/ink/loop.js art/ink/meadow.js --out build/wide                                    && art/ink/encode.sh build/wide wide art/hero art/hero.png
node art/ink/loop.js art/ink/meadow.js --cam tall --w 1080 --h 2340 --px 3 --out build/tall && art/ink/encode.sh build/tall tall art/hero art/hero-tall.png
node art/ink/loop.js art/ink/harbour.js --w 1920 --h 800 --px 3 --out build/harbour        && art/ink/encode.sh build/harbour harbour art art/harbour.png
node art/ink/loop.js art/ink/lighthouse.js --w 640 --h 880 --px 2 --out build/lighthouse    && art/ink/encode.sh build/lighthouse lighthouse art art/lighthouse.png
```

`loop.js` is what makes a loop close on itself: it sets every swaying leaf and grass blade to a whole number of turns per loop (and uses a private copy of ink-studio's renderer with one sway factor changed from 1.3 to 4/3 so that works out), and moves what each scene marks itself: clouds drift, flower heads nod, boats bob, the lighthouse beam makes one turn. It renders frames in parallel and writes a `meta.json` with the picture's size and where the monitor's glass sits. A loop takes a few minutes to render.

The homepage's first screen is `art/evening.webp` (still: `art/evening.png`): `art/ink/dusk.js`, a sky made to sit on top of the harbour with the same camera, palette and pixel size, stacked on `art/ink/harbour.js` frame by frame, with the clouds painted over both by `art/ink/clouds.js` (change their places, sizes and shapes in its `CLOUDS` list; a full pass takes about 15 seconds). The clouds and bright stars keep to the sides because the headline sits in the middle. The stars, the Milky Way and the shooting stars are painted on the finished pixels (`marks.paint` in `dusk.js`), all in whole turns of the 12-second loop.

```sh
node art/ink/loop.js art/ink/dusk.js --w 1920 --h 820 --px 3 --out build/dusk
INK_CLOUDS=0 node art/ink/loop.js art/ink/harbour.js --w 1920 --h 800 --px 3 --out build/harbour   # about 15 minutes
ffmpeg -framerate 12 -i build/dusk/frame-%04d.png -framerate 12 -i build/harbour/frame-%04d.png -filter_complex "vstack,format=rgb24" -f rawvideo - \
  | node art/ink/clouds.js \
  | ffmpeg -y -f rawvideo -pix_fmt rgb24 -s 640x541 -framerate 12 -i - -c:v libwebp_anim -lossless 1 -compression_level 6 -loop 0 art/evening.webp
```

The meadow has two framings of the same scene: `art/hero/wide.webp` for wide screens and `art/hero/tall.webp`, a portrait framing with the desk low and open sky above, for phones and upright tablets. `hero-anim.js` shows the right one, lays the hero out (on tall screens: whole device pixels per art pixel, the status chips stacked between the copy and the monitor, and a hero as tall as that needs) and draws the live parts on a transparent canvas over the picture at the same pixel size: the terminal on the monitor, the toolbar dots, the typing, steam, birds, butterflies and falling leaves. The status chips play the same story as the monitor's toolbar dots (`PHASES` in `hero-anim.js`: questions get answered, work finishes, new work starts); hovering a chip rings its dot on the monitor. With reduced motion the still pictures (`art/hero.png`, `art/hero-tall.png`) stay.

The harbour and lighthouse start as stills (`art/harbour.png`, `art/lighthouse.png`); `art-anim.js` swaps in `art/harbour.webp` and `art/lighthouse.webp` when each is about to scroll into view.

`art/agents/` holds the agent logos for the "Works with" strip, the setup steps and the harbour band. Claude, Codex (OpenAI), Gemini, Cursor and Copilot are tiles built from [Simple Icons](https://simpleicons.org) (CC0); Amp, OpenCode, Grok, Pi and Omp are each project's own site icon. `art/founder.png` is Max's GitHub avatar at its native 23x23 grid (scale it by whole numbers with `image-rendering: pixelated`).

The social card `art/og.png` (1200x630) is a screenshot of `art/og-card.html`. Serve the repo locally, open that page at 1200x630 and screenshot it after editing.

## Look and words

Every page is dark and shares one design. Pages that list things or sell something open with a heading on the evening sky and one panel under it (`.top` and `.deck` in `site.css`); pages you read (docs, guides, posts, legal) are plain.

Write like `/pricing`: say what the reader does and what happens next, in short sentences and everyday words. Say what a feature does before using its name. Write "Option" for the key in sentences. No dashes in place of commas, no hype.

## Homepage

The homepage uses the new Cadence window's own colours, type and characters (`src/app.css` and `src/lib/characters/` in `voice-flow`). Keep it short: one window, the faces, five tiles, the price, a download button.

The window in the hero is the real app on sample data, in an `<iframe>` that takes no input and starts over every 16 seconds. It shows Claude as a chat, Codex in its own terminal and the tests beside them (`demo/src/guard.js` turns the chat on, `demo/src/bridge.js` holds its conversation). Phones play `media/window-phone.*`, the same window 680 points wide, where the app hides its sidebar. Reduced motion gets a still. Build it from a `voice-flow` checkout with its dependencies installed (the checkout is only read):

```sh
VOICE_FLOW=../voice-flow node demo/src/build.mjs
```

`demo/src/cast.mjs` swaps the app's sample projects for the bakery's online store. If the app's sample data changes, the build stops and names the swap to fix; it also fails if an internal project name is left in the output. The stills in `art/app/` and the clip `media/window.*` in the guides are the same window (`talk.webp` and `dictation-styles.webp` are the app's own sample screens, from 0.33.0), and `iphone.webp` is the iPhone app on its own sample data.

## Waitlists

The iPhone form on the homepage and the Windows form on `/windows` post to `/api/waitlist` (with `list` set to `iphone` or `windows`), which stores emails in Upstash Redis.

To turn it on: in the Vercel project, open **Storage**, create an **Upstash for Redis** database (free tier is fine) and connect it to this project. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or the `UPSTASH_REDIS_REST_*` pair) to the environment; redeploy. Until then the endpoint returns 503 and the form offers an email link instead, so no sign-up is lost.

To read a list, run `SMEMBERS waitlist:iphone` or `SMEMBERS waitlist:windows` in the Upstash console. Sign-up times are in the hashes `waitlist:iphone:joined` and `waitlist:windows:joined`.

## Windows

Cadence for Windows isn't released. Until it is, `/windows` says so and takes waitlist sign-ups, and a Windows browser that asks for `/download` is sent there (a User-Agent redirect in `vercel.json`, then `api/download.js`); `platform.js` relabels the Download buttons for Windows visitors.

A middle state, an untested preview download, is in `launch/windows-preview/`: `node scripts/windows-preview.mjs apply --tag <tag>` turns it on and `undo` turns it off. Its README has the order of steps.

The launch copy is written but unpublished, in `launch/windows/`. `node scripts/windows-launch.mjs status` shows what is ready; it only publishes what the Windows team's parity matrix marks as run on Windows. Read `launch/windows/README.md` before touching it, and run `status` after changing any page's copy so the kit stays in step.

## Cadence Plus and Pro billing

`api/checkout.js`, `api/stripe-webhook.js`, `api/license.js`, `api/portal.js` and `api/resend-key.js`, with the shared logic in `api/_billing.js` and email in `api/_email.js`. `npm run test:billing` runs the whole purchase flow against in-memory Stripe, Upstash and email (no network).

An iPhone with no Mac near it reaches its credits through `api/phone-code.js` (a code sent to the address Pro was bought with), `api/phone-license.js` (what the relay asks about a license) and `api/credits-checkout.js` (top-ups, signed by the relay instead of sent with a license key).

The four prices are `CADENCE_PRICE_PLUS_MONTHLY`, `CADENCE_PRICE_PLUS_YEARLY`, `CADENCE_PRICE_MONTHLY` and `CADENCE_PRICE_YEARLY`. A plan whose price isn't set sends its buy button back to `/pricing`.

Optional settings, all off until set in the Vercel project's environment:

| Variable | What it turns on |
|---|---|
| `RESEND_API_KEY`, or `MAILGUN_API_KEY` + `MAILGUN_DOMAIN` (`MAILGUN_REGION=eu` for the EU host) | The purchase email with the license key, and "I lost my license key" on `/pricing` |
| `CADENCE_EMAIL_FROM` | The From address (default `Cadence <support@cadencevoice.ai>`); its domain must be verified with the provider |
| `CADENCE_TESTFLIGHT_URL` | The iPhone app step on the welcome page, in the email and in the app |
| `CADENCE_MAX_DEVICES` | How many Macs one key works on at once (unset: no limit) |
| `CADENCE_STRIPE_TAX=1` | Stripe Tax on Checkout (set Stripe Tax up in the Dashboard first) |
| `CADENCE_STRIPE_API_VERSION` | Stripe API version for creating Checkouts; `2026-10-28.endive` or later prints the key on a subscription's first invoice |

The Stripe webhook endpoint must be sent: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`.

### Model credits

A $10 top-up buys $6.90 of model use (`api/_credits.js`). Off until `CADENCE_CREDITS=live` is set in production, and it starts only among live settings (`api/_creditmode.js`): a live Stripe key, the live store, `CADENCE_CREDITS_RELAY=https://cadence-relay-pi.vercel.app`, and the same `CADENCE_CREDITS_SECRET` as the relay. `CADENCE_PRO_CREDIT_MICROS` is what paid monthly Pro and lifetime licenses include each month, the same number as on the relay; `CADENCE_PRO_CREDIT_YEARLY=live` on both gives yearly Pro the same. It is included when what was paid before tax is at least $10 for the month, or $100 for the year (`PRO_MIN_CENTS`). A lifetime license (plan `comp`), bought or made by hand, always has it. Stripe ends one that was refunded only if it was bought on the site; one sold by a payment link is ended by hand. Sales tax is not looked at, and credit from a plan change counts as paid. Any test setting among them answers 503 `credits_refused` with its name.

**The live Stripe webhook must also be sent `payment_intent.succeeded`**, or a paid top-up never becomes credits. Switch the relay on first, then the site. To stop selling, take `CADENCE_CREDITS` away here and leave the rest: open payments are still credited, refunds still taken back, and credits people have still work. To stop their use as well, take it away on the relay.

## Releases

`create-release.sh` in `voice-flow` publishes DMGs as GitHub releases on **this** repo, and the in-app updater and `download-v2.js` both read the latest one.

Release notes on the site are automatic. Publishing (or editing) a release runs `.github/workflows/release-notes.yml`, which runs `scripts/release-notes.mjs` and pushes the result to `main`: a post at `/blog/releases/cadence-X-Y-Z` in `blog/releases/`, an entry at the top of `changelog.html`, the three latest releases on the Writing index, and sitemap entries. Only feature releases (x.y.0) are offered to search engines; a fix release keeps its post, marked noindex and left out of the sitemap. The workflow then waits until the post is live and fails (GitHub emails you) if it isn't. Never edit the generated files or the regions between `<!--RELEASES-->` markers; edit the release on GitHub and the workflow redoes them. Write each release body in this shape:

```markdown
## Cadence v0.5.5
Optional one-line lede, used as the post's subtitle.

### New
- **Bold lead.** What it does for the user.

### Changed
- …

### Fixed
- …
```

Only New, Changed and Fixed reach the site (What's New, Improved and Bug Fixes count too); Installation, Upgrading and Requirements stay on GitHub. Without a lede, the first item's bold lead is the subtitle. Releases up to v0.5.1 are hand-written in `changelog.html` below the marker and have no post.

Add a new doc page to `sitemap.xml` as well as `docs/index.json`.

## Local preview

```bash
python3 -m http.server 8000
```

Blog links are extensionless (`/blog/slug`), which works on Vercel (`cleanUrls`) but not on this simple server; open the `.html` files directly when previewing locally.
