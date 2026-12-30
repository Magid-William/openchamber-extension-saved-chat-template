// Minimal flowchart-subset renderer for ```mermaid fences in preview.
// The chat renderer draws full Mermaid; a guest cannot load the host's
// bundle, so this draws the common flowchart subset (TB/TD/LR/RL/BT,
// rectangle/rhombus/rounded/circle nodes, --> and --- edges with optional
// |labels|) as themed SVG, in the same self-contained-document style as
// anchor.ts. Anything outside the subset returns null and the caller
// shows an explicit unsupported placeholder instead of fake output.

const esc = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

type NodeShape = "rect" | "rhombus" | "rounded" | "circle";
type MNode = { id: string; label: string; shape: NodeShape; explicit: boolean };
type MEdge = { from: string; to: string; label: string; arrow: boolean };

const OPENERS: Array<[string, string, NodeShape]> = [
  ["[[", "]]", "rect"],
  ["((", "))", "circle"],
  ["([", "])", "rounded"],
  ["{", "}", "rhombus"],
  ["[", "]", "rect"],
  ["(", ")", "rounded"],
];

function parseNodeRef(s: string, pos: number): { node: MNode; next: number } | null {
  const m = /^[A-Za-z0-9_'-]+/.exec(s.slice(pos));
  if (!m) return null;
  const id = m[0];
  let next = pos + id.length;
  let label = id;
  let shape: NodeShape = "rect";
  let explicit = false;
  const rest = s.slice(next).replace(/^\s+/, "");
  const skipped = s.length - next - rest.length;
  for (const [open, close, shp] of OPENERS) {
    if (rest.startsWith(open)) {
      const end = rest.indexOf(close, open.length);
      if (end < 0) return null;
      label = rest.slice(open.length, end).trim().replace(/^"(.*)"$/, "$1");
      if (!label) return null;
      shape = shp;
      explicit = true;
      next = next + skipped + end + close.length;
      break;
    }
  }
  return { node: { id, label, shape, explicit }, next };
}

const NODE_W = 150;
const NODE_H = 46;
const LEVEL_GAP = 96;
const CROSS_GAP = 36;
const PAD = 16;

export function renderMermaidHtml(code: string): string | null {
  const lines = String(code).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("%%"));
  if (!lines.length) return null;
  const head = /^((flowchart|graph))(\s+(TD|TB|LR|RL|BT))?$/.exec(lines[0]);
  if (!head) return null;
  const dir = head[4] ?? "TD";

  const nodes = new Map<string, MNode>();
  const order: string[] = [];
  const edges: MEdge[] = [];
  function register(n: MNode): MNode {
    const existing = nodes.get(n.id);
    if (!existing) {
      nodes.set(n.id, n);
      order.push(n.id);
      return n;
    }
    if (n.explicit && !existing.explicit) {
      existing.label = n.label;
      existing.shape = n.shape;
      existing.explicit = true;
    }
    return existing;
  }

  for (const line of lines.slice(1)) {
    let pos = 0;
    const first = parseNodeRef(line, pos);
    if (!first) return null;
    let current = register(first.node);
    pos = first.next;
    while (true) {
      const rest = line.slice(pos).trim();
      if (!rest) break;
      const arrowM = /^(-->|---)\s*/.exec(rest);
      if (!arrowM) return null;
      const arrow = arrowM[1] === "-->";
      let after = rest.slice(arrowM[0].length);
      let label = "";
      const labelM = /^\|([^|]*)\|\s*/.exec(after);
      if (labelM) {
        label = labelM[1].trim();
        after = after.slice(labelM[0].length);
      }
      const target = parseNodeRef(after, 0);
      if (!target) return null;
      const t = register(target.node);
      edges.push({ from: current.id, to: t.id, label, arrow });
      current = t;
      pos = line.length - after.length + target.next;
    }
  }
  if (!nodes.size) return null;

  // Longest-path levels (bounded so cycles cannot loop forever).
  const level = new Map<string, number>(order.map((id) => [id, 0]));
  for (let i = 0; i < nodes.size; i += 1) {
    let changed = false;
    for (const e of edges) {
      const want = (level.get(e.from) ?? 0) + 1;
      if (want > (level.get(e.to) ?? 0)) {
        level.set(e.to, want);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const maxLevel = Math.max(...level.values());
  const byLevel = new Map<number, string[]>();
  for (const id of order) {
    const lv = level.get(id) ?? 0;
    if (!byLevel.has(lv)) byLevel.set(lv, []);
    byLevel.get(lv)!.push(id);
  }
  const maxCross = Math.max(...[...byLevel.values()].map((a) => a.length));
  const horizontal = dir === "LR" || dir === "RL";
  const alongNode = horizontal ? NODE_W : NODE_H;
  const crossNode = horizontal ? NODE_H : NODE_W;
  const alongStep = alongNode + LEVEL_GAP;
  const crossStep = crossNode + CROSS_GAP;
  const alongExtent = maxLevel * alongStep + alongNode;
  const crossExtent = (maxCross - 1) * crossStep + crossNode;
  const width = (horizontal ? alongExtent : crossExtent) + PAD * 2;
  const height = (horizontal ? crossExtent : alongExtent) + PAD * 2;

  function center(id: string): { x: number; y: number } {
    const lv = level.get(id) ?? 0;
    const idx = byLevel.get(lv)!.indexOf(id);
    const lvlPos = dir === "RL" || dir === "BT" ? maxLevel - lv : lv;
    const alongC = PAD + lvlPos * alongStep + alongNode / 2;
    const crossC = PAD + idx * crossStep + crossNode / 2;
    return horizontal ? { x: alongC, y: crossC } : { x: crossC, y: alongC };
  }

  let svg = "";
  svg += `<defs><marker id="ocm-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted-foreground)"/></marker></defs>`;
  for (const e of edges) {
    const a = center(e.from);
    const b = center(e.to);
    let x1 = a.x, y1 = a.y, x2 = b.x, y2 = b.y;
    if (horizontal) {
      const s = b.x >= a.x ? 1 : -1;
      x1 += s * (NODE_W / 2);
      x2 -= s * (NODE_W / 2);
      if (Math.abs(x2 - x1) < 4) x2 = x1 + s * 4;
    } else {
      const s = b.y >= a.y ? 1 : -1;
      y1 += s * (NODE_H / 2);
      y2 -= s * (NODE_H / 2);
      if (Math.abs(y2 - y1) < 4) y2 = y1 + s * 4;
    }
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--muted-foreground)" stroke-width="1.5"${e.arrow ? ` marker-end="url(#ocm-arrow)"` : ""}/>`;
    if (e.label) {
      svg += `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 4}" text-anchor="middle" class="ocm-edge-label">${esc(e.label)}</text>`;
    }
  }
  for (const id of order) {
    const n = nodes.get(id)!;
    const c = center(id);
    const x = c.x - NODE_W / 2;
    const y = c.y - NODE_H / 2;
    if (n.shape === "rhombus") {
      svg += `<polygon points="${c.x},${y} ${x + NODE_W},${c.y} ${c.x},${y + NODE_H} ${x},${c.y}" class="ocm-shape"/>`;
    } else if (n.shape === "rounded") {
      svg += `<rect x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" rx="23" class="ocm-shape"/>`;
    } else if (n.shape === "circle") {
      svg += `<ellipse cx="${c.x}" cy="${c.y}" rx="${NODE_W / 2}" ry="${NODE_H / 2}" class="ocm-shape"/>`;
    } else {
      svg += `<rect x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" rx="6" class="ocm-shape"/>`;
    }
    svg += `<text x="${c.x}" y="${c.y}" text-anchor="middle" dominant-baseline="central" class="ocm-label">${esc(n.label)}</text>`;
  }

  const style = `
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:transparent}
    .oc-mermaid{color:var(--foreground);font-family:var(--font-sans,system-ui,sans-serif);width:100%;text-align:center}
    .oc-mermaid svg{max-width:100%;height:auto}
    .ocm-shape{fill:var(--card);stroke:var(--border);stroke-width:1.5}
    .ocm-label{fill:var(--foreground);font-size:13px}
    .ocm-edge-label{fill:var(--muted-foreground);font-size:11px;paint-order:stroke;stroke:var(--background);stroke-width:3px}
  `;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${style}</style></head><body><div class="oc-mermaid"><svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">${svg}</svg></div></body></html>`;
}
