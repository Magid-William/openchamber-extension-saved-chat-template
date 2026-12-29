// Visual-anchor renderer ported from Aula-Chat src/tutor/anchor-html.mjs
// (same deterministic string builders; runtime version for the designer).
// Deterministic visual-anchor renderer (D17, src/tutor): code owns the
// diagram geometry and student-facing headings for an anchor, so the tutor
// never hand-writes HTML/CSS and never leaks internal prompt labels. Pure
// string builders, zero DOM/network dependencies.

const esc = (value) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");


// Internal-wording guard (from Aula-Chat's jargon check): pipeline-internal
// phrases must never reach learner-visible anchor text.
const INTERNAL_JARGON_RE = /\b(?:star of the show|unit star|full star|star anchor|anchorview|focuspartids|image placeholder)\b/i;
function findInternalJargon(value) {
  const text = typeof value === "string" ? value : "";
  const match = text.match(INTERNAL_JARGON_RE);
  return match ? match[0] : null;
}

export const cleanAnchorNote = (note) => {
  const raw = typeof note === "string" ? note.trim() : "";
  if (!raw || findInternalJargon(raw)) return "";
  return raw.replace(/^\s*(?:focus|note|heading)\s*:\s*/i, "").trim();
};

/** Student-facing H2 heading for a slice's visual-anchor view. */
export function anchorHeading(anchor, anchorView = null) {
  const view = anchorView && typeof anchorView === "object" ? anchorView : null;
  const note = cleanAnchorNote(view?.note);
  if (anchor?.kind) {
    if (view?.mode === "focus") {
      if (note) return note;
      const parts = (anchor.parts ?? []).filter((part) => view.focusPartIds?.includes(part?.id));
      const labels = parts.map((part) => part?.label).filter(Boolean);
      const orientation = parts.map((part) => part?.orientation).filter(Boolean)[0];
      if (labels.length > 0) {
        return orientation ? `${labels.join(" & ")} — ${orientation}` : labels.join(" & ");
      }
    }
    if (typeof anchor.title === "string" && anchor.title.trim()) return anchor.title.trim();
  }
  return note || "Core map";
}

const QUADRANT_ORDER = ["top-left", "top-right", "bottom-left", "bottom-right"];

function quadrantParts(anchor) {
  const parts = Array.isArray(anchor?.parts) ? anchor.parts : [];
  return QUADRANT_ORDER.map((position, index) => {
    const explicit = parts.find((part) => part?.position === position);
    return explicit ?? parts[index] ?? null;
  });
}

function activeIds(anchor, anchorView) {
  const all = (anchor?.parts ?? []).map((part) => part?.id).filter(Boolean);
  if (anchorView?.mode !== "focus") return new Set(all);
  const focus = Array.isArray(anchorView.focusPartIds) ? anchorView.focusPartIds.filter(Boolean) : [];
  return new Set(focus.length > 0 ? focus : all);
}

function partCard(part, activeSet, extraClass = "") {
  if (!part) return "";
  const active = activeSet.has(part.id);
  const classes = ["oc-part", extraClass, active ? "is-active" : "is-muted"].filter(Boolean).join(" ");
  const orientation = part.orientation ? `<div class="oc-orient">${esc(part.orientation)}</div>` : "";
  const summary = part.summary ? `<div class="oc-summary">${esc(part.summary)}</div>` : "";
  return `<div class="${classes}" data-part-id="${esc(part.id)}"${active ? ' data-active="true"' : ""}>`
    + `<div class="oc-label">${esc(part.label)}</div>${orientation}${summary}</div>`;
}

const BASE_STYLE = `
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:transparent}
  .oc-anchor{color:var(--foreground);font-family:var(--font-sans,system-ui,sans-serif);width:100%;margin:0;padding:0}
  .oc-part{background:var(--card);border:1px solid var(--border);border-radius:var(--radius,0.6rem);padding:0.8rem 0.9rem;transition:opacity .15s ease,border-color .15s ease}
  .oc-part.is-active{border-color:var(--warning);box-shadow:0 0 0 2px color-mix(in srgb,var(--warning) 16%,transparent)}
  .oc-part.is-muted{opacity:0.38}
  .oc-label{font-size:0.98rem;font-weight:700;letter-spacing:0.02em;line-height:1.25}
  .oc-orient{font-size:0.7rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--warning);margin-top:0.28rem;line-height:1.35}
  .oc-summary{font-size:0.8rem;color:var(--muted-foreground);line-height:1.4;margin-top:0.3rem}
  .oc-pill{display:inline-block;font-size:0.72rem;font-weight:600;line-height:1.25;padding:0.18rem 0.6rem;border-radius:999px;background:var(--card);border:1px solid var(--border);color:var(--muted-foreground);white-space:nowrap}
  .oc-pill.is-lit{color:var(--warning);border-color:var(--warning)}
  .oc-quadrant{position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto auto;column-gap:2.2rem;row-gap:0;padding:2rem 0.5rem 2rem 0.5rem}
  .oc-vline{position:absolute;left:50%;top:0.25rem;bottom:0.25rem;width:1.5px;background:var(--border);transform:translateX(-50%);pointer-events:none}
  .oc-vline-top,.oc-vline-bottom{position:absolute;left:50%;width:2px;transform:translateX(-50%);background:transparent;pointer-events:none}
  .oc-vline-top{top:0.25rem;height:calc(50% - 0.25rem)}
  .oc-vline-bottom{bottom:0.25rem;height:calc(50% - 0.25rem)}
  .oc-vline-top.is-lit,.oc-vline-bottom.is-lit{background:var(--warning)}
  .oc-y-top{position:absolute;top:0.1rem;left:50%;transform:translateX(-50%);z-index:2}
  .oc-y-bottom{position:absolute;bottom:0.1rem;left:50%;transform:translateX(-50%);z-index:2}
  .oc-hband{grid-column:1/-1;position:relative;display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:0.7rem 0;margin:0.1rem 0}
  .oc-hline{position:absolute;left:0;right:0;top:50%;height:1.5px;background:var(--border);transform:translateY(-50%);pointer-events:none}
  .oc-hline-lit{position:absolute;top:50%;height:2px;transform:translateY(-50%);background:transparent;pointer-events:none}
  .oc-hline-left{left:0;width:50%}
  .oc-hline-right{right:0;width:50%}
  .oc-hline-lit.is-lit{background:var(--warning)}
  .oc-origin{position:absolute;left:50%;top:50%;width:9px;height:9px;border-radius:50%;background:var(--background);border:2px solid var(--muted-foreground);transform:translate(-50%,-50%);z-index:3}
  .oc-x-left{justify-self:start;margin-left:0.3rem;z-index:2}
  .oc-x-right{justify-self:end;margin-right:0.3rem;z-index:2}
  .oc-flow{display:flex;flex-direction:column;gap:0.55rem;margin:0;padding:0}
  .oc-row{display:flex;flex-wrap:wrap;gap:0.55rem;align-items:stretch}
  .oc-row .oc-part{flex:1 1 10rem;min-width:8rem}
  .oc-stack .oc-part{width:100%}
  .oc-arrow{align-self:center;color:var(--muted-foreground);font-size:0.9rem;line-height:1}
  @media (max-width:560px){
    .oc-quadrant{column-gap:0.75rem}
    .oc-pill{font-size:0.66rem;padding:0.14rem 0.4rem}
    .oc-label{font-size:0.86rem}
  }
`;

function renderQuadrant(anchor, anchorView, activeSet) {
  const parts = quadrantParts(anchor);
  const axes = anchor.axes ?? {};
  const focus = anchorView?.mode === "focus";
  const activePositions = (anchor.parts ?? [])
    .filter((part) => activeSet.has(part?.id))
    .map((part) => part?.position ?? "");
  const litTop = !focus || activePositions.some((pos) => pos === "top-left" || pos === "top-right");
  const litBottom = !focus || activePositions.some((pos) => pos === "bottom-left" || pos === "bottom-right");
  const litLeft = !focus || activePositions.some((pos) => pos === "top-left" || pos === "bottom-left");
  const litRight = !focus || activePositions.some((pos) => pos === "top-right" || pos === "bottom-right");
  const pill = (text, cls, lit) => (text
    ? `<span class="oc-pill ${cls}${lit ? " is-lit" : ""}">${esc(text)}</span>`
    : "");
  const q = (part, extra = "") => partCard(part, activeSet, `oc-quad-part ${extra}`);
  return `<div class="oc-quadrant" data-anchor-kind="quadrant" data-mode="${esc(anchorView?.mode ?? "full")}">`
    + `<div class="oc-vline" aria-hidden="true"></div>`
    + `<div class="oc-vline-top${litTop ? " is-lit" : ""}" aria-hidden="true"></div>`
    + `<div class="oc-vline-bottom${litBottom ? " is-lit" : ""}" aria-hidden="true"></div>`
    + pill(axes.yTop, "oc-y-top", litTop)
    + pill(axes.yBottom, "oc-y-bottom", litBottom)
    + q(parts[0])
    + q(parts[1])
    + `<div class="oc-hband">`
      + `<div class="oc-hline" aria-hidden="true"></div>`
      + `<div class="oc-hline-lit oc-hline-left${litLeft ? " is-lit" : ""}" aria-hidden="true"></div>`
      + `<div class="oc-hline-lit oc-hline-right${litRight ? " is-lit" : ""}" aria-hidden="true"></div>`
      + `<div class="oc-origin" aria-hidden="true"></div>`
      + `<span class="oc-pill oc-x-left${litLeft ? " is-lit" : ""}">${axes.xLeft ? `&larr; ${esc(axes.xLeft)}` : ""}</span>`
      + `<span class="oc-pill oc-x-right${litRight ? " is-lit" : ""}">${axes.xRight ? `${esc(axes.xRight)} &rarr;` : ""}</span>`
    + `</div>`
    + q(parts[2])
    + q(parts[3])
    + `</div>`;
}

function renderPartsFlow(anchor, anchorView, activeSet) {
  const kind = anchor?.kind ?? "map";
  const parts = Array.isArray(anchor?.parts) ? anchor.parts : [];
  const cards = parts.map((part) => partCard(part, activeSet));
  if (kind === "layers" || kind === "stack") {
    const rows = [];
    cards.forEach((card, i) => {
      rows.push(card);
      if (i < cards.length - 1) rows.push(`<div class="oc-arrow" aria-hidden="true">↓</div>`);
    });
    return `<div class="oc-flow oc-stack" data-anchor-kind="${esc(kind)}" data-mode="${esc(anchorView?.mode ?? "full")}">${rows.join("")}</div>`;
  }
  const rows = [];
  cards.forEach((card, i) => {
    rows.push(card);
    if (i < cards.length - 1) rows.push(`<div class="oc-arrow" aria-hidden="true">→</div>`);
  });
  return `<div class="oc-flow" data-anchor-kind="${esc(kind)}" data-mode="${esc(anchorView?.mode ?? "full")}">`
    + `<div class="oc-row">${rows.join("")}</div></div>`;
}

/**
 * Render the visual anchor as a self-contained HTML document for
 * `openchamber_render` (`html`). Uses theme CSS variables only, has no outer
 * card/border/background, and never includes internal prompt labels.
 */
export function renderAnchorHtml(anchor, anchorView = null) {
  if (!anchor || typeof anchor !== "object") return "";
  const activeSet = activeIds(anchor, anchorView);
  const inner = anchor.kind === "quadrant"
    ? renderQuadrant(anchor, anchorView, activeSet)
    : renderPartsFlow(anchor, anchorView, activeSet);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">`
    + `<meta name="viewport" content="width=device-width, initial-scale=1">`
    + `<style>${BASE_STYLE}</style></head><body><div class="oc-anchor">${inner}</div></body></html>`;
}
