# OpenUI Designer

An [OpenChamber](https://openchamber.dev) extension panel for prototyping
OpenUI responses. Paste either:

- a lone `openui-lang` program (`root = Stack([...])`), rendered as-is, or
- a full Markdown model response — Markdown text, ```` ```openui-lang ````
  blocks, ```` ```anchorhtml ```` diagrams and a raw-HTML unit-progress
  header woven together the way chat renders them — merged into one
  preview that reads like the real reply.

Previews are rendered by OpenChamber's own share renderer inside
height-fitted frames, themed from your current OpenChamber theme (light or
dark, custom themes included): surface, text, border, primary and status
colors come from the host theme tokens the SDK sends your panel.

## Install

In OpenChamber: **Settings → Extensions → Add**, then choose this folder
(local install) — or add the https git/zip link to this repository once it
is published. The extension needs no capabilities: it never reads files,
sends prompts, or touches the network.

## Develop

```bash
npm install
npm run build   # esbuild: panel/main.ts -> panel/main.js (single IIFE)
npm run check   # openchamber-guest-check against ./package.json
```

`panel/main.js` is built, not hand-written — rebuild after editing
`panel/main.ts` or `panel/anchor.ts`, then reload the panel in
OpenChamber. Local folder installs run from your folder, so edit → rebuild
→ reload is the whole loop. Bump `version` in `package.json` to ship an
update to git installs.

## How it renders

- The panel is a guest frame (SDK `connectHost` + `applyHostReady`).
  `panel/index.html` is the page, `panel/main.js` the bundled script,
  `panel/share-document.js` the vendored renderer (see attribution).
- Each preview frame is a `srcdoc` document built like a shared page:
  data script carrying the program, then the share bundle, then a small
  reporter script. Because guest frames are sandboxed and cross-origin,
  frames postMessage their height and forward wheel/keyboard scrolling to
  the panel instead of being DOM-fitted.
- Response mode segments Markdown, OpenUI blocks and anchors like chat
  rendering; consecutive non-anchor segments merge into one native `Stack`
  program. The Aula lesson template's `unit-progress` header (raw HTML the
  chat renderer never draws) is translated to the native construct: a
  progress `Card` with a status `Badge` (which renders its own dot) and
  the progress bars inside it.
- ```` ```anchorhtml ```` fences (`{"anchor": {...}, "view": {...}}`) are
  rendered by the ported deterministic anchor renderer (`panel/anchor.ts`,
  from Aula-Chat's `src/tutor/anchor-html.mjs`) into their own frames.
  ```` ```tinyjs ```` fences are wiring only and are not run in preview.

Known limitation: chart/series colors inside rendered blocks come from the
vendored share renderer's built-in light/dark palettes, because the host
sends guests semantic theme tokens, not the full per-theme series palette.
Surfaces, text and status colors do follow your theme.

## Attribution

`panel/share-document.js` is the prebuilt share renderer from
`@openchamber/web` 2.12.1 (OpenChamber, © Bohdan Triapitsyn, MIT License),
vendored unmodified so previews match chat rendering exactly. The anchor
renderer and designer segmentation logic were written in the Aula-Chat
project.
