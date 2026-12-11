/* Xtreme Sign & Grafix — site editor (/admin/).
   Pages: the real page in a frame with tools on it. Every block (section) gets Content, Spacing, Hide and
   Move up/down; every text can be clicked and retyped, with size, colour and accent from design.json;
   buttons, photos, sliders and the service cards are edited in the block's Content window.
   Photos: one library of all photos with customer, kind of work and description, grouped in albums.
   A slider shows an album, so changing a photo or an album shows everywhere it is used.
   Changes are stored in src/_data/pageEdits.json (laid over the pages by lib/page-edits.js at build),
   photos.json and services.json. Saving: on localhost through decap-server (files on this computer);
   online through the DecapBridge login as one commit on GitHub, which the host then publishes. */
import { buttonHtml } from "./page-edits.js";

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
  return el;
};
const plain = (s) => String(s ?? "").replace(/[<>]/g, "").trim();
const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const toB64 = (str) => { const b = new TextEncoder().encode(str); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
const hint = (o) => (o && o.en) || "";
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

const PAGES = [
  ["home", "/", "Home"], ["vehicles", "vehicles", "Vehicle graphics"], ["company-decals", "company-decals", "Company decals"],
  ["paint-protection-film", "paint-protection-film", "Paint protection film"], ["tractor-trailer-stripes", "tractor-trailer-stripes", "Tractor trailer stripes"],
  ["exteriors", "exteriors", "Exteriors (signs)"], ["interiors", "interiors", "Interiors"], ["printing", "printing", "Printing"],
  ["lawn-signs", "lawn-signs", "Lawn signs"], ["goalie-mask-wraps", "goalie-mask-wraps", "Goalie masks"],
  ["flatbed-printing", "flatbed-printing", "Flatbed printing"], ["installation", "installation", "Installation"], ["about", "about", "About"],
];
const SETTINGS_LINKS = {
  site: ["Contact & business info", "/admin/settings/#/collections/settings/entries/site"],
  services: ["Home page service cards", "/admin/settings/#/collections/services/entries/services"],
  about: ["About page", "/admin/settings/#/collections/about/entries/about"],
  lawnSigns: ["Lawn sign prices", "/admin/settings/#/collections/prices/entries/lawnSigns"],
};
const LINKS = ["#contact", "#services", "index.html#contact", "vehicles.html", "company-decals.html", "paint-protection-film.html", "tractor-trailer-stripes.html", "exteriors.html", "interiors.html", "printing.html", "lawn-signs.html", "goalie-mask-wraps.html", "flatbed-printing.html", "installation.html", "about.html"];

// ---------- backend: local files (decap-server) or DecapBridge -> GitHub ----------
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const LOCAL_API = `${location.protocol}//${location.hostname}:8081/api/v1`;
const cfg = { identity: "", gateway: "", branch: "main" };
const USER_KEY = "gotrue.user"; // same place Site settings keeps its login, so one sign-in serves both

async function loadConfig() {
  const y = await (await fetch("/admin/settings/config.yml", { cache: "no-store" })).text();
  const m = (re) => (y.match(re) || [])[1] || "";
  cfg.identity = m(/^\s*identity_url:\s*(\S+)/m);
  cfg.gateway = m(/^\s*gateway_url:\s*(\S+)/m);
  cfg.branch = m(/^\s*branch:\s*(\S+)/m) || "main";
}
const storedUser = () => { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; } };
async function tokenRequest(params) {
  const r = await fetch(`${cfg.identity}/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) });
  if (!r.ok) throw new Error("login " + r.status);
  const tk = await r.json();
  tk.expires_at = Date.now() + (tk.expires_in || 3600) * 1000;
  return tk;
}
async function signIn(email, password) {
  const tk = await tokenRequest({ grant_type: "password", username: email, password });
  const u = await (await fetch(`${cfg.identity}/user`, { headers: { Authorization: `Bearer ${tk.access_token}` } })).json();
  localStorage.setItem(USER_KEY, JSON.stringify({ ...u, url: cfg.identity, token: tk }));
}
const needLogin = () => Object.assign(new Error("login"), { login: true });
async function accessToken() {
  const u = storedUser();
  if (!u || !u.token) throw needLogin();
  if (!u.token.expires_at || u.token.expires_at < Date.now() + 60000) {
    try { u.token = await tokenRequest({ grant_type: "refresh_token", refresh_token: u.token.refresh_token }); }
    catch { localStorage.removeItem(USER_KEY); throw needLogin(); }
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  }
  return u.token.access_token;
}
async function gh(path, opts = {}) {
  const r = await fetch(`${cfg.gateway}/github${path}`, { ...opts, headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", ...(opts.headers || {}) } });
  if (r.status === 401) { localStorage.removeItem(USER_KEY); throw needLogin(); }
  const body = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new Error((body && body.message) || `GitHub ${r.status}`);
  return body;
}
async function localApi(action, params) {
  const r = await fetch(LOCAL_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, params: { branch: cfg.branch, ...params } }) });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error((body && body.error) || `local ${r.status}`);
  return body;
}
async function readFile(path) {
  if (LOCAL) { const r = await localApi("getEntry", { path }); return { text: r.data, sha: null }; }
  const r = await gh(`/contents/${path}?ref=${encodeURIComponent(cfg.branch)}`);
  return { text: fromB64(r.content), sha: r.sha };
}
async function writeFiles(files, message) {
  if (LOCAL) {
    await localApi("persistEntry", {
      dataFiles: files.filter((f) => f.text != null).map((f) => ({ slug: f.path, path: f.path, raw: f.text })),
      assets: files.filter((f) => f.base64).map((f) => ({ path: f.path, content: f.base64, encoding: "base64" })),
      options: { commitMessage: message, useWorkflow: false, status: "draft" },
    });
    return;
  }
  const u = storedUser() || {};
  const ref = await gh(`/git/refs/heads/${cfg.branch}`);
  const head = ref.object.sha;
  const base = await gh(`/git/commits/${head}`);
  const tree = [];
  for (const f of files) {
    const blob = await gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: f.base64 || toB64(f.text), encoding: "base64" }) });
    tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
  }
  const nt = await gh("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: base.tree.sha, tree }) });
  const name = (u.user_metadata && u.user_metadata.full_name) || (u.email || "editor").split("@")[0];
  const commit = await gh("/git/commits", { method: "POST", body: JSON.stringify({ message, tree: nt.sha, parents: [head], author: { name, email: u.email || "info@xtremesign.ca", date: new Date().toISOString() } }) });
  await gh(`/git/refs/heads/${cfg.branch}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
}

// ---------- data ----------
const FILES = { edits: "src/_data/pageEdits.json", photos: "src/_data/photos.json", services: "src/_data/services.json", design: "src/_data/design.json" };
const SAVED = ["edits", "photos", "services"];
const data = {}, loaded = {}, sha = {};
const pendingImages = {}; // "images/uploads/x.jpg" -> data: URL, shown until published
const changedKeys = () => SAVED.filter((k) => JSON.stringify(data[k]) !== loaded[k]);
const changeCount = () => changedKeys().length + Object.keys(pendingImages).length;
async function loadData() {
  for (const [k, p] of Object.entries(FILES)) {
    const f = await readFile(p);
    data[k] = JSON.parse(f.text); loaded[k] = JSON.stringify(data[k]); sha[k] = f.sha;
  }
  data.edits.pages ||= {};
  loaded.edits = JSON.stringify(data.edits);
}
const imgSrc = (p) => pendingImages[p] || "/" + String(p).replace(/^\//, "");

function updateStatus(msg) {
  const st = $("#status"), n = data.edits ? changeCount() : 0;
  st.textContent = msg || (n ? `${n} file${n === 1 ? "" : "s"} with unpublished changes` : (data.edits ? "Everything published" : ""));
  st.classList.toggle("dirty", !!n && !msg);
  $("#publish").disabled = !n;
}
const changed = () => updateStatus();

async function publish() {
  $("#publish").disabled = true; updateStatus("Publishing…");
  try {
    const keys = changedKeys();
    if (!LOCAL) for (const k of keys) {
      const now = await gh(`/contents/${FILES[k]}?ref=${encodeURIComponent(cfg.branch)}`);
      if (sha[k] && now.sha !== sha[k] && !confirm(`Someone else changed ${FILES[k]} after you opened the editor. Publish anyway and overwrite their change?`)) { updateStatus(); return; }
    }
    const all = JSON.stringify(data);
    const files = keys.map((k) => ({ path: FILES[k], text: JSON.stringify(data[k], null, 2) + "\n" }));
    for (const [p, url] of Object.entries(pendingImages)) if (all.includes(p)) files.push({ path: "src/" + p, base64: url.split(",")[1] });
    if (!files.length) { updateStatus(); return; }
    await writeFiles(files, "Update the site (site editor)");
    for (const k of keys) loaded[k] = JSON.stringify(data[k]);
    if (!LOCAL) for (const k of keys) sha[k] = (await gh(`/contents/${FILES[k]}?ref=${encodeURIComponent(cfg.branch)}`)).sha;
    for (const p of Object.keys(pendingImages)) delete pendingImages[p];
    updateStatus();
    toast(LOCAL ? "Saved into the files on this computer. To put it online, run UPDATE PREVIEW ONLINE.cmd." : "Published. The site updates in about 2 minutes.");
  } catch (e) {
    if (e.login) return showLogin();
    updateStatus(); alert("Publishing failed: " + e.message);
  }
}

// ---------- tokens: values from Site settings kept as {phone} etc. in saved texts ----------
let tokens = {};
function tokenList() { return Object.entries(tokens).filter(([, v]) => v && String(v).length > 3).sort((a, b) => String(b[1]).length - String(a[1]).length); }
const tokenize = (s) => tokenList().reduce((acc, [k, v]) => acc.split(String(v)).join(`{${k}}`), String(s ?? ""));
const detokenize = (s) => tokenList().reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// ---------- the page in the frame ----------
const frame = $("#frame");
let doc, win, env, page, PE;
function pe() { return (data.edits.pages[page] ||= {}); }       // this page's saved changes (created on first change)
function part(name) { const p = pe(); return (p[name] ||= {}); }
function cleanup() { // drop empty entries so "no change" really means no change
  const p = data.edits.pages[page]; if (!p) return;
  for (const k of ["texts", "buttons", "images", "blocks", "sliders"]) if (p[k] && !Object.keys(p[k]).length) delete p[k];
  if (p.order && !p.order.length) delete p.order;
  if (!Object.keys(p).length) delete data.edits.pages[page];
}
const touch = () => { cleanup(); changed(); };

function pageUrl(key) { const p = PAGES.find((x) => x[0] === key); if (!p || p[1] === "/") return "/"; return "/" + p[1] + (LOCAL ? ".html" : ""); }
function setupFrame() {
  doc = frame.contentDocument; win = frame.contentWindow;
  const main = doc && doc.querySelector("main[data-xpage]");
  if (!main) { $("#loading").hidden = true; return; }
  page = main.dataset.xpage;
  try { tokens = JSON.parse(main.dataset.xtokens || "{}"); } catch { tokens = {}; }
  $("#page").value = page;
  $("#view-site").href = pageUrl(page);
  doc.head.append(h("link", { rel: "stylesheet", href: "/admin/edit/frame.css" }));
  doc.documentElement.classList.add("xt-editing");
  doc.addEventListener("click", onFrameClick, true);
  doc.addEventListener("submit", (e) => e.preventDefault(), true);
  doc.addEventListener("mousedown", (e) => { if (editing && !editing.el.contains(e.target) && !e.target.closest(".xt-textbar")) stopText(); });
  swapPending(doc);
  $$("[data-xb]", main).forEach((b) => { if (b.parentElement === main) decorate(b); });
  $$("[data-xe]", main).forEach((el) => el.classList.add("xt-editable"));
  $("#loading").hidden = true;
}
function swapPending(root) { for (const img of $$("img", root)) { const p = img.getAttribute("src"); if (pendingImages[p]) img.src = pendingImages[p]; } }

function onFrameClick(e) {
  const t = e.target;
  if (t.closest(".xt-ui")) return;
  if (t.closest(".sl-arrow, .sl-dots button, .cmp-tabs button, .cmp-line")) return;
  const a = t.closest("a, button[type=submit], summary");
  if (a && !t.closest("[data-xe]")) { e.preventDefault(); e.stopPropagation(); }
  if (t.closest("[data-xe]")) { const el = t.closest("[data-xe]"); if (!el.isContentEditable) { e.preventDefault(); e.stopPropagation(); startText(el); } return; }
  const blk = t.closest("[data-xb]"); if (!blk) return;
  if (t.closest("[data-xbtn]")) return openContent(blk, "buttons");
  if (t.closest("[data-slide]")) return openContent(blk, "sliders");
  if (t.closest("[data-card]")) return openContent(blk, "cards");
  if (t.closest("img[data-xi]")) return openContent(blk, "photos", t.closest("img[data-xi]").dataset.xi);
}

// ---------- block tool bar ----------
const ICON = {
  gear: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  space: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4M3 12h4M17 12h4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.9 17.9A10.8 10.8 0 0 1 12 19C5 19 1 12 1 12a19.8 19.8 0 0 1 5.1-5.9M9.9 4.2A9.6 9.6 0 0 1 12 4c7 0 11 7 11 7a19.6 19.6 0 0 1-2.2 3.2M1 1l22 22"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
};
function blockLabel(b) {
  const head = b.querySelector("h1 .h1-main, h1, h2, h3, .eyebrow, p");
  return head ? norm(head.textContent).slice(0, 48) : b.dataset.xb;
}
function decorate(b) {
  b.querySelector(":scope > .xt-blockbar")?.remove();
  b.querySelector(":scope > .xt-hiddenbanner")?.remove();
  const k = b.dataset.xb, bs = (pe().blocks || {})[k] || {};
  const btn = (icon, label, on) => h("button", { type: "button", "aria-label": label, html: icon + `<span>${label}</span>`, onclick: on });
  b.prepend(h("div", { class: "xt-ui xt-blockbar" },
    btn(ICON.gear, "Content", () => openContent(b)),
    btn(ICON.space, "Spacing", (e) => openSpacing(b, e.currentTarget)),
    btn(bs.hidden ? ICON.eye : ICON.eyeOff, bs.hidden ? "Show block" : "Hide block", () => setBlock(b, { hidden: !bs.hidden })),
    btn(ICON.up, "Move block up", () => moveBlock(b, -1)),
    btn(ICON.down, "Move block down", () => moveBlock(b, 1))));
  if (bs.hidden) b.prepend(h("div", { class: "xt-ui xt-hiddenbanner" }, "Hidden block: visitors don't see it"));
}
function setBlock(b, change) {
  const blocks = part("blocks"), k = b.dataset.xb;
  const bs = { ...(blocks[k] || {}), ...change };
  for (const p of Object.keys(bs)) if (!bs[p]) delete bs[p];
  if (Object.keys(bs).length) blocks[k] = bs; else delete blocks[k];
  [...b.classList].forEach((c) => { if (/^(pt|pb)-/.test(c)) b.classList.remove(c); });
  if (bs.spaceTop) b.classList.add("pt-" + bs.spaceTop.toLowerCase());
  if (bs.spaceBottom) b.classList.add("pb-" + bs.spaceBottom.toLowerCase());
  b.classList.toggle("xt-hid", !!bs.hidden);
  decorate(b); touch();
}
function moveBlock(b, dir) {
  const main = b.parentElement;
  const sib = dir < 0 ? b.previousElementSibling : b.nextElementSibling;
  if (!sib || !sib.dataset.xb) return;
  if (dir < 0) main.insertBefore(b, sib); else main.insertBefore(sib, b);
  pe().order = $$(":scope > [data-xb]", main).map((x) => x.dataset.xb);
  touch(); b.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ---------- editing a text on the page ----------
const KEEP = { A: ["href", "class", "target", "rel"], B: [], STRONG: [], I: [], EM: [], BR: [], SPAN: ["class"], SMALL: ["class"], SUP: [], SUB: [], CITE: [], MARK: [], Q: [], S: [], U: [], ABBR: ["title"], TIME: ["datetime"] };
function sanitize(html) {
  const box = document.createElement("div"); box.innerHTML = html;
  const walk = (node) => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType === 3) continue;
      if (c.nodeType !== 1) { c.remove(); continue; }
      walk(c);
      if (!(c.tagName in KEEP)) { c.replaceWith(...c.childNodes); continue; }
      for (const a of [...c.attributes]) if (!KEEP[c.tagName].includes(a.name)) c.removeAttribute(a.name);
      if (c.tagName === "A" && /^\s*javascript:/i.test(c.getAttribute("href") || "")) c.removeAttribute("href");
      if (c.tagName === "SPAN" && !c.attributes.length) { c.replaceWith(...c.childNodes); continue; }
      if (c.tagName !== "BR" && !c.textContent) c.remove();
    }
  };
  walk(box);
  return box.innerHTML.replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
let editing = null, tbar = null;
function textField(key, create) {
  const texts = create ? part("texts") : (pe().texts || {});
  if (create && !texts[key]) texts[key] = {};
  return texts[key];
}
function saveText(el) {
  const key = el.dataset.xe, f = textField(key, true);
  if (f.orig == null) f.orig = tokenize(el.dataset.xorig ?? el.innerHTML);
  f.html = tokenize(sanitize(el.innerHTML));
  if (f.html === f.orig) delete f.html;
  tidyText(key); touch();
}
function tidyText(key) {
  const t = pe().texts; if (!t || !t[key]) return;
  const f = t[key]; for (const p of ["size", "color", "custom", "hidden"]) if (!f[p]) delete f[p];
  if (Object.keys(f).every((p) => p === "orig")) delete t[key];
}
function startText(el) {
  stopText();
  if (el.dataset.xorig == null) el.dataset.xorig = el.innerHTML;
  editing = { el, key: el.dataset.xe, kind: el.dataset.xk || "t" };
  el.contentEditable = "true"; el.spellcheck = true; el.classList.add("xt-active"); el.focus();
  el.addEventListener("input", onInput); el.addEventListener("keydown", onKey); el.addEventListener("paste", onPaste);
  showTextBar();
}
function onInput() { if (editing) saveText(editing.el); }
function onKey(e) { if ((e.key === "Enter" && !e.shiftKey) || e.key === "Escape") { e.preventDefault(); stopText(); } }
function onPaste(e) { e.preventDefault(); doc.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); }
function stopText() {
  if (!editing) return;
  const { el } = editing;
  el.contentEditable = "false"; el.classList.remove("xt-active");
  el.removeEventListener("input", onInput); el.removeEventListener("keydown", onKey); el.removeEventListener("paste", onPaste);
  const f = textField(editing.key); if (f && f.html != null) el.innerHTML = detokenize(f.html);
  editing = null; tbar?.remove(); tbar = null; tip.hide();
}
document.addEventListener("mousedown", (e) => { if (!e.target.closest("dialog")) stopText(); });

function applyStyle(el, f, kind) {
  [...el.classList].forEach((c) => { if (/^(fs-|c-)/.test(c)) el.classList.remove(c); });
  if (f.size) el.classList.add(`fs-${kind}-${f.size.toLowerCase()}`);
  if (f.color && f.color !== "custom") el.classList.add(`c-${f.color}`);
  el.style.color = f.color === "custom" && f.custom ? f.custom : "";
  el.classList.toggle("xt-hid", !!f.hidden);
}
function setTextStyle(el, change) {
  const key = el.dataset.xe, f = textField(key, true);
  if (f.orig == null) f.orig = tokenize(el.dataset.xorig ?? el.innerHTML);
  Object.assign(f, change);
  applyStyle(el, f, el.dataset.xk || "t");
  tidyText(key); touch();
}
function resetText(el) {
  const t = pe().texts || {}, f = t[el.dataset.xe];
  if (f && f.orig != null) el.innerHTML = detokenize(f.orig);
  delete t[el.dataset.xe];
  applyStyle(el, {}, el.dataset.xk || "t"); touch();
}
function inEditing(r) { return editing && editing.el.contains(r.commonAncestorContainer); }
function wrapSelection(cls) {
  const sel = win.getSelection(); if (!sel.rangeCount || sel.isCollapsed) return toast("Select some words first.");
  const r = sel.getRangeAt(0); if (!inEditing(r)) return;
  const span = doc.createElement("span"); span.className = cls;
  span.append(r.extractContents()); r.insertNode(span);
  $$("span.hl, span.outline", span).forEach((s) => s.replaceWith(...s.childNodes));
  onInput();
}
function clearSelection() {
  const sel = win.getSelection(); if (!sel.rangeCount || sel.isCollapsed) return toast("Select the words to clear first.");
  const r = sel.getRangeAt(0); if (!inEditing(r)) return;
  const anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
  const span = anc.closest("span.hl, span.outline, b, strong, a");
  if (span && editing.el.contains(span) && span !== editing.el) span.replaceWith(...span.childNodes);
  else { const text = r.toString(); r.deleteContents(); r.insertNode(doc.createTextNode(text)); }
  onInput();
}
function linkSelection() {
  const sel = win.getSelection(); if (!sel.rangeCount || sel.isCollapsed) return toast("Select the words to turn into a link first.");
  const r = sel.getRangeAt(0); if (!inEditing(r)) return;
  const url = prompt("Link to: a page (vehicles.html), a section (#contact), a phone (tel:2046545084) or a web address (https://…)", "#contact");
  if (!url) return;
  const a = doc.createElement("a"); a.href = url.trim(); if (/^https?:/i.test(url)) { a.target = "_blank"; a.rel = "noopener"; }
  a.append(r.extractContents()); r.insertNode(a); onInput();
}
function showTextBar() {
  tbar?.remove();
  const { el, kind, key } = editing, f = textField(key) || {};
  const sizes = data.design.sizes[kind === "h" ? "heading" : "text"];
  const mk = (label, title, on, active, cls = "") => {
    const b = h("button", { type: "button", class: `xt-tb${active ? " on" : ""} ${cls}`, "aria-label": title, onmousedown: (e) => e.preventDefault(), onclick: on }, label);
    tip.attach(b, title); return b;
  };
  const set = (change) => { setTextStyle(el, change); if (editing) showTextBar(); };
  const sizeBtns = [mk("Auto", "The block's normal size", () => set({ size: "" }), !f.size)]
    .concat(sizes.map((s) => mk(s.key, `${s.key} · ${s.px} px — ${hint(s)}`, () => set({ size: s.key }), f.size === s.key)));
  const sw = (c) => { const b = mk("", hint(c), () => set({ color: c.key, custom: "" }), f.color === c.key, "xt-sw"); b.style.background = c.hex; return b; };
  const other = mk(f.color === "custom" ? "●" : "Other…", "A colour that is not in the palette", () => customColor((hex) => set({ color: "custom", custom: hex })), f.color === "custom", "xt-other");
  if (f.color === "custom") other.style.color = f.custom;
  const fmt = [
    mk(h("b", {}, "B"), "Bold (selected words)", () => { doc.execCommand("bold"); onInput(); }),
    mk(h("span", { class: "xt-hl" }, "A"), "Accent colour (selected words)", () => wrapSelection("hl")),
    mk(h("span", { class: "xt-ol" }, "A"), "Outline letters (selected words)", () => wrapSelection("outline")),
    mk("🔗", "Make the selected words a link", linkSelection),
    mk("⌫", "Remove styling or the link from the selected words", clearSelection),
    mk(f.hidden ? "Show" : "Hide", f.hidden ? "Show this text again" : "Hide this text from visitors", () => { set({ hidden: !f.hidden }); }),
    mk("↺", "Undo all changes to this text (back to the original)", () => { const e2 = el; stopText(); resetText(e2); }),
  ];
  tbar = h("div", { class: "xt-ui xt-textbar" },
    h("div", { class: "xt-grp" }, h("small", {}, "Size"), ...sizeBtns),
    h("div", { class: "xt-grp" }, h("small", {}, "Colour"), mk("Auto", "The block's normal colour", () => set({ color: "", custom: "" }), !f.color), ...data.design.colors.map(sw), other),
    h("div", { class: "xt-grp" }, ...fmt));
  doc.body.append(tbar);
  const r = el.getBoundingClientRect();
  const top = r.top + win.scrollY - tbar.offsetHeight - 10;
  tbar.style.top = (top < win.scrollY + 4 ? r.bottom + win.scrollY + 10 : top) + "px";
  tbar.style.left = Math.max(8, Math.min(r.left + win.scrollX, doc.documentElement.clientWidth - tbar.offsetWidth - 8)) + "px";
}

// hint bubble for sizes, colours and spacings
const tip = {
  el: null,
  attach(btn, text) { btn.addEventListener("mouseenter", () => tip.show(btn, text)); btn.addEventListener("mouseleave", () => tip.hide()); },
  show(btn, text) {
    tip.hide(); const d = btn.ownerDocument, w = d.defaultView;
    tip.el = h("div", { class: "xt-ui xt-tip" }, text); d.body.append(tip.el);
    const r = btn.getBoundingClientRect();
    tip.el.style.top = r.bottom + w.scrollY + 8 + "px";
    tip.el.style.left = Math.max(8, Math.min(r.left + w.scrollX - 10, d.documentElement.clientWidth - tip.el.offsetWidth - 8)) + "px";
  },
  hide() { tip.el?.remove(); tip.el = null; },
};
function customColor(done) {
  const dlg = $("#dlg2"); dlg.innerHTML = "";
  const pick = h("input", { type: "color", value: "#ffffff", class: "xt-colorpick" });
  dlg.append(h("div", { class: "dlg-box dlg-small" },
    h("h2", {}, "Use a colour outside the palette?"),
    h("p", {}, hint(data.design.customColorWarning)),
    h("div", { class: "pal" }, data.design.colors.map((c) => h("span", { class: "pal-sw", style: `background:${c.hex}`, title: hint(c) }))),
    h("div", { class: "dlg-actions" },
      h("button", { type: "button", class: "tb-btn tb-primary", onclick: () => dlg.close() }, "Pick a ready colour"),
      h("label", { class: "tb-btn" }, "Choose anyway", pick))));
  pick.addEventListener("change", () => { if (/^#[0-9a-f]{6}$/i.test(pick.value)) done(pick.value); dlg.close(); });
  dlg.showModal();
}

// ---------- spacing ----------
function openSpacing(b, anchor) {
  stopText();
  const old = doc.querySelector(".xt-spacepop"); if (old) { old.remove(); return; }
  const bs = (pe().blocks || {})[b.dataset.xb] || {};
  const row = (label, prop) => h("div", { class: "xt-grp" }, h("small", {}, label),
    [{ key: "", text: "The block's normal spacing" }].concat(data.design.spacing.map((s) => ({ key: s.key, text: hint(s) }))).map((s) => {
      const btn = h("button", { type: "button", class: `xt-tb${(bs[prop] || "") === s.key ? " on" : ""}`, onclick: () => { setBlock(b, { [prop]: s.key }); pop.remove(); tip.hide(); openSpacing(b, b.querySelector(".xt-blockbar button:nth-child(2)")); } }, s.key || "Auto");
      tip.attach(btn, s.text); return btn;
    }));
  const pop = h("div", { class: "xt-ui xt-spacepop" }, row("Space above", "spaceTop"), row("Space below", "spaceBottom"));
  doc.body.append(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.top = r.top + win.scrollY + "px"; pop.style.left = r.right + win.scrollX + 10 + "px";
  setTimeout(() => doc.addEventListener("mousedown", function off(e) { if (!pop.contains(e.target)) { pop.remove(); tip.hide(); doc.removeEventListener("mousedown", off); } }), 0);
}

// ---------- Content window: everything inside one block ----------
const FIELD_NAMES = (el) => {
  const c = el.className || "", t = el.tagName;
  if (/eyebrow/.test(c)) return "Small label";
  if (/h1-main/.test(c) || t === "H1") return "Main title";
  if (/^H[2-3]$/.test(t)) return "Heading";
  if (/^H[4-6]$/.test(t) || t === "B" || t === "STRONG") return "Short title";
  if (/lede/.test(c)) return "Intro text";
  if (t === "LI") return "List item";
  if (t === "FIGCAPTION" || t === "SMALL" || t === "CITE") return "Caption";
  if (t === "SUMMARY") return "Question";
  if (t === "BLOCKQUOTE") return "Quote";
  return "Text";
};
const STYLES = [["hi", "Main button (cyan)"], ["ghost", "Outline button"], ["", "Plain (the block's own look)"]];
function readButtons(row) {
  return $$("a", row).map((a) => ({ text: norm(a.textContent), link: tokenize(a.getAttribute("href") || ""), style: (a.className.match(/btn-(hi|ghost)/) || [])[1] || "", arrow: !!a.querySelector("svg"), hidden: a.classList.contains("xt-hid") }))
    .map((b) => ({ ...b, text: tokenize(b.text) }));
}
function drawButtons(row, list) { row.innerHTML = list.map((b, i) => buttonHtml({ ...b, text: detokenize(b.text), link: detokenize(b.link) }, i)).join(""); }

function section(title, ...kids) { return h("section", { class: "dlg-sec" }, h("h3", {}, title), ...kids); }
function openContent(b, focus, focusKey) {
  stopText();
  const dlg = $("#dlg"); dlg.innerHTML = "";
  const box = h("div", { class: "dlg-box" });
  let redraw = false;
  box.append(h("div", { class: "dlg-head" }, h("h2", {}, blockLabel(b)), h("button", { type: "button", class: "tb-btn tb-primary", onclick: () => dlg.close() }, "Done")));

  // texts
  const units = $$("[data-xe]", b);
  if (units.length) {
    const sec = section("Texts", h("p", { class: "dlg-hint" }, "Type here or click the text on the page. Size, colour, accent words and links: click the text on the page."));
    for (const el of units) {
      if (el.dataset.xorig == null) el.dataset.xorig = el.innerHTML;
      const ed = h("div", { class: "dlg-rich", contenteditable: "true", html: el.innerHTML });
      ed.addEventListener("input", () => { el.innerHTML = sanitize(ed.innerHTML); saveText(el); });
      ed.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); });
      ed.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
      const hidden = el.classList.contains("xt-hid");
      sec.append(h("div", { class: "dlg-field" }, h("label", {}, FIELD_NAMES(el)), ed,
        h("label", { class: "dlg-check" }, h("input", { type: "checkbox", checked: hidden, onchange: (e) => setTextStyle(el, { hidden: e.target.checked }) }), "Hide")));
    }
    box.append(sec);
  }

  // buttons
  for (const row of $$("[data-xg]", b)) {
    const key = row.dataset.xg;
    const list = (pe().buttons || {})[key] ? structuredClone(pe().buttons[key]) : readButtons(row);
    const save = () => { part("buttons")[key] = structuredClone(list); drawButtons(row, list); touch(); };
    const rows = h("div", { class: "dlg-rows" });
    const draw = () => {
      rows.innerHTML = "";
      list.forEach((btn, i) => {
        const sel = h("select", { onchange: (e) => { btn.style = e.target.value; save(); } }, STYLES.map(([v, l]) => h("option", { value: v }, l))); sel.value = btn.style || "";
        rows.append(h("div", { class: `dlg-row${btn.hidden ? " is-hidden" : ""}` },
          h("label", {}, h("small", {}, "Button text"), h("input", { value: detokenize(btn.text), oninput: (e) => { btn.text = tokenize(plain(e.target.value)); save(); } })),
          h("label", {}, h("small", {}, "Opens"), h("input", { value: detokenize(btn.link), list: "xt-links", title: "A page (vehicles.html), a section (#contact), a phone (tel:2046545084) or a web address (https://…)", oninput: (e) => { btn.link = tokenize(e.target.value.trim()); save(); } })),
          h("label", {}, h("small", {}, "Look"), sel),
          rowTools(list, i, () => { save(); draw(); }, btn)));
      });
    };
    draw();
    box.append(section("Buttons", rows,
      h("div", { class: "dlg-actions" },
        h("button", { type: "button", class: "tb-btn", onclick: () => { list.push({ text: "Get a free quote", link: "index.html#contact", style: list.length ? "ghost" : "hi", arrow: false }); save(); draw(); } }, "+ Add button"),
        (pe().buttons || {})[key] ? h("button", { type: "button", class: "tb-btn", onclick: () => { delete part("buttons")[key]; touch(); toast("The original buttons come back after you publish."); dlg.close(); } }, "↺ Original buttons") : null),
      linkList()));
  }

  // single photos
  const imgs = $$("img[data-xi]", b);
  if (imgs.length) {
    const rows = h("div", { class: "dlg-grid" });
    for (const img of imgs) {
      const k = img.dataset.xi;
      const cell = h("div", { class: `dlg-pic${k === focusKey ? " flash" : ""}` },
        h("img", { src: img.getAttribute("src"), alt: "" }),
        h("small", {}, img.alt || "(no description)"),
        h("div", { class: "dlg-actions" },
          h("button", { type: "button", class: "tb-btn small", onclick: () => pickPhotos({ single: true }, ([id]) => { setImage(img, k, id); openContent(b, "photos", k); }) }, "Choose from library"),
          (pe().images || {})[k] ? h("button", { type: "button", class: "tb-btn small", onclick: () => { delete part("images")[k]; touch(); toast("The original photo comes back after you publish."); openContent(b, "photos", k); } }, "↺ Original") : null));
      rows.append(cell);
    }
    box.append(section("Photos", h("p", { class: "dlg-hint" }, "Swap a photo for one from the photo library. Its description comes along with it."), rows));
  }

  // sliders (albums)
  for (const sl of $$(".slider[data-album]", b)) box.append(sliderSection(sl, b));

  // service cards
  if (b.querySelector('.svc-grid[data-src="services"]')) box.append(cardsSection(b));

  // areas filled from Site settings
  const srcs = [...new Set($$("[data-src]", b).map((x) => x.dataset.src))].filter((s) => s !== "services" && SETTINGS_LINKS[s]);
  if (srcs.length) box.append(section("From Site settings", h("p", { class: "dlg-hint" }, "Some parts of this block come from Site settings, so they stay the same on every page that shows them."),
    h("div", { class: "dlg-actions" }, srcs.map((s) => h("a", { class: "tb-btn", href: SETTINGS_LINKS[s][1] }, "Edit " + SETTINGS_LINKS[s][0] + " →")))));

  if (box.children.length === 1) box.append(h("p", { class: "dlg-hint", style: "padding:18px 0" }, "Nothing to change in this block apart from spacing, hiding and its place on the page."));
  dlg.append(box);
  dlg.showModal();
  if (focus) setTimeout(() => {
    const target = box.querySelector(".flash") || [...box.querySelectorAll(".dlg-sec h3")].find((x) => x.textContent.toLowerCase().startsWith({ buttons: "buttons", sliders: "photo slider", cards: "service cards", photos: "photos" }[focus] || focus));
    target?.scrollIntoView({ block: "start" });
  }, 30);
}
function linkList() { return h("datalist", { id: "xt-links" }, LINKS.map((v) => h("option", { value: v }))); }
function rowTools(list, i, after, item) {
  return h("div", { class: "row-tools" },
    h("button", { type: "button", title: "Move up", disabled: i === 0, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; after(); } }, "↑"),
    h("button", { type: "button", title: "Move down", disabled: i === list.length - 1, onclick: () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; after(); } }, "↓"),
    h("button", { type: "button", title: item.hidden ? "Show" : "Hide", class: item.hidden ? "on" : "", onclick: () => { item.hidden = !item.hidden; if (!item.hidden) delete item.hidden; after(); } }, item.hidden ? "hidden" : "👁"),
    h("button", { type: "button", title: "Delete", class: "danger", onclick: () => { if (confirm("Delete this?")) { list.splice(i, 1); after(); } } }, "✕"));
}
function setImage(img, key, id) {
  const p = data.photos.items[id]; if (!p) return;
  part("images")[key] = { photo: id }; touch();
  img.src = imgSrc(p.image); img.alt = p.alt || "";
}

// slider = one album from the photo library
function sliderSection(sl, b) {
  const slot = sl.dataset.album;
  const shows = () => ((pe().sliders || {})[slot]) || slot;
  const sec = section("Photo slider");
  const draw = () => {
    sec.querySelector(".alb-body")?.remove();
    const name = shows(), alb = data.photos.albums[name] || { ids: [] };
    const pick = h("select", { onchange: (e) => { const v = e.target.value; if (v === slot) delete part("sliders")[slot]; else part("sliders")[slot] = v; touch(); renderSlider(sl); draw(); } },
      Object.entries(data.photos.albums).map(([k, a]) => h("option", { value: k }, a.label || k)));
    pick.value = name;
    const rows = h("div", { class: "dlg-rows" });
    alb.ids.forEach((id, i) => {
      const p = data.photos.items[id]; if (!p) return;
      const hidden = (alb.hidden || []).includes(id);
      rows.append(h("div", { class: `dlg-row dlg-photo${hidden ? " is-hidden" : ""}`, draggable: "true", "data-i": i },
        h("img", { src: imgSrc(p.image), alt: "" }),
        photoFields(p, () => renderSlider(sl)),
        h("div", { class: "row-tools" },
          h("button", { type: "button", title: "Move up", disabled: i === 0, onclick: () => { [alb.ids[i - 1], alb.ids[i]] = [alb.ids[i], alb.ids[i - 1]]; done(); } }, "↑"),
          h("button", { type: "button", title: "Move down", disabled: i === alb.ids.length - 1, onclick: () => { [alb.ids[i + 1], alb.ids[i]] = [alb.ids[i], alb.ids[i + 1]]; done(); } }, "↓"),
          h("button", { type: "button", title: hidden ? "Show in this slider" : "Hide in this slider", class: hidden ? "on" : "", onclick: () => { alb.hidden = hidden ? (alb.hidden || []).filter((x) => x !== id) : [...(alb.hidden || []), id]; if (!alb.hidden.length) delete alb.hidden; done(); } }, hidden ? "hidden" : "👁"),
          h("button", { type: "button", title: "Take out of this album (the photo stays in the library)", class: "danger", onclick: () => { alb.ids.splice(i, 1); done(); } }, "✕"))));
    });
    const done = () => { touch(); renderSlider(sl); draw(); };
    dragSort(rows, alb.ids, done);
    sec.append(h("div", { class: "alb-body" },
      h("div", { class: "dlg-field" }, h("label", {}, "Shows album"), pick, h("span")),
      h("p", { class: "dlg-hint" }, "Albums are shared: changing this album, or a photo's text, changes it everywhere it is used. Photos and albums are also in the Photos tab."),
      rows,
      h("div", { class: "dlg-actions" },
        h("button", { type: "button", class: "tb-btn", onclick: () => pickPhotos({ exclude: alb.ids }, (ids) => { alb.ids.push(...ids); done(); }) }, "+ Add photos from the library"),
        h("button", { type: "button", class: "tb-btn", onclick: () => uploadPhotos((ids) => { alb.ids.push(...ids); done(); }) }, "+ Upload new photos"))));
  };
  draw();
  return sec;
}
function photoFields(p, after) {
  const upd = (prop) => (e) => { p[prop] = plain(e.target.value); touch(); after && after(); };
  return h("div", { class: "ph-fields" },
    h("label", {}, h("small", {}, "Customer / project"), h("input", { value: p.title || "", oninput: upd("title") })),
    h("label", {}, h("small", {}, "What we did"), h("input", { value: p.kind || "", oninput: upd("kind") })),
    h("label", { class: "wide" }, h("small", {}, "Description (for Google and blind visitors)"), h("input", { value: p.alt || "", placeholder: "One plain sentence, e.g. White Ford Transit van with a full King's Services wrap", oninput: upd("alt") })));
}
function renderSlider(sl) {
  const extra = [...sl.classList].filter((c) => c !== "slider" && !/^xt-/.test(c)).join(" ");
  const html = env.render("slider.njk", { album: sl.dataset.album, label: sl.getAttribute("aria-label"), extraClass: extra, photos: data.photos, pageEdits: data.edits, page: { fileSlug: page === "home" ? "" : page }, editing: true });
  const tmp = doc.createElement("div"); tmp.innerHTML = html.trim();
  const el = tmp.firstElementChild; sl.replaceWith(el); swapPending(el);
  if (win.xtInit) win.xtInit(el.parentElement);
  return el;
}

// service cards on the home page (src/_data/services.json)
function cardsSection(b) {
  const list = data.services.items;
  const grid = () => b.querySelector('.svc-grid[data-src="services"]');
  const redraw = () => { const html = env.render("svc-cards.njk", { services: data.services, editing: true }); const tmp = doc.createElement("div"); tmp.innerHTML = html.trim(); const el = tmp.firstElementChild; grid().replaceWith(el); swapPending(el); touch(); };
  const sec = section("Service cards");
  const rows = h("div", { class: "dlg-rows" });
  const intro = h("input", { value: data.services.intro || "", oninput: (e) => { data.services.intro = plain(e.target.value); const p = b.querySelector('p[data-src="services"]'); if (p) p.textContent = data.services.intro; touch(); } });
  const draw = () => {
    rows.innerHTML = "";
    list.forEach((s, i) => {
      const upd = (prop) => (e) => { s[prop] = prop === "link" ? e.target.value.trim() : plain(e.target.value); redraw(); };
      rows.append(h("div", { class: `dlg-row dlg-photo${s.hidden ? " is-hidden" : ""}`, draggable: "true", "data-i": i },
        h("div", { class: "ph" }, h("img", { src: imgSrc(s.image), alt: "" }), h("button", { type: "button", class: "tb-btn small", onclick: () => pickPhotos({ single: true }, ([id]) => { const p = data.photos.items[id]; s.image = p.image; s.alt = p.alt || s.alt; redraw(); draw(); }) }, "Change photo")),
        h("div", { class: "ph-fields" },
          h("label", {}, h("small", {}, "Title"), h("input", { value: s.title, oninput: upd("title") })),
          h("label", {}, h("small", {}, "Opens"), h("input", { value: s.link, list: "xt-links", oninput: upd("link") })),
          h("label", { class: "wide" }, h("small", {}, "One short line"), h("input", { value: s.text, oninput: upd("text") })),
          h("label", { class: "wide" }, h("small", {}, "Photo description"), h("input", { value: s.alt || "", oninput: upd("alt") }))),
        rowTools(list, i, () => { redraw(); draw(); }, s)));
    });
    dragSort(rows, list, () => { redraw(); draw(); });
  };
  draw();
  sec.append(h("div", { class: "dlg-field" }, h("label", {}, "Line under the heading"), intro, h("span")), rows,
    h("div", { class: "dlg-actions" }, h("button", { type: "button", class: "tb-btn", onclick: () => pickPhotos({ single: true }, ([id]) => { const p = data.photos.items[id]; list.push({ title: p.title || "New service", text: "One short line about it.", link: "#contact", image: p.image, alt: p.alt || "" }); redraw(); draw(); rows.lastElementChild?.scrollIntoView({ block: "nearest" }); }) }, "+ Add a card")),
    h("p", { class: "dlg-hint" }, "4 cards per row on a computer, so multiples of 4 look tidiest."), linkList());
  return sec;
}
function dragSort(container, list, after) {
  let from = null;
  $$("[draggable]", container).forEach((row) => {
    row.addEventListener("dragstart", (e) => { from = +row.dataset.i; row.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
    row.addEventListener("dragend", () => row.classList.remove("dragging"));
    row.addEventListener("dragover", (e) => { e.preventDefault(); row.classList.add("over"); });
    row.addEventListener("dragleave", () => row.classList.remove("over"));
    row.addEventListener("drop", (e) => { e.preventDefault(); const to = +row.dataset.i; if (from == null || from === to) return; const [m] = list.splice(from, 1); list.splice(to, 0, m); from = null; after(); });
  });
}

// ---------- photo library ----------
const FILTERS = [["", "All photos"], ["#none", "Not in any album"], ["#nodesc", "Missing a description"]];
function matches(id, p, q, filter) {
  if (filter === "#none" && Object.values(data.photos.albums).some((a) => a.ids.includes(id))) return false;
  if (filter === "#nodesc" && p.alt) return false;
  if (filter && !filter.startsWith("#") && !data.photos.albums[filter].ids.includes(id)) return false;
  if (q && !`${p.title} ${p.kind} ${p.alt} ${p.image}`.toLowerCase().includes(q)) return false;
  return true;
}
function filterBar(state, redraw) {
  const q = h("input", { type: "search", placeholder: "Search: customer, vehicle, kind of work…", value: state.q, oninput: (e) => { state.q = e.target.value.toLowerCase().trim(); redraw(); } });
  const f = h("select", { onchange: (e) => { state.filter = e.target.value; redraw(); } },
    FILTERS.map(([v, l]) => h("option", { value: v }, l)),
    h("optgroup", { label: "Albums" }, Object.entries(data.photos.albums).map(([k, a]) => h("option", { value: k }, a.label || k))));
  f.value = state.filter;
  return [q, f];
}
// Photos tab
const libState = { q: "", filter: "", shown: 60 };
function drawLibrary() {
  const v = $("#v-photos"); v.innerHTML = "";
  const ids = Object.keys(data.photos.items).filter((id) => matches(id, data.photos.items[id], libState.q, libState.filter));
  const grid = h("div", { class: "lib-grid" });
  const redraw = () => drawLibrary();
  for (const id of ids.slice(0, libState.shown)) {
    const p = data.photos.items[id];
    grid.append(h("div", { class: "lib-card" },
      h("a", { href: imgSrc(p.image), target: "_blank", rel: "noopener", class: "lib-img" }, h("img", { src: imgSrc(p.image), alt: "", loading: "lazy" })),
      photoFields(p),
      h("div", { class: "chips" }, h("small", {}, "Albums:"), Object.entries(data.photos.albums).map(([k, a]) => {
        const on = a.ids.includes(id);
        return h("button", { type: "button", class: `chip${on ? " on" : ""}`, title: on ? "In this album: click to take it out" : "Click to add to this album", onclick: (e) => { if (on) a.ids.splice(a.ids.indexOf(id), 1); else a.ids.push(id); touch(); e.currentTarget.classList.toggle("on"); drawLibrarySoon(); } }, a.label || k);
      }))));
  }
  const albums = h("div", { class: "lib-albums" }, h("b", {}, "Albums"), " ",
    Object.entries(data.photos.albums).map(([k, a]) => h("span", { class: "alb" }, h("input", { value: a.label || k, title: "Album name (you can rename it)", oninput: (e) => { a.label = plain(e.target.value) || k; touch(); } }), h("small", {}, ` ${a.ids.length}`))),
    h("button", { type: "button", class: "tb-btn small", onclick: () => { const name = prompt("Name of the new album (e.g. Ford trucks)"); if (!name) return; let k = slug(name) || "album"; while (data.photos.albums[k]) k += "-2"; data.photos.albums[k] = { label: plain(name), ids: [] }; touch(); drawLibrary(); } }, "+ New album"));
  v.append(h("div", { class: "lib-top" },
    h("div", { class: "lib-head" }, h("h1", {}, "Photo library"), h("span", { class: "dlg-hint" }, `${ids.length} of ${Object.keys(data.photos.items).length} photos`),
      ...filterBar(libState, () => { libState.shown = 60; redraw(); }),
      h("button", { type: "button", class: "tb-btn tb-primary", onclick: () => uploadPhotos(() => { libState.filter = ""; libState.q = ""; drawLibrary(); }) }, "+ Upload photos")),
    h("p", { class: "dlg-hint" }, "Each photo's customer, kind of work and description show wherever the photo is used. Albums feed the photo sliders on the pages."),
    albums), grid);
  if (ids.length > libState.shown) v.append(h("button", { type: "button", class: "tb-btn lib-more", onclick: () => { libState.shown += 60; drawLibrary(); } }, `Show more (${ids.length - libState.shown} left)`));
}
let soon; function drawLibrarySoon() { clearTimeout(soon); soon = setTimeout(() => { const y = $("#v-photos").scrollTop; drawLibrary(); $("#v-photos").scrollTop = y; }, 400); }

// choose photos from the library (single or several)
function pickPhotos(opts, done) {
  const dlg = $("#dlg2"); const st = { q: "", filter: "", shown: 80 }; const chosen = [];
  const exclude = new Set(opts.exclude || []);
  const grid = h("div", { class: "pick-grid" });
  const ok = h("button", { type: "button", class: "tb-btn tb-primary", disabled: true, onclick: () => { dlg.close(); done(chosen); } }, opts.single ? "Choose" : "Add photos");
  const draw = () => {
    grid.innerHTML = "";
    const ids = Object.keys(data.photos.items).filter((id) => !exclude.has(id) && matches(id, data.photos.items[id], st.q, st.filter));
    for (const id of ids.slice(0, st.shown)) {
      const p = data.photos.items[id];
      grid.append(h("button", { type: "button", class: `pick${chosen.includes(id) ? " on" : ""}`, title: p.alt || p.image, onclick: (e) => {
        if (opts.single) { chosen.splice(0, chosen.length, id); $$(".pick.on", grid).forEach((x) => x.classList.remove("on")); e.currentTarget.classList.add("on"); }
        else if (chosen.includes(id)) { chosen.splice(chosen.indexOf(id), 1); e.currentTarget.classList.remove("on"); } else { chosen.push(id); e.currentTarget.classList.add("on"); }
        ok.disabled = !chosen.length; ok.textContent = opts.single ? "Choose" : `Add ${chosen.length || ""} photo${chosen.length === 1 ? "" : "s"}`;
      } }, h("img", { src: imgSrc(p.image), alt: "", loading: "lazy" }), h("span", {}, p.title || p.kind || "")));
    }
    if (ids.length > st.shown) grid.append(h("button", { type: "button", class: "tb-btn", onclick: () => { st.shown += 80; draw(); } }, "Show more"));
  };
  dlg.innerHTML = "";
  dlg.append(h("div", { class: "dlg-box" },
    h("div", { class: "dlg-head" }, h("h2", {}, opts.single ? "Choose a photo" : "Add photos"), h("div", { class: "dlg-actions" },
      h("button", { type: "button", class: "tb-btn", onclick: () => uploadPhotos((ids) => { dlg.close(); done(opts.single ? ids.slice(0, 1) : ids); }) }, "Upload new"),
      h("button", { type: "button", class: "tb-btn", onclick: () => dlg.close() }, "Cancel"), ok)),
    h("div", { class: "lib-head" }, ...filterBar(st, draw)), grid));
  draw(); dlg.showModal();
}

// new photos: shrunk in the browser (longest side 1600 px, JPEG), added to the library, uploaded on Publish
function uploadPhotos(done) {
  const input = h("input", { type: "file", accept: "image/*", multiple: true });
  input.addEventListener("change", async () => {
    const ids = [];
    toast("Preparing photos…");
    for (const file of input.files) {
      try {
        const bmp = await createImageBitmap(file);
        const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        const base = slug(file.name.replace(/\.[^.]+$/, "")) || "photo";
        const id = `${base}-${Date.now().toString(36)}${ids.length}`;
        const path = `images/uploads/${id}.jpg`;
        pendingImages[path] = c.toDataURL("image/jpeg", 0.82);
        data.photos.items = { [id]: { image: path, title: "", kind: "", alt: "" }, ...data.photos.items };
        ids.push(id);
      } catch { alert(`${file.name} can't be used as a photo.`); }
    }
    toast(ids.length ? `${ids.length} photo${ids.length === 1 ? "" : "s"} added. Fill in the customer and description, then Publish.` : "");
    touch(); if (ids.length) done(ids);
  });
  input.click();
}

function toast(msg) {
  const el = $("#toast"); clearTimeout(toast.t);
  if (!msg) { el.hidden = true; return; }
  el.textContent = msg; el.hidden = false; toast.t = setTimeout(() => { el.hidden = true; }, 6000);
}

// ---------- views, sign-in, start ----------
function show(view) {
  $$(".tab[data-view]").forEach((t) => t.classList.toggle("on", t.dataset.view === view));
  $("#v-pages").hidden = view !== "pages"; $("#v-photos").hidden = view !== "photos";
  $("#page-pick").hidden = view !== "pages";
  if (view === "photos") drawLibrary();
}
$$(".tab[data-view]").forEach((t) => t.addEventListener("click", () => { stopText(); show(t.dataset.view); }));
function showLogin() { $("#loading").hidden = true; $("#login").hidden = false; }
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault(); const f = e.target; $("#login-err").hidden = true;
  try { await signIn(f.email.value.trim(), f.password.value); f.password.value = ""; $("#login").hidden = true; start(); }
  catch { $("#login-err").textContent = "Sign-in failed. Check the email and password."; $("#login-err").hidden = false; }
});
function showUser() {
  const who = $("#who"); who.innerHTML = "";
  if (LOCAL) { who.textContent = "this computer"; return; }
  const u = storedUser(); if (!u) return;
  who.append(u.email || "", " ", h("button", { type: "button", class: "tb-link", onclick: () => { if (changeCount() && !confirm("You have unpublished changes. Sign out anyway?")) return; localStorage.removeItem(USER_KEY); location.reload(); } }, "Sign out"));
}
$("#page").append(...PAGES.map(([k, , label]) => h("option", { value: k }, label)));
$("#page").addEventListener("change", (e) => { stopText(); $("#loading").hidden = false; frame.src = pageUrl(e.target.value); });
$("#publish").addEventListener("click", publish);
window.addEventListener("beforeunload", (e) => { if (data.edits && changeCount()) { e.preventDefault(); e.returnValue = "You have unpublished changes."; } });
frame.addEventListener("load", () => { if (env) setupFrame(); });

async function start() {
  $("#loading").hidden = false;
  try {
    await loadConfig();
    if (!LOCAL) await accessToken();
    showUser();
    await loadData();
  } catch (e) {
    if (e.login) return showLogin();
    $("#loading").textContent = "Could not load the site data. " + e.message; return;
  }
  env = new nunjucks.Environment(new nunjucks.WebLoader("/admin/edit/tpl", { async: false, useCache: false }), { autoescape: false });
  updateStatus();
  const want = new URLSearchParams(location.search).get("page");
  frame.src = pageUrl(PAGES.some((p) => p[0] === want) ? want : "home");
  if (location.hash === "#photos") show("photos");
}
start();
