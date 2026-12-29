// OpenUI Designer guest panel: edit any openui-lang program (or a full
// Markdown model response) and preview it rendered by OpenChamber's OWN
// share renderer, vendored as panel/share-document.js.
//
// This is a port of the Aula-Chat designer prototype to the guest model:
//  - No build-time bundle copying/patching and no preferences.json reads.
//    The host's current theme arrives via the SDK (`onReady`); tokens are
//    mapped onto the CSS variable names the share bundle expects and are
//    injected into each preview frame's <head> as part of its srcdoc.
//  - Nested preview frames are cross-origin (the guest panel itself is
//    sandboxed), so frames cannot be DOM-fitted from here. Each frame gets
//    a small reporter script that postMessages its height and forwards
//    wheel/key scrolling to this panel.
import { connectHost, createFileSaveTracker, type FileEditorDocument } from "@openchamber/sdk";
import { applyHostReady } from "@openchamber/sdk/ui";
import { renderAnchorHtml } from "./anchor";
import { scanTemplates, TEMPLATE_SUFFIX, type TemplateFile, type TemplateFolder } from "./templateTree";

const SHARE_PAGE_DATA_ID = "oc-share-page";
const SHARE_PAGE_ROOT_ID = "oc-share-root";
const PAGE_TITLE = "OpenUI designer preview";
const STARTER = 'root = Stack([card])\ncard = Card("Hello", [Text("Edit me, then switch to Preview.")])\n';

function escapeHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function inlineScriptText(code: string): string {
  return code.replace(/<(\/script|!--)/gi, "\\x3C$1");
}

// --- host theme (guest tokens -> share-bundle variable names) ---------------
type Tokens = Record<string, string>;
let hostTokens: Tokens | null = null;
let hostMode: "dark" | "light" = "dark";

const TOKEN_VAR_MAP: Array<[string, string]> = [
  ["--background", "background"],
  ["--foreground", "foreground"],
  ["--card", "elevated"],
  ["--card-foreground", "elevatedForeground"],
  ["--muted", "mutedSurface"],
  ["--muted-foreground", "muted"],
  ["--border", "border"],
  ["--primary", "primary"],
  ["--primary-foreground", "primaryForeground"],
  ["--destructive", "error"],
  ["--warning", "warning"],
  ["--success", "success"],
  ["--info", "info"],
  ["--status-success", "success"],
  ["--status-warning", "warning"],
  ["--status-error", "error"],
  ["--status-info", "info"],
  ["--primary-text", "primaryText"],
  ["--success-text", "successText"],
  ["--warning-text", "warningText"],
  ["--error-text", "errorText"],
  ["--info-text", "infoText"],
  ["--radius", "radius"],
  ["--font-sans", "font"],
  ["--font-mono", "mono"],
];

function safeCssValue(v: string): string {
  return v.replace(/[<>{};]/g, "").trim();
}

function tokenCssText(): string {
  if (!hostTokens) return "";
  const parts: string[] = [];
  for (const [name, key] of TOKEN_VAR_MAP) {
    const v = hostTokens[key];
    // !important: the bundle sets its palette variables as INLINE styles on
    // <html> at runtime, which beat any stylesheet rule; author !important
    // declarations are the one cascade level above inline non-important.
    if (typeof v === "string" && v.trim()) parts.push(name + ":" + safeCssValue(v) + "!important");
  }
  return parts.join(";");
}

// The share bundle picks its built-in light/dark theme by
// matchMedia('(prefers-color-scheme: dark)'); answer that one query with the
// host mode so its JS theme/classes follow the host selection.
function hostVariantStub(): string {
  const dark = hostMode === "dark";
  return "<script>(function(){var dark=" + dark + ",orig=window.matchMedia.bind(window);window.matchMedia=function(q){if(q&&q.indexOf('prefers-color-scheme')>=0)return{matches:dark,media:q,onchange:null,addEventListener:function(){},removeEventListener:function(){},addListener:function(){},removeListener:function(){}};return orig(q)}})();<\/script>";
}

// Injected into every preview frame: report height changes and forward
// wheel/key scrolling to the designer panel (frames are cross-origin, so
// the panel cannot attach listeners inside them).
const FRAME_REPORTER =
  "(function(){var lastH=0;" +
  "function report(){var root=document.getElementById('oc-share-root')||document.querySelector('.oc-anchor');var h=0;if(root&&root.lastElementChild){var rr=root.getBoundingClientRect(),lr=root.lastElementChild.getBoundingClientRect();h=lr.bottom-rr.top;try{var cs=getComputedStyle(root);h+=parseFloat(cs.paddingBottom)||0;h+=parseFloat(getComputedStyle(root.lastElementChild).marginBottom)||0;}catch(e){}}var sh=Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0);if(h>window.innerHeight)h=Math.max(h,sh);if(!h||h<1)h=sh;if(h&&Math.abs(h-lastH)>1){lastH=h;parent.postMessage({ocDesigner:'fit',h:Math.ceil(h)},'*');}}" +
  "window.addEventListener('load',function(){report();setTimeout(report,300);setTimeout(report,900);});" +
  "if(window.ResizeObserver){try{new ResizeObserver(report).observe(document.documentElement);}catch(e){}}" +
  "try{new MutationObserver(report).observe(document.body,{childList:true,subtree:true,attributes:true});}catch(e){}" +
  "setInterval(report,700);" +
  "document.addEventListener('wheel',function(e){parent.postMessage({ocDesigner:'wheel',dy:e.deltaY,mode:e.deltaMode},'*');if(e.cancelable)e.preventDefault();},{passive:false});" +
  "document.addEventListener('keydown',function(e){var k=e.key;if(k==='PageDown'||k==='PageUp'||k==='Home'||k==='End'||k===' '||k.indexOf('Arrow')===0){var t=e.target;var form=!!(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.tagName==='BUTTON'||t.isContentEditable));parent.postMessage({ocDesigner:'key',key:k,form:form},'*');e.preventDefault();}});" +
  "})();";

function buildShareRendererDocument(page: { ui: string; title: string; expectAnswer: boolean }, bundle: string, seamless: boolean): string {
  const data = JSON.stringify(page).replace(/</g, "\\u003c");
  const tokens = tokenCssText();
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>" + escapeHtml(page.title) + "</title>",
    // Response runs stack inside one column: drop the share root's own
    // padding/width/background so consecutive segments read as one page.
    seamless ? "<style>#oc-share-root{padding:10px 12px!important;max-width:none!important;margin:0!important}html,body{background:var(--background)!important}#oc-share-root .oc-ui-block:first-child .oc-box em{color:var(--muted-foreground);font-style:normal;font-size:.85em}</style>" : "",
    // html:root escalation: the bundle appends its own :root theme style at
    // runtime, after this document is parsed; equal-specificity :root rules
    // from the later stylesheet would win order over ours.
    tokens ? "<style>html:root{" + tokens + "}</style>" : "",
    '<script type="application/json" id="' + SHARE_PAGE_DATA_ID + '">' + data + "<\/script>",
    "</head><body><div id=\"" + SHARE_PAGE_ROOT_ID + "\"></div>",
    hostVariantStub(),
    "<script>" + inlineScriptText(bundle) + "<\/script>",
    "<script>" + FRAME_REPORTER + "<\/script>",
    "</body></html>",
  ].join("");
}

// --- designer state -----------------------------------------------------------
const srcEl = document.getElementById("src") as HTMLTextAreaElement;
const statusEl = document.getElementById("status") as HTMLElement;
const framesEl = document.getElementById("frames") as HTMLElement;
const toggleExplorerBtn = document.getElementById("toggle-explorer") as HTMLButtonElement;
const viewPreviewBtn = document.getElementById("view-preview") as HTMLButtonElement;
const viewEditBtn = document.getElementById("view-edit") as HTMLButtonElement;
const explorerEl = document.getElementById("explorer") as HTMLElement;
const panelSource = document.getElementById("panel-source") as HTMLElement;
const panelPreview = document.getElementById("panel-preview") as HTMLElement;
const loadedPathEl = document.getElementById("loaded-path") as HTMLButtonElement;
const saveBtn = document.getElementById("save") as HTMLButtonElement;
const templateTreeEl = document.getElementById("template-tree") as HTMLElement;
const templatesStatusEl = document.getElementById("templates-status") as HTMLElement;
const templateSearchEl = document.getElementById("template-search") as HTMLInputElement;

// Path of the file the source was loaded from (explorer or Files
// action), or null for pasted/standalone text. Save-back only exists when
// this is set; it is cleared when the project directory changes so edits
// can never be written into a different project.
let loadedPath: string | null = null;
let currentDirectory: string | null = null;

// File-editor surface (host Files opened a *.template.md with our entry):
// the host owns the tree, path header, tabs, and saving there, so the
// explorer and panel save chrome hide; edits are reported back through the
// save tracker instead of host.writeFile.
let isFileSurface = false;
let fileSurfaceRegistered = false;
let fileReadOnly = false;
let fileTracker: ReturnType<typeof createFileSaveTracker> | null = null;
function contentVersion(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return text.length + ":" + (hash >>> 0).toString(36);
}

let bundle: string | null = null;
let timer: number | null = null;
let dirty = true;
let hasRendered = false;

let statusTimer: number | null = null;
function setStatus(msg: string, isError?: boolean): void {
  if (statusTimer !== null) clearTimeout(statusTimer);
  statusEl.textContent = msg;
  statusEl.className = isError ? "is-error" : "";
  if (!isError) {
    // Render notices fade out 2s after the latest one (each new status
    // resets the timer); errors stay until replaced.
    statusTimer = window.setTimeout(() => { statusEl.className = "is-hidden"; }, 2000);
  }
}

type ViewName = "source" | "preview";
let currentView: ViewName = "source";
function setView(which: ViewName, skipRender?: boolean): void {
  currentView = which;
  const preview = which === "preview";
  viewPreviewBtn.setAttribute("aria-pressed", String(preview));
  viewEditBtn.setAttribute("aria-pressed", String(!preview));
  panelSource.hidden = preview;
  panelPreview.hidden = !preview;
  if (preview) {
    try { panelPreview.focus({ preventScroll: true }); } catch (e) { /* focus optional */ }
  }
  if (preview && !skipRender) render();
}
function showPreview(): void { setView("preview", true); render(true); }
viewPreviewBtn.addEventListener("click", () => setView("preview"));
viewEditBtn.addEventListener("click", () => setView("source", true));

// Explorer (Files-style side tree): open by default on wide panels, closed
// on narrow ones; picking a file on a narrow panel closes it again.
let explorerOpen = !(window.matchMedia && window.matchMedia("(max-width: 500px)").matches);
function setExplorerOpen(open: boolean): void {
  explorerOpen = open;
  explorerEl.hidden = !open;
  toggleExplorerBtn.setAttribute("aria-pressed", String(open));
  if (open) void refreshTemplates(false);
}
toggleExplorerBtn.addEventListener("click", () => setExplorerOpen(!explorerOpen));
document.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.key === "1") { e.preventDefault(); setView("source", true); }
  else if (e.key === "2") { e.preventDefault(); setView("preview"); }
  else if (e.key === "3") { e.preventDefault(); setExplorerOpen(!explorerOpen); }
  else if ((e.key === "s" || e.key === "S") && loadedPath && !isFileSurface) { e.preventDefault(); void saveLoadedFile(); }
});

// --- scrolling: panel keydown + frame postMessage forwards --------------------
function scrollPreviewByKey(key: string, formTarget: boolean): boolean {
  const sc = panelPreview;
  if (!sc || sc.hidden) return false;
  const maxTop = Math.max(0, sc.scrollHeight - sc.clientHeight);
  const page = Math.max(40, sc.clientHeight * 0.9);
  let handled = true;
  if (key === "PageDown") sc.scrollTop = Math.min(maxTop, sc.scrollTop + page);
  else if (key === "PageUp") sc.scrollTop = Math.max(0, sc.scrollTop - page);
  else if (key === "Home") sc.scrollTop = 0;
  else if (key === "End") sc.scrollTop = maxTop;
  else if (key === "ArrowDown" && !formTarget) sc.scrollTop = Math.min(maxTop, sc.scrollTop + 40);
  else if (key === "ArrowUp" && !formTarget) sc.scrollTop = Math.max(0, sc.scrollTop - 40);
  else if (key === " " && !formTarget) sc.scrollTop = Math.min(maxTop, sc.scrollTop + page);
  else handled = false;
  return handled;
}

panelPreview.addEventListener("keydown", (e) => {
  const t = e.target as HTMLElement | null;
  const formTarget = !!(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.tagName === "BUTTON" || t.isContentEditable));
  if (scrollPreviewByKey(e.key, formTarget)) { e.preventDefault(); e.stopPropagation(); }
});

window.addEventListener("message", (e) => {
  const d = e.data as { ocDesigner?: string; h?: number; dy?: number; mode?: number; key?: string; form?: boolean } | null;
  if (!d || typeof d !== "object" || typeof d.ocDesigner !== "string") return;
  if (d.ocDesigner === "fit" && typeof d.h === "number" && d.h > 0) {
    framesEl.querySelectorAll("iframe.oc-frame").forEach((f) => {
      const frame = f as HTMLIFrameElement;
      if (frame.contentWindow === e.source) frame.style.height = d.h + "px";
    });
  } else if (d.ocDesigner === "wheel" && typeof d.dy === "number") {
    const sc = panelPreview;
    if (!sc || sc.hidden) return;
    const maxTop = sc.scrollHeight - sc.clientHeight;
    if (maxTop <= 0) return;
    const dy = d.dy * (d.mode === 1 ? 16 : d.mode === 2 ? sc.clientHeight : 1);
    let next = sc.scrollTop + dy;
    if (next < 0) next = 0;
    if (next > maxTop) next = maxTop;
    if (next !== sc.scrollTop) sc.scrollTop = next;
  } else if (d.ocDesigner === "key" && typeof d.key === "string") {
    scrollPreviewByKey(d.key, !!d.form);
  }
});

// --- frames -------------------------------------------------------------------
function makeFrame(page: { ui: string; title: string; expectAnswer: boolean }, seamless: boolean): HTMLIFrameElement {
  const f = document.createElement("iframe");
  f.className = "oc-frame";
  f.title = page.title;
  f.srcdoc = buildShareRendererDocument(page, bundle as string, seamless);
  return f;
}

type Seg = { kind: "anchor"; code: string; title: string };
function makeAnchorFrame(seg: Seg): HTMLElement {
  let doc = "";
  try {
    const parsed = JSON.parse(seg.code) as { anchor?: unknown; view?: unknown };
    doc = renderAnchorHtml(parsed.anchor, parsed.view ?? null);
  } catch (e) { doc = ""; }
  if (!doc) {
    const note = document.createElement("p");
    note.className = "frame-note";
    note.textContent = "Anchor fence could not be rendered (expected JSON {anchor, view}).";
    return note;
  }
  const tokens = tokenCssText();
  if (tokens) doc = doc.replace("</head>", "<style>html:root{" + tokens + "}html,body{background:var(--background)!important}</style></head>");
  doc = doc.replace("</body>", "<script>" + inlineScriptText(FRAME_REPORTER) + "<\/script></body>");
  const f = document.createElement("iframe");
  f.className = "oc-frame";
  f.title = seg.title;
  f.srcdoc = doc;
  return f;
}

// --- response mode: render like a model reply in chat -------------------------
// Segmentize the source the way the chat Markdown renderer does (Markdown
// text with fenced blocks woven through), then merge each run of
// Markdown+blocks between anchors into ONE native program drawn by one
// share document. Anchors become their own frames, as the tutor's
// openchamber_render html page appears in chat. tinyjs wiring is not run
// in preview (checks draw inert, like a read-only shared page).
function bracketDepthDelta(line: string): number {
  let d = 0, inStr = false, esc = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === "\"") inStr = false; }
    else if (ch === "\"") inStr = true;
    else if (ch === "[" || ch === "(" || ch === "{") d += 1;
    else if (ch === "]" || ch === ")" || ch === "}") d -= 1;
  }
  return d;
}

type Stmt = { name: string | null; expr: string };
function splitStatements(code: string): Stmt[] {
  const lines = String(code).split("\n"), stmts: Stmt[] = [];
  let cur: Stmt | null = null, depth = 0;
  lines.forEach((line) => {
    const m = line.match(/^([A-Za-z_]\w*)\s*=(?![=>])\s*([\s\S]*)$/);
    if (m && depth === 0) { cur = { name: m[1], expr: m[2] }; stmts.push(cur); }
    else if (cur) cur.expr += "\n" + line;
    else if (line.trim()) { cur = { name: null, expr: line }; stmts.push(cur); }
    depth += bracketDepthDelta(line);
    if (depth < 0) depth = 0;
  });
  return stmts;
}

function renameOutsideStrings(code: string, map: Record<string, string>): string {
  let out = "", inStr = false, esc = false, i = 0;
  while (i < code.length) {
    const ch = code[i];
    if (inStr) {
      out += ch;
      if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === "\"") inStr = false;
      i += 1;
    } else if (ch === "\"") { inStr = true; out += ch; i += 1; }
    else if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < code.length && /[\w]/.test(code[j])) j += 1;
      const word = code.slice(i, j);
      out += map[word] || word;
      i = j;
    } else { out += ch; i += 1; }
  }
  return out;
}

function cleanMdChunk(text: string): string {
  let t = String(text).replace(/<!--[\s\S]*?-->/g, "");
  t = t.replace(/<strong>([\s\S]*?)<\/strong>/g, "**$1**");
  t = t.replace(/<br\s*\/?>/g, "\n");
  t = t.replace(/<p[^>]*>/g, "\n\n").replace(/<\/p>/g, "\n\n");
  // Inline spans carry meaning (dot, muted text) that Text() cannot keep,
  // but stripping them must not join the words around them ("Formsready").
  t = t.replace(/<\/?span[^>]*>/gi, " ");
  t = t.replace(/<[^>]+>/g, "");
  return t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

// The lesson template's progress header is raw HTML (<div class=
// "unit-progress"> + up-line1/up-line2 spans) wrapping Progress fences.
// Native chat never renders that HTML: the tutor skill mandates a progress
// Card with a status Badge and the bars inside it. Translate the pattern
// to that native construct (status Badge inline beside the title renders
// its own dot; the muted time is an <em> suffix muted by the seamless
// frame style) instead of flattening it to Text().
type ProgressHeader = { title: string; lesson: string; status: string; time: string; dot: boolean };
function parseUnitProgressHeader(text: string): ProgressHeader | null {
  function clean(s: string | undefined): string { return s ? s.replace(/<[^>]+>/g, "").trim() : ""; }
  const titleM = text.match(/up-line1[\s\S]*?<strong>([\s\S]*?)<\/strong>/);
  const lessonM = text.match(/up-line2[\s\S]*?<strong>([\s\S]*?)<\/strong>/);
  if (!titleM || !lessonM) return null;
  const statusM = text.match(/up-ready[^>]*>([^<]*)</);
  const timeM = text.match(/up-time[^>]*>([^<]*)</);
  return {
    title: clean(titleM[1]),
    lesson: clean(lessonM[1]),
    status: clean(statusM && statusM[1]),
    time: clean(timeM && timeM[1]),
    dot: /up-dot/.test(text),
  };
}

type ResponseSeg =
  | { kind: "ui"; code: string }
  | { kind: "md"; text: string }
  | { kind: "anchor"; code: string };

function segmentizeResponse(text: string): ResponseSeg[] {
  let t = String(text).replace(/^\uFEFF/, "");
  const fm = t.match(/^---\n[\s\S]*?\n---\n/);
  if (fm) t = t.slice(fm[0].length);
  const segs: ResponseSeg[] = [];
  function pushMd(chunk: string): void {
    if (chunk == null) return;
    if (/^\s*root\s*=/m.test(chunk) && !/^\s*#{1,6}\s/m.test(chunk)) segs.push({ kind: "ui", code: chunk });
    else segs.push({ kind: "md", text: chunk });
  }
  const re = /```([A-Za-z0-9_-]*)\n([\s\S]*?)```/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    pushMd(t.slice(last, m.index));
    if (m[1] === "openui-lang") segs.push({ kind: "ui", code: m[2] });
    else if (m[1] === "anchorhtml") segs.push({ kind: "anchor", code: m[2] });
    else if (m[1] === "tinyjs") { /* wiring only; not run in preview */ }
    else segs.push({ kind: "md", text: "```" + m[1] + "\n" + m[2] + "```" });
    last = m.index + m[0].length;
  }
  pushMd(t.slice(last));
  return segs;
}

function buildRunProgram(runSegs: ResponseSeg[]): string | null {
  const decls: string[] = [], children: string[] = [];
  let counter = 0;
  function processUi(seg: { kind: "ui"; code: string }, counterNum: number): string | null {
    const stmts = splitStatements(seg.code);
    const map: Record<string, string> = {};
    stmts.forEach((s) => { if (s.name) map[s.name] = s.name === "root" ? "seg" + counterNum : "f" + counterNum + "_" + s.name; });
    let rootExpr: string | null = null;
    stmts.forEach((s) => {
      if (!s.name) return;
      if (s.name === "root") rootExpr = renameOutsideStrings(s.expr, map);
      else decls.push(map[s.name] + " = " + renameOutsideStrings(s.expr, map));
    });
    if (rootExpr == null) return null;
    decls.push("seg" + counterNum + " = " + rootExpr);
    return "seg" + counterNum;
  }
  for (let idx = 0; idx < runSegs.length; idx++) {
    counter += 1;
    const seg = runSegs[idx];
    if (seg.kind === "md") {
      const header = /unit-progress/.test(seg.text) ? parseUnitProgressHeader(seg.text) : null;
      if (header) {
        const headerCounter = counter;
        const cardChildren: string[] = [];
        if (header.status) {
          const badgeName = "f" + counter + "_badge";
          decls.push(badgeName + " = Badge(" + JSON.stringify(header.status) + ", \"success\")");
          cardChildren.push(badgeName);
        }
        // Muted time suffix: bundle markdown strips span class/style (and
        // Row spreads its children), so emit <em> (survives sanitizing) and
        // mute it with a scoped rule in the seamless frame style above.
        const lessonMd = "**" + header.lesson + "**" + (header.time ? " <em>" + header.time + "</em>" : "");
        const lessonName = "f" + counter + "_lesson";
        decls.push(lessonName + " = Text(" + JSON.stringify(lessonMd) + ")");
        cardChildren.push(lessonName);
        // Progress fences inside the header div belong to the card.
        while (idx + 1 < runSegs.length && runSegs[idx + 1].kind === "ui") {
          idx += 1;
          counter += 1;
          const uiName = processUi(runSegs[idx] as { kind: "ui"; code: string }, counter);
          if (uiName) cardChildren.push(uiName);
        }
        if (idx + 1 < runSegs.length && runSegs[idx + 1].kind === "md" && !cleanMdChunk((runSegs[idx + 1] as { kind: "md"; text: string }).text)) idx += 1;
        const cardTitle = header.title;
        const cardSeg = "seg" + headerCounter;
        decls.push(cardSeg + " = Card(" + JSON.stringify(cardTitle) + ", [" + cardChildren.join(", ") + "])");
        children.push(cardSeg);
        continue;
      }
      const clean = cleanMdChunk(seg.text);
      if (!clean) continue;
      const tn = "seg" + counter;
      decls.push(tn + " = Text(" + JSON.stringify(clean) + ")");
      children.push(tn);
      continue;
    }
    if (seg.kind === "anchor") continue; // handled by responsePages flush
    const rootName = processUi(seg, counter);
    if (rootName) children.push(rootName);
  }
  if (!children.length) return null;
  return "root = Stack([" + children.join(", ") + "])\n" + decls.join("\n") + "\n";
}

type PageSeg =
  | { kind: "share"; seamless: boolean; page: { ui: string; title: string; expectAnswer: boolean } }
  | Seg;

function responsePages(text: string, title: string): PageSeg[] {
  const segs = segmentizeResponse(text);
  const pages: PageSeg[] = [];
  let run: ResponseSeg[] = [];
  function flush(): void {
    const prog = buildRunProgram(run);
    run = [];
    if (prog) pages.push({ kind: "share", seamless: true, page: { ui: prog, title: title, expectAnswer: false } });
  }
  segs.forEach((seg) => {
    if (seg.kind === "anchor") { flush(); pages.push({ kind: "anchor", code: seg.code, title: title + " — anchor" }); }
    else run.push(seg);
  });
  flush();
  return pages;
}

// Mode is inferred from the source, no selector needed: a lone program
// (one root=, no fences) renders as that program; anything else renders
// as a full response (Markdown + blocks woven through, anchors inline).
function isSingleProgram(text: string): boolean {
  const t = String(text).trim();
  if (!t || t.indexOf("```") !== -1) return false;
  if ((t.match(/^root\s*=/gm) || []).length !== 1) return false;
  const lines = t.split("\n").filter((l) => {
    const s = l.trim();
    return s && s.indexOf("//") !== 0 && s.indexOf("/*") !== 0 && s.indexOf("*") !== 0;
  });
  return lines.length > 0 && /^root\s*=/.test(lines[0]);
}

function pagesForSource(): PageSeg[] {
  const text = srcEl.value;
  if (!text.trim()) return [];
  if (isSingleProgram(text)) {
    return [{ kind: "share", seamless: true, page: { ui: text, title: PAGE_TITLE, expectAnswer: false } }];
  }
  return responsePages(text, PAGE_TITLE);
}

function render(force?: boolean): void {
  if (!bundle) { setStatus("Renderer bundle not loaded yet.", true); return; }
  // Renders are expensive (each frame inlines the multi-MB bundle): only
  // rebuild when the source changed, unless explicitly forced.
  if (!force && hasRendered && !dirty) return;
  const pages = pagesForSource();
  framesEl.textContent = "";
  if (!pages.length) {
    const note = document.createElement("p");
    note.className = "frame-note";
    note.textContent = "Source is empty.";
    framesEl.appendChild(note);
    dirty = false;
    hasRendered = true;
    setStatus("Nothing to render.");
    return;
  }
  pages.forEach((seg) => {
    framesEl.appendChild(seg.kind === "anchor" ? makeAnchorFrame(seg) : makeFrame(seg.page, seg.seamless));
  });
  dirty = false;
  hasRendered = true;
  if (!panelPreview.hidden) {
    try { panelPreview.focus({ preventScroll: true }); } catch (e) { /* focus optional */ }
  }
  setStatus(pages.length + " frame(s) rendered with the bundled OpenChamber share renderer (" +
    Math.round(bundle.length / 1024) + " KiB).");
}

function scheduleRender(): void {
  dirty = true;
  if (timer !== null) clearTimeout(timer);
  timer = window.setTimeout(() => { render(); }, 800);
}

document.getElementById("render")!.addEventListener("click", showPreview);
function reportFileEdit(): void {
  if (isFileSurface && fileTracker && host && !fileReadOnly) {
    host.reportFileChange(fileTracker.observe(contentVersion(srcEl.value)));
  }
}
srcEl.addEventListener("input", () => {
  scheduleRender();
  reportFileEdit();
});
srcEl.addEventListener("paste", () => { dirty = true; });
srcEl.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); showPreview(); }
  if (e.key === "Tab" && !srcEl.readOnly) {
    e.preventDefault();
    const s = srcEl.selectionStart;
    srcEl.setRangeText("  ", s, srcEl.selectionEnd, "end");
    scheduleRender();
    reportFileEdit();
  }
});
document.getElementById("copy")!.addEventListener("click", () => {
  function done(): void { setStatus("Source copied."); }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(srcEl.value).then(done, () => { srcEl.select(); document.execCommand("copy"); done(); });
  } else { srcEl.select(); document.execCommand("copy"); done(); }
});
document.getElementById("download")!.addEventListener("click", () => {
  const blob = new Blob([srcEl.value], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "openui-source" + (isSingleProgram(srcEl.value) ? ".openui.txt" : ".md");
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); }, 1000);
});
window.addEventListener("resize", () => { /* frame heights arrive by postMessage */ });

// --- file-backed source: load / save-back -------------------------------------
// Guest paths must use "/" (the host rejects backslashes), so normalise any
// Windows-style path an item carries before handing it to the host.
function normalizeGuestPath(path: string): string {
  return path.replace(/\\/g, "/");
}
function errorText(e: unknown): string {
  if (e instanceof Error) {
    const code = (e as { code?: unknown }).code;
    return typeof code === "string" && code ? code + ": " + e.message : e.message;
  }
  return String(e);
}
// Loaded paths may be absolute (Files action items carry the full host
// path) while tree paths are project-relative, so match by suffix too.
function isLoadedFile(path: string): boolean {
  return loadedPath !== null && (loadedPath === path || loadedPath.endsWith("/" + path));
}
function setLoadedPath(path: string | null): void {
  loadedPath = path;
  loadedPathEl.textContent = path ?? "";
  loadedPathEl.title = path ?? "";
  // In the file-editor surface the host shows the path and owns saving.
  loadedPathEl.hidden = !path || isFileSurface;
  saveBtn.hidden = !path || isFileSurface;
  templateTreeEl.querySelectorAll("button.tree-file").forEach((b) => {
    b.setAttribute("aria-current", String(!!b.dataset.path && isLoadedFile(b.dataset.path)));
  });
}
async function loadFileIntoPanel(rawPath: string): Promise<void> {
  const path = normalizeGuestPath(rawPath);
  if (!host) { setStatus("Files need the OpenChamber host; this preview has none.", true); return; }
  try {
    const result = await host.readFile(path);
    srcEl.value = result.content;
    setLoadedPath(path);
    dirty = true;
    if (window.matchMedia && window.matchMedia("(max-width: 500px)").matches) setExplorerOpen(false);
    showPreview();
  } catch (e) {
    setStatus("Could not read " + path + ": " + errorText(e), true);
  }
}
async function saveLoadedFile(): Promise<void> {
  if (!host || !loadedPath || isFileSurface) return;
  try {
    await host.writeFile(loadedPath, srcEl.value);
    setStatus("Saved " + loadedPath + ".");
  } catch (e) {
    setStatus("Save failed for " + loadedPath + ": " + errorText(e), true);
  }
}
saveBtn.addEventListener("click", () => { void saveLoadedFile(); });
loadedPathEl.addEventListener("click", () => {
  if (!loadedPath) return;
  const done = () => setStatus("Path copied.");
  if (host?.writeClipboard) host.writeClipboard(loadedPath).then(done, () => setStatus("Could not copy the path.", true));
  else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(loadedPath).then(done, () => setStatus("Could not copy the path.", true));
});

// --- file-editor surface (host Files) ------------------------------------------
// Same entry as the panel; ctx.surface === "file" tells us the host mounted
// us as the *.template.md editor. The host keeps the file: it hands us the
// text, asks for snapshots on save/handoff, and owns writing, line endings,
// autosave, and reloads on external change (per SDK API.md).
function enterFileSurface(): void {
  isFileSurface = true;
  document.body.classList.add("oc-file-surface");
  toggleExplorerBtn.hidden = true;
  setExplorerOpen(false);
  setLoadedPath(loadedPath);
  if (fileSurfaceRegistered || !host) return;
  fileSurfaceRegistered = true;
  host.onFileOpen((doc) => {
    if (doc.encoding !== "text") { host!.reportFileUnsupported(); return; }
    fileReadOnly = doc.readOnly;
    srcEl.readOnly = doc.readOnly;
    fileTracker = createFileSaveTracker(contentVersion(doc.content));
    srcEl.value = doc.content;
    setLoadedPath(normalizeGuestPath(doc.path));
    dirty = true;
    showPreview();
  });
  host.onFileSnapshot(() => ({ content: srcEl.value, version: contentVersion(srcEl.value) }));
  host.onFileSaved((version) => {
    if (!fileTracker) return;
    const stillDirty = fileTracker.markSaved(version);
    host!.reportFileChange({ dirty: stillDirty, edited: false });
  });
}

// --- Template explorer ---------------------------------------------------------
let templatesScannedFor: string | null = null;
let templatesScanning = false;
let lastScan: { rootFiles: TemplateFile[]; folders: TemplateFolder[] } | null = null;

function setTemplatesMessage(text: string | null): void {
  templatesStatusEl.textContent = text ?? "";
  templatesStatusEl.hidden = !text;
}
function templateFileButton(file: TemplateFile): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tree-file";
  btn.textContent = file.name;
  btn.dataset.path = file.path;
  btn.title = file.path;
  btn.setAttribute("aria-current", String(isLoadedFile(file.path)));
  btn.addEventListener("click", () => { void loadFileIntoPanel(file.path); });
  return btn;
}
function folderListItem(folder: TemplateFolder): HTMLLIElement {
  const li = document.createElement("li");
  const ul = document.createElement("ul");
  const label = document.createElement("button");
  label.type = "button";
  label.className = "tree-folder";
  label.setAttribute("aria-expanded", "true");
  const chevron = document.createElement("span");
  chevron.className = "tree-chevron";
  chevron.textContent = "▾";
  label.appendChild(chevron);
  label.appendChild(document.createTextNode(folder.name));
  label.addEventListener("click", () => {
    const expanded = label.getAttribute("aria-expanded") !== "false";
    label.setAttribute("aria-expanded", String(!expanded));
    chevron.textContent = expanded ? "▸" : "▾";
    ul.hidden = expanded;
  });
  li.appendChild(label);
  folder.files.forEach((f) => {
    const item = document.createElement("li");
    item.appendChild(templateFileButton(f));
    ul.appendChild(item);
  });
  folder.folders.forEach((sub) => ul.appendChild(folderListItem(sub)));
  li.appendChild(ul);
  return li;
}
function renderTemplateTree(rootFiles: TemplateFile[], folders: TemplateFolder[], emptyText: string | null = "No *.template.md files found in this project. Name a file e.g. reply.template.md, then Refresh."): void {
  templateTreeEl.textContent = "";
  if (!rootFiles.length && !folders.length) {
    if (emptyText) {
      const empty = document.createElement("p");
      empty.className = "tree-empty";
      empty.textContent = emptyText;
      templateTreeEl.appendChild(empty);
    }
    return;
  }
  const ul = document.createElement("ul");
  rootFiles.forEach((f) => {
    const item = document.createElement("li");
    item.appendChild(templateFileButton(f));
    ul.appendChild(item);
  });
  folders.forEach((folder) => ul.appendChild(folderListItem(folder)));
  templateTreeEl.appendChild(ul);
}
// In-memory explorer search: keep files whose name/path matches, plus the
// folder chain containing them (a matching folder name keeps its subtree).
function filterFolder(folder: TemplateFolder, q: string): TemplateFolder | null {
  if (folder.name.toLowerCase().includes(q)) return folder;
  const files = folder.files.filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q));
  const folders: TemplateFolder[] = [];
  folder.folders.forEach((sub) => {
    const kept = filterFolder(sub, q);
    if (kept) folders.push(kept);
  });
  if (!files.length && !folders.length) return null;
  return { name: folder.name, path: folder.path, files, folders };
}
function renderFilteredTemplates(): void {
  if (!lastScan) return;
  const q = templateSearchEl.value.trim().toLowerCase();
  if (!q) { renderTemplateTree(lastScan.rootFiles, lastScan.folders); return; }
  const rootFiles = lastScan.rootFiles.filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q));
  const folders: TemplateFolder[] = [];
  lastScan.folders.forEach((folder) => {
    const kept = filterFolder(folder, q);
    if (kept) folders.push(kept);
  });
  renderTemplateTree(rootFiles, folders, "No templates match “" + templateSearchEl.value.trim() + "”.");
}
templateSearchEl.addEventListener("input", renderFilteredTemplates);
async function refreshTemplates(force: boolean): Promise<void> {
  if (templatesScanning) return;
  if (!host) {
    lastScan = null;
    renderTemplateTree([], [], null);
    setTemplatesMessage("Templates need the OpenChamber host; this preview has none.");
    return;
  }
  if (currentDirectory === null) {
    lastScan = null;
    renderTemplateTree([], [], null);
    setTemplatesMessage("No project is open. Open a project, then Refresh to look for *.template.md files.");
    return;
  }
  if (!force && templatesScannedFor === currentDirectory) return;
  templatesScanning = true;
  setTemplatesMessage("Scanning the project for *.template.md files…");
  try {
    // Project-scope paths: "." is the project root on the host, whatever
    // string form ctx.directory takes, so the walk never depends on it.
    const scan = await scanTemplates((path) => host!.listDir(path));
    templatesScannedFor = currentDirectory;
    lastScan = scan;
    renderFilteredTemplates();
    setTemplatesMessage(scan.truncated
      ? "Scan stopped early (" + scan.scannedFolders + " folders reached the scan limits); showing what was found."
      : null);
  } catch (e) {
    lastScan = null;
    renderTemplateTree([], [], null);
    setTemplatesMessage("Could not list templates: " + errorText(e) + ". Allow the files capability for this extension, then Refresh.");
  } finally {
    templatesScanning = false;
  }
}
document.getElementById("templates-refresh")!.addEventListener("click", () => { void refreshTemplates(true); });

// --- host connection ----------------------------------------------------------
let host: ReturnType<typeof connectHost> | null = null;
try {
  host = connectHost();
} catch (e) {
  host = null; // standalone preview without a host: neutral defaults apply
}
if (host) {
  host.onReady((ctx) => {
    if (ctx?.surface === "file") enterFileSurface();
    try { applyHostReady(ctx, document.documentElement); } catch (e) { /* older snapshot */ }
    const prevCss = tokenCssText();
    const prevMode = hostMode;
    if (ctx?.theme?.mode === "light" || ctx?.theme?.mode === "dark") hostMode = ctx.theme.mode;
    if (ctx?.theme?.tokens) hostTokens = ctx.theme.tokens as Tokens;
    if (typeof ctx?.directory === "string" || ctx?.directory === null) {
      const prevDirectory = currentDirectory;
      currentDirectory = ctx.directory;
      // The boot-time scan ran before the directory arrived; scan now that
      // it is known (only the first ready wins this, later switches come
      // through onDirectory).
      if (ctx.directory !== prevDirectory && ctx.directory !== null && explorerOpen) void refreshTemplates(false);
    }
    // Theme changed under an already-rendered preview: rebuild frames so
    // their injected token styles follow the new host theme.
    if (bundle && hasRendered && (prevMode !== hostMode || prevCss !== tokenCssText())) render(true);
  });
  host.onDirectory((directory) => {
    const changed = directory !== currentDirectory;
    currentDirectory = directory;
    if (changed) {
      // The loaded file belonged to the previous project; keep its text as
      // standalone source rather than risk saving it into the new project.
      setLoadedPath(null);
      templatesScannedFor = null;
      lastScan = null;
      if (explorerOpen) void refreshTemplates(false);
    }
  });
  host.onItem((item) => {
    if (item?.kind === "file" && !item.isDirectory) {
      const path = normalizeGuestPath(item.path);
      // onItem replays on ready/directory updates; only load a new file so
      // an edit in progress is never wiped by a re-delivered item.
      if (path !== loadedPath) void loadFileIntoPanel(path);
    }
  });
}

// --- boot ---------------------------------------------------------------------
// Apply the initial explorer state without scanning yet: the first ready
// either scans (panel surface, explorer open) or hides it (file surface).
explorerEl.hidden = !explorerOpen;
toggleExplorerBtn.setAttribute("aria-pressed", String(explorerOpen));
srcEl.value = STARTER;
fetch("share-document.js")
  .then((r) => {
    if (!r.ok) throw new Error("share-document.js HTTP " + r.status);
    return r.text();
  })
  .then((text) => {
    bundle = text;
    render();
  })
  .catch((e) => {
    setStatus("OpenChamber renderer bundle missing (" + (e as Error).message + "). Reinstall the extension.", true);
  });
