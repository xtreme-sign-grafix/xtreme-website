// Changes made in the visual editor (/admin/) are stored in src/_data/pageEdits.json and laid over the
// built pages here, so the page templates keep their normal text and the editor can reach every block,
// text, button and photo of every page without the templates being rewritten.
//
// How a piece of the page is recognised:
//   block  = each element directly inside <main>; key = its id, or "b" + a hash of its first text
//   text   = the outermost element holding only text and simple inline tags (b, a, span, small…);
//            key = "t" + a hash of the text as the template wrote it (+ "-2", "-3" for repeats on a page)
//   button = a.btn inside a row of buttons; the row's key = "g" + a hash of the row
//   photo  = an <img> outside sliders and data-driven areas; key = "i" + a hash of its file
// Values that come from Site settings (phone, street…) are swapped for {tokens} before hashing and
// in saved texts, so changing the phone number in Settings still updates every edited text.
// Areas filled from Site settings carry data-src="…" in the template and are left alone here.

const VOID = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
const RAW = new Set(["script", "style", "textarea", "title"]);
const INLINE = new Set("a b strong em i br span small sup sub abbr cite mark q s u time wbr".split(" "));
const SKIP_TAGS = new Set(["script", "style", "svg", "form", "nav", "button", "select", "template", "table", "noscript"]);
const SKIP_CLASS = /(^|\s)(slider|crumbs|sr|vh|cmp|stars|sl-dots)(\s|$)/;
// tags that can be the repeated items of a list (steps, questions, cards, tiles, list items…)
const ITEM_TAGS = new Set(["li", "div", "figure", "details", "a", "span", "article", "blockquote", "dl"]);

// ---------- a very small HTML tree (the pages are our own, well-formed output) ----------
function parse(html) {
  const root = { tag: "#root", children: [] };
  let cur = root;
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/gi;
  let last = 0, m;
  const text = (s) => { if (s) cur.children.push({ text: s }); };
  while ((m = re.exec(html))) {
    text(html.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) { // closing tag
      const name = m[1].toLowerCase();
      let n = cur; while (n !== root && n.tag !== name) n = n.parent;
      if (n !== root) cur = n.parent;
      continue;
    }
    if (!m[2]) { cur.children.push({ text: m[0] }); continue; } // comment / doctype
    const el = { tag: m[2].toLowerCase(), name: m[2], attrs: parseAttrs(m[3] || ""), children: [], parent: cur };
    cur.children.push(el);
    if (RAW.has(el.tag)) {
      const end = html.toLowerCase().indexOf(`</${el.tag}`, last);
      const stop = end < 0 ? html.length : end;
      el.children.push({ text: html.slice(last, stop) });
      const close = html.indexOf(">", stop);
      last = re.lastIndex = close < 0 ? html.length : close + 1;
      continue;
    }
    if (!VOID.has(el.tag) && !m[4]) cur = el; else el.selfClose = !!m[4];
  }
  text(html.slice(last));
  return root;
}
function parseAttrs(s) {
  const out = []; const re = /([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g; let m;
  while ((m = re.exec(s))) out.push([m[1], m[2] ?? m[3] ?? m[4] ?? null]);
  return out;
}
const attr = (el, n) => { const a = el.attrs.find((x) => x[0] === n); return a ? a[1] : undefined; };
const has = (el, n) => el.attrs.some((x) => x[0] === n);
function setAttr(el, n, v) { const a = el.attrs.find((x) => x[0] === n); if (a) a[1] = v; else el.attrs.push([n, v]); }
const addClass = (el, c) => { if (c) setAttr(el, "class", ((attr(el, "class") || "") + " " + c).trim()); };
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function html(n) {
  if (n.text != null) return n.text;
  const inner = n.children.map(html).join("");
  if (n.tag === "#root") return inner;
  const a = n.attrs.map(([k, v]) => (v == null ? ` ${k}` : ` ${k}="${v}"`)).join("");
  const t = n.name || n.tag;
  if (VOID.has(n.tag)) return `<${t}${a}>`;
  if (n.selfClose) return `<${t}${a}/>`;
  return `<${t}${a}>${inner}</${t}>`;
}
const inner = (el) => el.children.map(html).join("");
const textOf = (n) => (n.text != null ? n.text : n.children.map(textOf).join(""));
const elKids = (el) => el.children.filter((c) => c.tag);
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
const norm = (s) => s.replace(/\s+/g, " ").trim();

export { parse, html as serialize };
// ---------- tokens: values from Site settings ----------
function tokenizer(tokens) {
  const list = Object.entries(tokens).filter(([, v]) => v && String(v).length > 3).sort((a, b) => String(b[1]).length - String(a[1]).length);
  return {
    to: (s) => list.reduce((acc, [k, v]) => acc.split(String(v)).join(`{${k}}`), s),
    from: (s) => list.reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), s),
  };
}

function isInlineOnly(el) {
  return el.children.every((c) => c.text != null ? !c.text.startsWith("<!--") : INLINE.has(c.tag) && isInlineOnly(c));
}
const hasText = (el) => /\S/.test(textOf(el).replace(/<!--[\s\S]*?-->/g, ""));
const skip = (el) => SKIP_TAGS.has(el.tag) || SKIP_CLASS.test(attr(el, "class") || "") || attr(el, "data-src") != null || (attr(el, "aria-hidden") === "true" && !has(el, "data-xedit"));
const isBtn = (el) => el.tag === "a" && /(^|\s)btn(\s|$)/.test(attr(el, "class") || "");
const headingKind = (el) => { if (/^(h[4-6]|b|strong)$/.test(el.tag)) return "h"; for (let n = el; n && n.tag !== "#root"; n = n.parent) if (/^h[1-3]$/.test(n.tag)) return "h"; return /(^|\s)display(\s|$)/.test(attr(el, "class") || "") ? "h" : "t"; };

function classesFor(f, kind) {
  const c = [];
  if (f.size) c.push(`fs-${kind}-${String(f.size).toLowerCase()}`);
  if (f.color && /^[a-z]+$/.test(f.color)) c.push(`c-${f.color}`);
  if (f.hidden) c.push("xt-hid");
  return c.join(" ");
}
function customColor(el, f) {
  if (f.color === "custom" && /^#[0-9a-f]{6}$/i.test(f.custom || "")) setAttr(el, "style", ((attr(el, "style") || "") + `;color:${f.custom}`).replace(/^;/, ""));
}

// ---------- colours (design.json presets or #hex) ----------
function colour(design, key, custom) {
  if (key === "custom") return /^#[0-9a-f]{3,8}$/i.test(custom || "") ? custom : "";
  const c = ((design && design.colors) || []).find((x) => x.key === key);
  return c ? c.hex : "";
}

// ---------- buttons drawn from saved data ----------
const ARROW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
export function buttonHtml(b, i, design) {
  let cls = "btn" + (b.style ? " btn-" + b.style : "") + (b.hidden ? " xt-hid" : "");
  let style = "";
  if (b.style === "custom") {
    const v = { "--b-bg": colour(design, b.bg, b.bgCustom), "--b-fg": colour(design, b.fg, b.fgCustom), "--b-hbg": colour(design, b.hbg, b.hbgCustom), "--b-hfg": colour(design, b.hfg, b.hfgCustom) };
    style = Object.entries(v).filter(([, x]) => x).map(([k, x]) => `${k}:${x}`).join(";");
  }
  const ext = /^https?:/i.test(b.link || "") ? ' target="_blank" rel="noopener"' : "";
  return `<a href="${esc(b.link || "#")}" class="${cls}" data-xbtn="${i}"${style ? ` style="${style}"` : ""}${ext}>${esc(b.text || "")}${b.arrow ? ARROW : ""}</a>`;
}

// ---------- block look: background, text colour, accent, spacing ----------
export function blockLook(bs, design) {
  const cls = [], vars = [];
  if (bs.spaceTop) cls.push("pt-" + bs.spaceTop.toLowerCase());
  if (bs.spaceBottom) cls.push("pb-" + bs.spaceBottom.toLowerCase());
  if (bs.hidden) cls.push("xt-hid");
  else if (bs.soon) cls.push("xt-uc");
  if (bs.sticky) cls.push("xb-sticky");
  if (bs.fill) { cls.push("xb-fill"); if (bs.grow) cls.push("xb-grow-" + bs.grow.toLowerCase()); }
  if (bs.bg === "split") cls.push("xb-split");
  else { const v = colour(design, bs.bg, bs.bgCustom); if (v) { cls.push("xb-bg"); vars.push("--xb-bg:" + v); } }
  const fg = colour(design, bs.fg, bs.fgCustom); if (fg) { cls.push("xb-fg"); vars.push("--xb-fg:" + fg); }
  const ac = colour(design, bs.accent, bs.accentCustom); if (ac) { cls.push("xb-ac"); vars.push("--xb-ac:" + ac); }
  const ln = colour(design, bs.line, bs.lineCustom); if (ln) { cls.push("xb-ln"); vars.push("--xb-ln:" + ln); }
  return { cls: cls.join(" "), style: vars.join(";") };
}


// ---------- "Under construction": visitors see this notice instead of the block's contents ----------
export const SOON_TEXT = "We are still putting this part together. Need it now? We already do the work, so call us or ask for a quote.";
export function soonHtml(title, text, tokens = {}, level = "h2") {
  return `<div class="uc"><div class="wrap"><div class="uc-box"><p class="uc-tag">Under construction</p>${title ? `<${level} class="display">${title}</${level}>` : ""}<p class="uc-text">${esc(text || SOON_TEXT)}</p><div class="uc-btns"><a class="btn btn-hi" href="index.html#contact">Get a quote</a>${tokens.phone ? `<a class="uc-tel" href="${esc(tokens.tel || "")}">${esc(tokens.phone)}</a>` : ""}</div></div></div></div>`;
}
// the block's own heading, without the small line above it
function soonTitle(el) {
  let head = null;
  each(el, (n) => { if (!head && (n.tag === "h1" || n.tag === "h2")) head = n; });
  if (!head) return { title: "", level: "h2" };
  const words = (n) => (n.text != null ? n.text : n.tag === "br" ? " " : /(^|\s)(sr|eyebrow)(\s|$)/.test(attr(n, "class") || "") ? "" : n.children.map(words).join(""));
  return { title: norm(words(head).replace(/<!--[\s\S]*?-->/g, "")), level: head.tag };
}

// one set of saved changes: a page's, or the header & footer's (the same on every page)
function walker(edits, tk, photos, design, opts = {}) {
  const texts = edits.texts || {}, groups = edits.buttons || {}, images = edits.images || {}, lists = edits.lists || {};
  const seen = {};
  // which page is open must not change the keys (the menu marks the current page)
  const key = (prefix, s) => { const k = prefix + hash(norm(tk.to(s.replace(/ aria-current="page"/g, "")))); seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? `${k}-${seen[k]}` : k; };
  const skipX = (el) => (opts.nav && el.tag === "nav" && !SKIP_CLASS.test(attr(el, "class") || "") ? false : skip(el));
  const sig = (n) => n.tag + "." + norm((attr(n, "class") || "").replace(/(^|\s)xt-(hid|uc)(?=\s|$)/g, " ")); // hidden or marked items are still items of their list

  // runs of 2+ neighbours that look alike (same tag and classes) are the items of a list
  function lists_(el) {
    const dup = Number(attr(el, "data-xdup") || 1);
    if (dup > 1) { // e.g. the moving band: its words are written twice so the loop has no gap
      const all = elKids(el), half = all.slice(0, Math.floor(all.length / dup));
      const k = key("l", half.map(html).join(""));
      let items = half;
      if (Array.isArray(lists[k])) items = elKids(parse(lists[k].map((x) => tk.from(x)).join("\n")));
      const copies = [];
      for (let d = 1; d < dup; d++) for (const n of items) { const c = parse(html(n)).children.find((x) => x.tag); setAttr(c, "data-xcopy", ""); copies.push(c); }
      el.children = [...items, ...copies].flatMap((n) => [n, { text: "" }]);
      el.children.forEach((n) => n.tag && (n.parent = el));
      items.forEach((n, i) => { setAttr(n, "data-xli", k); setAttr(n, "data-xin", String(i)); });
      return;
    }
    const kids = el.children;
    const elIdx = kids.map((n, i) => (n.tag ? i : -1)).filter((i) => i >= 0);
    const runs = [];
    for (let i = 0; i < elIdx.length;) {
      const n = kids[elIdx[i]];
      if (!ITEM_TAGS.has(n.tag) || isBtn(n) || skipX(n)) { i++; continue; }
      let j = i + 1;
      while (j < elIdx.length && sig(kids[elIdx[j]]) === sig(n)) j++;
      if (j - i >= 2) runs.push([elIdx[i], elIdx[j - 1]]);
      i = j;
    }
    for (const [from, to] of runs.reverse()) { // from the end so indexes stay valid
      const run = kids.slice(from, to + 1);
      const k = key("l", run.map(html).join(""));
      let items = run.filter((n) => n.tag);
      if (Array.isArray(lists[k])) {
        items = elKids(parse(lists[k].map((x) => tk.from(x)).join("\n")));
        items.forEach((n) => (n.parent = el));
        kids.splice(from, to - from + 1, ...items.flatMap((n, i) => (i ? [{ text: "\n" }, n] : [n])));
      }
      items.forEach((n, i) => { setAttr(n, "data-xli", k); setAttr(n, "data-xin", String(i)); });
    }
  }

  function walk(el) {
    lists_(el);
    for (const c of elKids(el)) {
      if (skipX(c) || has(c, "data-xcopy")) continue;
      const kids = elKids(c);
      // row of buttons
      if (kids.length && kids.every(isBtn)) {
        const k = key("g", inner(c));
        setAttr(c, "data-xg", k);
        if (Array.isArray(groups[k])) c.children = [{ text: groups[k].map((x, i) => buttonHtml({ ...x, text: tk.from(x.text || ""), link: tk.from(x.link || "") }, i, design)).join("") }];
        else kids.forEach((btn, i) => setAttr(btn, "data-xbtn", String(i)));
        continue;
      }
      if (c.tag === "img") {
        const src = attr(c, "src") || "";
        if (!src || src.startsWith("data:")) continue;
        const k = key("i", src);
        setAttr(c, "data-xi", k);
        const o = images[k];
        const p = o && o.photo && photos.items && photos.items[o.photo];
        if (p) { setAttr(c, "src", esc(p.image)); setAttr(c, "alt", esc(p.alt || "")); }
        else if (o && o.src) { setAttr(c, "src", esc(o.src)); if (o.alt != null) setAttr(c, "alt", esc(o.alt)); }
        continue;
      }
      const ik = kids.length >= 2 && ["div", "span", "a", "figcaption"].includes(c.tag) && c.children.every((n) => n.tag || !/\S/.test(n.text));
      const h1split = c.tag === "h1" && kids.some((k) => /(^|\s)(sr|eyebrow)(\s|$)/.test(attr(k, "class") || ""));
      if (isInlineOnly(c) && hasText(c) && !ik && !h1split) {
        const k = key("t", inner(c));
        const kind = headingKind(c);
        setAttr(c, "data-xe", k); setAttr(c, "data-xk", kind);
        const f = texts[k];
        if (f) {
          if (f.html != null) c.children = [{ text: tk.from(f.html) }];
          addClass(c, classesFor(f, kind)); customColor(c, f);
        }
        continue;
      }
      walk(c);
    }
  }

  return { key, walk };
}

function each(n, f) { for (const c of n.children || []) if (c.tag) { f(c); each(c, f); } }
function dropHidden(n) { if (!n.children) return; n.children = n.children.filter((c) => !(c.tag && /(^|\s)xt-hid(\s|$)/.test(attr(c, "class") || ""))); n.children.forEach(dropHidden); }
function applyLook(el, bs, design) {
  const look = blockLook(bs || {}, design);
  addClass(el, look.cls);
  if (look.style) setAttr(el, "style", ((attr(el, "style") || "") + ";" + look.style).replace(/^;/, ""));
}

/** Lays the saved changes for one page over its built HTML. */
export function applyEdits(page, out, content, photos, tokens, design, publish = false) {
  const a = out.indexOf("<main"), b = out.lastIndexOf("</main>");
  if (a < 0 || b < 0) return out;
  const openEnd = out.indexOf(">", a) + 1;
  const tk = tokenizer(tokens);
  const edits = (content.pages && content.pages[page]) || {};
  const blocks = edits.blocks || {};
  const root = parse(out.slice(openEnd, b));
  const { key, walk } = walker(edits, tk, photos, design);

  // blocks: keys first (from the template's own text), then their contents
  for (const el of elKids(root)) {
    const first = textOf(el).replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").trim();
    const k = attr(el, "id") || key("b", first.slice(0, 120) || html(el).slice(0, 200));
    setAttr(el, "data-xb", k);
    applyLook(el, blocks[k], design);
    if (!skip(el) || has(el, "data-xedit")) walk(el);
    const bs = blocks[k];
    if (bs && bs.soon && !bs.hidden) { const t = soonTitle(el); el.children.unshift({ text: soonHtml(t.title, bs.soonText, tokens, t.level) }); }
  }
  // "on this page" links to a hidden block go away with it
  each(root, (n) => { const h = n.tag === "a" && attr(n, "href"); if (h && h[0] === "#" && blocks[h.slice(1)] && blocks[h.slice(1)].hidden) addClass(n, "xt-hid"); });
  // the published page leaves hidden things out altogether (the editor still has them)
  if (publish) dropHidden(root);
  // block order
  if (Array.isArray(edits.order) && edits.order.length) {
    const rank = new Map(edits.order.map((k, i) => [k, i]));
    const els = root.children.filter((n) => n.tag);
    const sorted = [...els].sort((x, y) => (rank.get(attr(x, "data-xb")) ?? 1e6 + els.indexOf(x)) - (rank.get(attr(y, "data-xb")) ?? 1e6 + els.indexOf(y)));
    let i = 0;
    root.children = root.children.map((n) => (n.tag ? sorted[i++] : n));
  }

  // header (top bar + menu) and footer: one set of changes for every page ("_shared")
  const shared = (content.pages && content.pages._shared) || {};
  const sw = walker(shared, tk, photos, design, { nav: true });
  const regions = [];
  const t0 = out.indexOf('<div class="topbar'), h1 = out.indexOf("</header>");
  if (t0 >= 0 && h1 > t0 && h1 < a) regions.push([t0, h1 + 9]);
  const f0 = out.indexOf("<footer", b), f1 = out.indexOf("</footer>", f0);
  if (f0 >= 0 && f1 > f0) regions.push([f0, f1 + 9]);
  const fresh = regions.map(([s, e]) => {
    const r = parse(out.slice(s, e));
    for (const el of elKids(r)) {
      const k = el.tag === "footer" || el.tag === "header" ? el.tag : (attr(el, "class") || "top").split(" ")[0];
      setAttr(el, "data-xb", k); setAttr(el, "data-xshared", "");
      applyLook(el, (shared.blocks || {})[k], design);
      sw.walk(el);
    }
    // mark the current page in the menus again (saved menus don't carry it)
    each(r, (n) => {
      if (n.tag !== "nav") return;
      each(n, (x) => {
        if (x.tag !== "a") return;
        x.attrs = x.attrs.filter((p) => p[0] !== "aria-current");
        const href = (attr(x, "href") || "").replace(/^\//, "");
        if ((page === "home" && /^(index\.html)?$/.test(href)) || href === page + ".html" || href === page) x.attrs.push(["aria-current", "page"]);
      });
    });
    if (publish) dropHidden(r);
    return html(r);
  });

  const tokenAttr = esc(JSON.stringify(tokens));
  const mainOpen = out.slice(a, openEnd - 1) + ` data-xpage="${page}" data-xtokens="${tokenAttr}">`;
  let res = out.slice(0, a) + mainOpen + html(root) + out.slice(b);
  // put the header/footer back, last one first so the positions still match
  const shift = res.length - out.length; // only the main part changed length, and it sits between the two
  regions.forEach(([s, e], i) => { regions[i] = s > a ? [s + shift, e + shift] : [s, e]; });
  for (let i = regions.length - 1; i >= 0; i--) res = res.slice(0, regions[i][0]) + fresh[i] + res.slice(regions[i][1]);
  return res;
}
