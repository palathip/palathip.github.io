# palathip.github.io

Personal site of Palathip (Boom), served by GitHub Pages from `master`. Static files only: no build step, no package.json, no bundler. Edit the files and push.

## Layout

| Path | What it is |
|---|---|
| `index.html` | Home page (`/`): a macOS-style desktop with windows, a dock and a phone home screen. Window markup and the SVG icon sprite (`<symbol id="i-…">`) live here. |
| `v2/desktop.js`, `v2/desktop.css` | The desktop shell: open/close/drag windows, deep links, the Resume window, share menu, Save as PDF. |
| `v2/resume-game.js` | The Resume game mode, loaded only when someone presses Game. |
| `v2/index.html` | Redirects to `/` and keeps the query and hash. |
| `v1/index.html` | The older "Classic Site". Linked from the desktop menu and the phone island. |
| `resume.html` | Standalone resume page, used by `site-nav.js` pages. |
| `resume.json` | The resume data, in JSON Resume shape. Single source for the desktop About and Resume windows and the game. |
| `wallets.json`, `wallets.js` | Crypto wallet addresses and the renderer for them (Copy, QR, address grouping). Single source for the desktop Digital Asset window and the Classic Digital Asset modal in `site-nav.js`. `v2/desktop.css` styles the markup light, `site-nav.css` dark. |
| `payments.json`, `payments.js` | QR Payment channels (holder, account numbers, PromptPay IDs, amount presets) and the renderer for them (tabs, amount, the drawn Thai QR slip, Copy, Save QR, share link, how-to). Single source for the desktop QR Payment window and the Classic QR Payment modal in `site-nav.js`. `v2/desktop.css` styles the markup light, `site-nav.css` dark. `payments.test.mjs` checks the QR payload. |
| `homelab.js` | URL builder for the private Homelab launcher. No hostnames. `homelab.test.mjs` checks the links. |
| `site-nav.css`, `site-nav.js` | Shared top nav for the standalone pages (dashboard, gen-flights, resume.html). |
| `dashboard/` | Prices and asset converter. Embedded in a desktop window as `dashboard/?embed=1`. |
| `gen-flights/` | Boarding pass page backed by a private API. Read `gen-flights/README.md` before touching sign-in or tokens. |
| `vendor/qrcode.min.js` | QR code for the share menu. |

`/game-guides/` is a separate repository served on the same domain. It is not in this repo.

The private API lives in another repo (`palathip/boombibu-api`). Never add `/backend/` or `/personal-api/` here; `.gitignore` blocks them.

## Window controls

- The green light, Window → Zoom and a double-click on empty titlebar space all go through `toggleMax()` in `desktop.js`.
- A window with `data-no-zoom` (the Lotto Miner) keeps its own size: give its green light `disabled` too. `toggleMax()` ignores it, the Zoom menu item is disabled, and the light shows grey.
- `window-css.test.mjs` guards window sizing: a `.window[data-app="…"]` size rule after `.window.is-max` needs `:not(.is-max)`, and the mobile full-screen rule (`.window.is-open.is-mobile-front`) keeps `!important` on width, height and both max sizes.

## Homelab window

- Private. The desktop icon, the phone icon and the Go item stay hidden until this browser unlocks them. `?homelab=1` sets the flag and `history.replaceState` drops the query. Triple-clicking the menu-bar brand mark (or the mobile "Boombibu Desktop" title) toggles it. "Hide on this device" locks it again.
- Nothing in the repo is a real address. `localStorage` key `homelab` holds `{ unlocked, mode, tailscaleHost, lanHost }`. `mode` is `tailscale` or `lan`. Placeholders in the form are `host.ts.net or 100.x.x.x` and `192.168.x.x`.
- `homelab.js` builds each link. A typed `http://` or `https://` is kept, otherwise `http://` is added, trailing slashes come off, and the service port is added. Ports 80 and 443 stay off the URL. In Tailscale mode a host that ends with `.ts.net` (trailing slashes ignored) or starts with `https://` uses Tailscale Serve: AdGuard `https://<host>` (badge `:443`), UpSnap `:8443`, Beszel `:8444`, FileBrowser `:8445`. A plain Tailscale IP stays on HTTP `:80`, `:8090`, `:8091`, `:8092`. LAN stays on those HTTP ports unless the host starts with `https://`. A green HTTPS pill shows next to the host pill while the links are https.
- A card with no usable host reads "Set Host", greys its glyph, acts as a keyboard-reachable button (`role="button"`, `tabindex="0"`) and opens Host Settings instead of a tab.
- The RustDesk strip (`hbbs / hbbr`) sits above the localStorage note. Copy writes the active host with no scheme and no port, then reads "Copied". With no host, Copy opens Host Settings and focuses the input.
- `#homelab` opens the window only while this browser is unlocked.
- Layout: four cards in a row on desktop; a 2×2 grid on tablets; four compact cards on short landscape phones; under 540px wide each service is one row (glyph, name, port, Open).

## Resume window

- `/#resume` opens the classic view. `/#resume/game` opens the game. `appFromHash()` in `desktop.js` takes the part before `/` as the window id.
- `renderResume()` builds both the classic HTML and `gameSections`, so the game reads the same data. Experience is split into one terminal per job; a Contact stage is appended at the end.
- The Game/Classic button is `#resume-mode` in the Resume titlebar. Share links always point at `/#resume`, the classic view.

## QR Payment window

- `payments.js` renders into `.pay-body` and exposes `BoombibuPayments.mount / select / setAmount / images / save / parseHash`. The desktop passes `onZoom` to open its lightbox; the Classic modal has no zoom.
- The QR is not a stored image. `payments.js` builds the EMVCo PromptPay payload from each channel's `promptpay` ID (tag 29, sub-tag 03: the reference number the bank printed on its slip), draws the slip on a canvas (`images/thai-qr-header.png`, `promptpay.png`, `thai-qr-mark.png`, QR from `vendor/qrcode.min.js`) and sets the PNG as the panel's `<img>`. With no amount the payload is byte for byte the bank's own static QR; with one it turns dynamic (`010212`) and adds tag 54.
- One amount field serves both channels. It takes digits and one dot only (`cleanAmount` drops anything else as it is typed or pasted) and refuses a keystroke that would pass 9,999,999.99 or two decimals. An amount must be more than 0. While the typed amount is not valid, `.pay` gets `is-stale`, the QR fades, and Save and zoom do nothing.
- Change anything in the payload code, then run `node --test payments.test.mjs`. Before shipping a change to it, also scan a QR with an amount from a real bank app.
- One channel at a time behind a segmented control (`.pay-tab`, `role="tablist"`). `#qr/kbank`, `#qr/make` and `#qr/kbank?amount=500` open a channel (and an amount) on both sites; "คัดลอกลิงก์" copies such a link to the desktop site. The last channel is kept in `localStorage` (`qr-channel`).
- Tab icons are `images/bank-kplus.svg` and `images/bank-make.svg`, drawn from the banks' app icons.
- `.pay-body` and each `.pay-panel` are `display: contents`, so the QR, facts and actions sit straight in the `.pay` grid next to the shared how-to.
- Save QR downloads on desktop and opens the share sheet on touch screens (it has Save Image). The how-to steps switch on `(pointer: coarse)`.
- Copy buttons copy the account number as digits only, which bank apps accept.
- Colours come from the slip: Thai QR navy for actions and focus, the bank hue only on the selected tab. Keep red off this window.

## Resume game (`v2/resume-game.js`)

- Exposes `window.ResumeGame.mount(host, { sections, isActive, reducedMotion })` and `ResumeGame.focus(host)`.
- Canvas is 256×144 logical pixels, scaled by an integer factor and letterboxed. Draw sprites with whole-pixel `fillRect` so they stay sharp.
- Every sprite is a pixel grid of palette letters between `/* sprite:start */` and `/* sprite:end */`. `.` is transparent. `PAL` maps letters to colors. Grids face right; `drawGrid` mirrors them for left.
- The hero is 32×40, drawn in a 16-bit style with an outline and shading, with Mega Man-style poses: four-frame run, fist-up jump, arm-out shoot, white hurt flash. His hitbox is 14×38.
- Agreed look for the hero: a salaryman with short black hair, a white shirt, a red tie, a belt and dark slacks, carrying a closed silver laptop. No suit jacket. The head is about a third of his height.
- Use original pixel art only: no ripped game sprites, and no real brand logos (the laptop lid has a generic mark).
- Enemies are bugs (18×13). Shots are business cards. There is no game over: running out of energy respawns the hero at the last terminal he read.
- Keyboard: arrows or A/D to move, Space/Z/W to jump, X/J/K to shoot, E/Enter/Up to read. On touch screens, an on-screen pad replaces the key hints.

## Testing

There is no test runner for the site. Serve the repo root and drive it with Playwright (Chromium is preinstalled in cloud sessions):

```bash
python3 -m http.server 8123   # from the repo root
```

Open `http://localhost:8123/#resume/game`, hold ArrowRight, close each panel with Escape, and check that all terminals open with no `pageerror`. For sprite changes, also render the grids to a canvas at 4× to 10× and look at every pose in both facings.

`gen-flights/client.test.mjs` runs with `node --test gen-flights/client.test.mjs`, `payments.test.mjs` with `node --test payments.test.mjs`, and `homelab.test.mjs` with `node --test homelab.test.mjs`.

## Workflows

- `sync-resume-gist.yml`: on a push to `master` that changes `resume.json`, copies it to a public gist. Needs the `GIST_TOKEN` secret.
- `test.yml`: runs `node --test payments.test.mjs gen-flights/client.test.mjs homelab.test.mjs window-css.test.mjs` on every pull request and on pushes to `master`. Add new `*.test.mjs` files to its command.
- `cleanup-branches.yml`: deletes merged branches. Runs only when started by hand from the Actions tab, and dry run is on by default.

## Working here

- Start each feature from the latest `master` on its own branch, and open one PR per feature. PRs are often squash-merged, so after a merge start the next branch fresh from `master`, not from the old branch.
- Keep `resume.json` as the only copy of resume content. Do not hard-code resume text in HTML or JS.
- Keep `wallets.json` as the only copy of wallet addresses. Do not hard-code them in HTML or JS.
- Keep `payments.json` as the only copy of bank account details. Do not hard-code them in HTML or JS.
- Commit messages and PR descriptions are in English. The site UI copy is in English.
