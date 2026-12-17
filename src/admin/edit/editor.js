/* Xtreme Sign & Grafix — site editor (/admin/).
   Pages: the real page with tools on it. Every block gets Content, Block look, Hide and Move up/down.
   Every text can be clicked and retyped (size, colour, accent, link). Repeated things (steps, questions,
   numbers, cards, tiles, reviews, client names, list items, photos in a grid, the moving band) are items:
   add, duplicate, delete, hide, reorder, change link, icon or photo. Undo/redo with Ctrl+Z / Ctrl+Y.
   Photos: one library of all photos (customer, kind of work, description, before photo) in albums.
   The editor starts from a copy of each page as the templates wrote it (/admin/raw/<page>.html) and lays the
   changes over it with the same code the build uses (page-edits.js), so the preview is what gets published.
   Changes: src/_data/pageEdits.json and photos.json. Saving: on localhost through decap-server (files on this
   computer); online through the DecapBridge login as one commit on GitHub, which the host then publishes. */
import { applyEdits, buttonHtml, blockLook, soonHtml, SOON_TEXT, esc } from "./page-edits.js";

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
const clip = (s, n = 60) => { s = norm(s); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

const PAGES = [
  ["_shared", "/", "Header & footer (all pages)"],
  ["home", "/", "Home"], ["vehicles", "vehicles", "Vehicle graphics"], ["car-wraps", "car-wraps", "Car wraps"], ["company-decals", "company-decals", "Company decals"],
  ["paint-protection-film", "paint-protection-film", "Paint protection film"], ["tractor-trailer-stripes", "tractor-trailer-stripes", "Tractor trailer stripes"],
  ["exteriors", "exteriors", "Exteriors (signs)"], ["interiors", "interiors", "Interiors"], ["printing", "printing", "Printing"],
  ["lawn-signs", "lawn-signs", "Lawn signs"], ["goalie-mask-wraps", "goalie-mask-wraps", "Goalie masks"],
  ["flatbed-printing", "flatbed-printing", "Flatbed printing"], ["architectural-vinyl", "architectural-vinyl", "Architectural vinyl"], ["installation", "installation", "Installation"], ["about", "about", "About"], ["privacy", "privacy", "Privacy & cookies"],
];
const SETTINGS_LINKS = {
  site: ["Contact & business info", "/admin/settings/#/collections/settings/entries/site"],
  about: ["About page", "/admin/settings/#/collections/about/entries/about"],
  lawnSigns: ["Lawn sign prices", "/admin/settings/#/collections/prices/entries/lawnSigns"],
};
const LINKS = ["#contact", "#services", "index.html#contact", "vehicles.html", "car-wraps.html", "company-decals.html", "paint-protection-film.html", "tractor-trailer-stripes.html", "exteriors.html", "interiors.html", "printing.html", "lawn-signs.html", "goalie-mask-wraps.html", "flatbed-printing.html", "architectural-vinyl.html", "installation.html", "about.html"];
const LIST_NAMES = [["links", "Menu links"], ["dd-menu", "Specialty menu"], ["foot", "Footer columns"], ["foot-nap", "Contact lines"], ["legal", "Bottom line"], ["flow", "Steps"], ["faq", "Questions"], ["statband", "Numbers"], ["checks", "Checklist"], ["client-row", "Clients"], ["svc-grid", "Service cards"], ["rv-grid", "Reviews"], ["icon-grid", "Tiles"], ["related-row", "Links"], ["pics", "Photos"], ["marquee-track", "Moving text"], ["why-list", "Reasons"], ["certs", "Badges"], ["jump", "Jump links"], ["ba", "Before / after"]];
const listName = (container) => {
  const c = " " + (container.className || "") + " "; const m = LIST_NAMES.find(([k]) => c.includes(" " + k + " "));
  if (m) return m[1];
  const head = container.previousElementSibling; // e.g. a footer column: "Services" heading over its links
  if (container.tagName === "UL" && head && /^H[2-6]$/.test(head.tagName)) return clip(head.textContent, 24) + " links";
  return "Items";
};
// values from Site settings that texts can show (and keep up to date)
const TOKEN_NAMES = { phone: "Phone", email: "Email", street: "Street address", streetShort: "Street (short)", postal: "Postal code", city: "City", hours: "Hours", fromPrice: "Lowest lawn sign price" };
const linkedTokens = (html) => [...new Set((tokenize(html).match(/\{(\w+)\}/g) || []).map((x) => x.slice(1, -1)).filter((k) => TOKEN_NAMES[k]))];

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
const FILES = { edits: "src/_data/pageEdits.json", photos: "src/_data/photos.json", design: "src/_data/design.json" };
const SAVED = ["edits", "photos"];
const data = {}, loaded = {}, sha = {};
const pendingImages = {}; // "images/uploads/x.jpg" -> data: URL, shown until published
const changedKeys = () => SAVED.filter((k) => JSON.stringify(data[k]) !== loaded[k]);
const changeCount = () => changedKeys().length + Object.keys(pendingImages).filter((p) => JSON.stringify(data).includes(p)).length;
async function loadData() {
  for (const [k, p] of Object.entries(FILES)) {
    const f = await readFile(p);
    data[k] = JSON.parse(f.text); sha[k] = f.sha;
  }
  data.edits.pages ||= {};
  for (const k of SAVED) loaded[k] = JSON.stringify(data[k]);
}
const imgSrc = (p) => pendingImages[p] || "/" + String(p).replace(/^\//, "");

function updateStatus(msg) {
  const st = $("#status"), n = data.edits ? changeCount() : 0;
  st.textContent = msg || (n ? "Unpublished changes" : (data.edits ? "Everything published" : ""));
  st.classList.toggle("dirty", !!n && !msg);
  $("#publish").disabled = !n;
  $("#undo").disabled = hpos <= 0; $("#redo").disabled = hpos >= hist.length - 1;
}

async function publish() {
  stopText(); flushHistory();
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
    updateStatus();
    toast(LOCAL ? "Saved into the files on this computer. To put it online, run UPDATE PREVIEW ONLINE.cmd." : "Published. The site updates in about 2 minutes.");
  } catch (e) {
    if (e.login) return showLogin();
    updateStatus(); alert("Publishing failed: " + e.message);
  }
}

// ---------- undo / redo: snapshots of all changes ----------
let hist = [], hpos = -1, histTimer = null;
const snap = () => JSON.stringify({ e: data.edits, p: data.photos });
function pushHistory() {
  histTimer = null;
  const s = snap();
  if (hist[hpos] === s) return;
  hist = hist.slice(0, hpos + 1); hist.push(s);
  if (hist.length > 300) hist.shift();
  hpos = hist.length - 1; updateStatus();
}
function flushHistory() { if (histTimer) { clearTimeout(histTimer); pushHistory(); } }
function undoRedo(dir) {
  stopText(); flushHistory();
  const to = hpos + dir; if (to < 0 || to >= hist.length) return;
  hpos = to; const s = JSON.parse(hist[hpos]);
  data.edits = s.e; data.photos = s.p;
  updateStatus(); toast(dir < 0 ? "Undone" : "Redone", 1200);
  if (!$("#v-photos").hidden) drawLibrary();
  render();
}

// ---------- tokens: values from Site settings kept as {phone} etc. in saved texts ----------
let tokens = {};
function tokenList() { return Object.entries(tokens).filter(([, v]) => v && String(v).length > 3).sort((a, b) => String(b[1]).length - String(a[1]).length); }
const tokenize = (s) => tokenList().reduce((acc, [k, v]) => acc.split(String(v)).join(`{${k}}`), String(s ?? ""));
const detokenize = (s) => tokenList().reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// ---------- the page in the frame ----------
const frame = $("#frame");
let doc, win, env, page = "home";
const raw = {};
function pe() { return (data.edits.pages[page] ||= {}); }
function part(name) { const p = pe(); return (p[name] ||= {}); }
function cleanup() { // drop empty entries so "no change" really means no change
  const p = data.edits.pages[page]; if (!p) return;
  for (const k of ["texts", "buttons", "images", "blocks", "sliders", "lists"]) if (p[k] && !Object.keys(p[k]).length) delete p[k];
  if (p.order && !p.order.length) delete p.order;
  if (!Object.keys(p).length) delete data.edits.pages[page];
}
function touch() { cleanup(); updateStatus(); clearTimeout(histTimer); histTimer = setTimeout(pushHistory, 500); }
function pageUrl(key) { const p = PAGES.find((x) => x[0] === key); if (!p || p[1] === "/") return "/"; return "/" + p[1] + (LOCAL ? ".html" : ""); }

async function render() {
  const y = win ? win.scrollY : 0;
  if (!raw[page]) {
    const r = await fetch(`/admin/raw/${page === "_shared" ? "home" : page}${LOCAL ? ".html" : ""}?v=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) { $("#loading").hidden = false; $("#loading").textContent = "This page could not be loaded."; return; }
    raw[page] = await r.text();
  }
  let html = applyEdits(page === "_shared" ? "home" : page, raw[page], data.edits, data.photos, tokens, data.design);
  html = html.replace(/<head>/i, `<head><base href="${location.origin}/"><link rel="stylesheet" href="/admin/edit/frame.css">`).replace(/<html([^>]*)>/i, '<html$1 class="xt-editing">');
  frame.onload = () => { setupFrame(); if (y) win.scrollTo(0, y); };
  frame.srcdoc = html;
}
function setupFrame() {
  doc = frame.contentDocument; win = frame.contentWindow;
  const main = doc && doc.querySelector("main[data-xpage]");
  if (!main) return;
  $("#page").value = page; $("#view-site").href = pageUrl(page);
  doc.addEventListener("click", onFrameClick, true);
  doc.addEventListener("submit", (e) => e.preventDefault(), true);
  doc.addEventListener("keydown", onKeys);
  doc.addEventListener("mousedown", (e) => { if (editing && !editing.el.contains(e.target) && !e.target.closest(".xt-textbar")) stopText(); });
  doc.addEventListener("mouseover", onItemHover);
  $$("a, img", doc).forEach((a) => a.setAttribute("draggable", "false"));
  $$(".slider[data-album]", main).forEach(renderSlider);
  swapPending(doc);
  doc.documentElement.classList.toggle("xt-shared-mode", page === "_shared");
  editBlocks().forEach(decorate);
  editBlocks().forEach((b) => $$("[data-xe]", b).forEach((el) => el.classList.add("xt-editable")));
  // show everything at once (on the site, these slide in when scrolled to)
  $$(".ba, .car-zones, .spec-grid, .materials, .related-row, .icon-grid, .svc-grid", main).forEach((el) => el.classList.add("seen"));
  $$(".reveal", main).forEach((el) => el.classList.add("in"));
  if (win.xtBlend) win.xtBlend();
  $("#loading").hidden = true;
  if (panelBlock) refreshPanel();
}
function swapPending(root) { for (const img of $$("img", root)) { const p = img.getAttribute("src"); if (pendingImages[p]) { img.dataset.xpath = p; img.src = pendingImages[p]; } } }
// blocks that can be edited now: the page's blocks, or (Header & footer) the top bar, menu bar and footer
const editBlocks = () => (page === "_shared" ? $$("[data-xshared]", doc) : $$("main > [data-xb]", doc));
const blockOf = (el) => { const b = el.closest("main > [data-xb], [data-xshared]"); return b && (page === "_shared") === b.hasAttribute("data-xshared") ? b : null; };

function onFrameClick(e) {
  const t = e.target;
  if (t.closest(".xt-ui")) return;
  if (t.closest(".sl-arrow, .sl-dots button, .cmp-tabs button, .cmp-line")) return;
  if (t.closest("summary") && !t.closest("[data-xe]")) e.preventDefault();
  const a = t.closest("a, button[type=submit]");
  if (a && !t.closest("[data-xe]")) { e.preventDefault(); e.stopPropagation(); }
  if (!blockOf(t) && t.closest("main > [data-xb], [data-xshared]")) {
    e.preventDefault(); e.stopPropagation();
    return toast(page === "_shared" ? "This is the page itself. Pick the page in the Page list to change it." : "The top bar, menu and footer are the same on every page. To change them, pick “Header & footer (all pages)” in the Page list.");
  }
  const unit = t.closest("[data-xe]");
  if (unit) { e.preventDefault(); e.stopPropagation(); if (!unit.isContentEditable) startText(unit); return; }
  const blk = blockOf(t); if (!blk) return;
  const target = t.closest("[data-xbtn], [data-slide], img, [data-xli]");
  if (target) openPanel(blk, target);
}
function onKeys(e) {
  const k = e.key.toLowerCase();
  if (!(e.ctrlKey || e.metaKey)) return;
  const field = e.target.closest && e.target.closest("input, textarea, select");
  if (field) return; // inputs keep their own undo
  if (k === "z" && !e.shiftKey) { e.preventDefault(); undoRedo(-1); }
  else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); undoRedo(1); }
  else if (k === "s") { e.preventDefault(); if (!$("#publish").disabled) publish(); }
}
document.addEventListener("keydown", onKeys);

// ---------- block tool bar ----------
const ICON = {
  gear: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h10M4 18h13"/></svg>',
  look: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.9 17.9A10.8 10.8 0 0 1 12 19C5 19 1 12 1 12a19.8 19.8 0 0 1 5.1-5.9M9.9 4.2A9.6 9.6 0 0 1 12 4c7 0 11 7 11 7a19.6 19.6 0 0 1-2.2 3.2M1 1l22 22"/></svg>',
  cone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20h18M6 20 10.6 4h2.8L18 20M8.6 11h6.8M7.3 15.5h9.4"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
};
function blockLabel(b) {
  if (b.querySelector(".marquee")) return "Moving band";
  if (b.classList.contains("topbar")) return "Top bar (blue strip)";
  if (b.tagName === "HEADER") return "Menu bar (logo and menu)";
  if (b.tagName === "FOOTER") return "Footer";
  const head = b.querySelector("h1 .h1-main, h1, h2, h3, .eyebrow, [data-xe]");
  return head ? clip(head.textContent, 48) : (b.classList.contains("marquee-bridge") ? "Moving band" : b.dataset.xb);
}
const blockSet = (b) => (pe().blocks || {})[b.dataset.xb] || {};
// the header, footer and moving band can only be shown or hidden
const canSoon = (b) => !b.hasAttribute("data-xshared") && !b.querySelector(".marquee");
function decorate(b) {
  b.querySelector(":scope > .xt-blockbar")?.remove();
  b.querySelector(":scope > .xt-hiddenbanner")?.remove();
  b.querySelector(":scope > .uc")?.remove();
  const bs = blockSet(b);
  if (bs.soon && !bs.hidden) {
    const hd = b.querySelector("h1, h2"), c = hd && hd.cloneNode(true);
    if (c) { c.querySelectorAll(".sr, .eyebrow").forEach((x) => x.remove()); c.querySelectorAll("br").forEach((x) => x.replaceWith(" ")); }
    b.insertAdjacentHTML("afterbegin", soonHtml(c ? esc(norm(c.textContent)) : "", bs.soonText, tokens, hd ? hd.tagName.toLowerCase() : "h2"));
  }
  const btn = (icon, label, on) => h("button", { type: "button", "aria-label": label, html: icon + `<span>${label}</span>`, onclick: on });
  // low blocks (top bar, menu bar, moving band) get the tools in a row so nothing hides them
  b.prepend(h("div", { class: `xt-ui xt-blockbar${b.offsetHeight < 230 ? " xt-row" : ""}` },
    btn(ICON.gear, "Content", () => openPanel(b)),
    btn(ICON.look, "Block look: background, colours, spacing", () => openPanel(b, "look")),
    btn(bs.hidden ? ICON.eye : ICON.eyeOff, bs.hidden ? "Show block" : "Hide block", () => setBlock(b, { hidden: !bs.hidden, soon: false })),
    canSoon(b) ? btn(ICON.cone, bs.soon ? "Under construction: switch off" : "Under construction", () => { setBlock(b, { soon: !bs.soon, hidden: false }); refreshPanel(); }) : null,
    b.hasAttribute("data-xshared") ? null : btn(ICON.up, "Move block up", () => moveBlock(b, -1)),
    b.hasAttribute("data-xshared") ? null : btn(ICON.down, "Move block down", () => moveBlock(b, 1))));
  if (bs.hidden) b.prepend(h("div", { class: "xt-ui xt-hiddenbanner" }, "Hidden block: visitors don't see it"));
}
function setBlock(b, change) {
  const blocks = part("blocks"), k = b.dataset.xb;
  const bs = { ...(blocks[k] || {}), ...change };
  for (const p of Object.keys(bs)) if (!bs[p]) delete bs[p];
  if (Object.keys(bs).length) blocks[k] = bs; else delete blocks[k];
  // apply on the page right away
  [...b.classList].forEach((c) => { if (/^(pt|pb)-|^xb-|^xt-(hid|uc)$/.test(c)) b.classList.remove(c); });
  ["--xb-bg", "--xb-fg", "--xb-ac", "--xb-ln"].forEach((v) => b.style.removeProperty(v));
  if (!b.classList.contains("xb-split")) b.style.background = "";
  const look = blockLook(bs, data.design);
  look.cls.split(" ").filter(Boolean).forEach((c) => b.classList.add(c));
  look.style.split(";").filter(Boolean).forEach((d) => { const [p, v] = d.split(":"); b.style.setProperty(p, v); });
  if (bs.bg !== "split") b.style.background = "";
  b.classList.toggle("xb-sticky", !!bs.sticky);
  if (win.xtBlend) win.xtBlend();
  decorate(b); touch();
}
function moveBlock(b, dir) {
  const main = b.parentElement;
  const sib = dir < 0 ? b.previousElementSibling : b.nextElementSibling;
  if (!sib || !sib.dataset.xb) return;
  if (dir < 0) main.insertBefore(b, sib); else main.insertBefore(sib, b);
  pe().order = $$(":scope > [data-xb]", main).map((x) => x.dataset.xb);
  if (win.xtBlend) win.xtBlend();
  touch(); b.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ---------- items (repeated things) ----------
const listItems = (item) => $$(`:scope > [data-xli="${item.dataset.xli}"]`, item.parentElement);
function outerItem(el) { let it = null; for (let n = el; n && n.nodeType === 1 && n.tagName !== "MAIN"; n = n.parentElement) if (n.dataset.xli) it = n; return it; }
function serializeItem(el) {
  const c = el.cloneNode(true);
  c.querySelectorAll(".xt-ui").forEach((x) => x.remove());
  for (const n of [c, ...c.querySelectorAll("*")]) {
    if (n.tagName === "IMG" && n.dataset.xpath) n.setAttribute("src", n.dataset.xpath);
    for (const a of [...n.attributes]) if (/^data-x|^contenteditable$|^spellcheck$|^draggable$/.test(a.name)) n.removeAttribute(a.name);
    if (n.tagName === "DETAILS") n.removeAttribute("open");
    ["xt-editable", "xt-active", "xt-target", "in", "seen"].forEach((k) => n.classList && n.classList.remove(k));
    if (n.getAttribute && n.getAttribute("class") === "") n.removeAttribute("class");
  }
  return tokenize(c.outerHTML);
}
// everything inside a list is saved as the list's items (their full markup), so it all stays together
function commitList(anyItem) {
  const item = outerItem(anyItem) || anyItem;
  const items = listItems(item);
  const k = item.dataset.xli;
  for (const it of items) for (const n of $$("[data-xe], img[data-xi], [data-xg], [data-xli]", it)) {
    const p = pe();
    if (n.dataset.xe && p.texts) delete p.texts[n.dataset.xe];
    if (n.dataset.xi && p.images) delete p.images[n.dataset.xi];
    if (n.dataset.xg && p.buttons) delete p.buttons[n.dataset.xg];
    if (n.dataset.xli && n.dataset.xli !== k && p.lists) delete p.lists[n.dataset.xli];
  }
  part("lists")[k] = items.map(serializeItem);
  syncCopies(item.parentElement);
  touch();
}
function syncCopies(container) { // the moving band shows its words twice
  if (!container.hasAttribute("data-xdup")) return;
  $$(":scope > [data-xcopy]", container).forEach((n) => n.remove());
  $$(":scope > [data-xli]", container).forEach((n) => { const c = n.cloneNode(true); c.setAttribute("data-xcopy", ""); c.removeAttribute("data-xli"); container.append(c); });
}
function itemOp(item, op) {
  stopText();
  const items = listItems(item), i = items.indexOf(item);
  if (op === "up" && i > 0) item.parentElement.insertBefore(item, items[i - 1]);
  else if (op === "down" && i < items.length - 1) item.parentElement.insertBefore(items[i + 1], item);
  else if (op === "copy") { const c = item.cloneNode(true); c.classList.remove("xt-hid", "xt-uc"); item.after(c); c.querySelectorAll("[data-xe]").forEach((el) => el.classList.add("xt-editable")); }
  else if (op === "hide") { item.classList.toggle("xt-hid"); item.classList.remove("xt-uc"); }
  else if (op === "soon") { item.classList.toggle("xt-uc"); item.classList.remove("xt-hid"); }
  else if (op === "delete") {
    if (items.length < 2) return toast("This is the last one. Hide it instead, or hide the whole block.");
    if (!confirm("Delete this item?")) return;
    item.remove(); itemBar?.remove(); itemBar = null;
    commitList(items.find((x) => x !== item)); refreshPanel(); return;
  } else return;
  commitList(item); refreshPanel();
}
// small bar on the item under the mouse
let itemBar = null, barItem = null, barTimer;
function onItemHover(e) {
  if (editing) return;
  if (e.target.closest(".xt-itembar")) { clearTimeout(barTimer); return; }
  const it = blockOf(e.target) && e.target.closest("[data-xli]");
  if (!it) { clearTimeout(barTimer); barTimer = setTimeout(() => { itemBar?.remove(); itemBar = null; barItem = null; }, 400); return; }
  clearTimeout(barTimer);
  if (it === barItem) return;
  barItem = it; itemBar?.remove();
  const sibs = listItems(it), next = sibs[sibs.indexOf(it) + 1] || sibs[sibs.indexOf(it) - 1];
  const across = next && Math.abs(next.getBoundingClientRect().top - it.getBoundingClientRect().top) < 8;
  const b = (txt, title, op) => { const x = h("button", { type: "button", title, onclick: (ev) => { ev.preventDefault(); ev.stopPropagation(); itemOp(it, op); } }, txt); return x; };
  itemBar = h("div", { class: "xt-ui xt-itembar" },
    h("span", {}, listName(it.parentElement)),
    b(across ? "←" : "↑", "Move " + (across ? "left" : "up"), "up"), b(across ? "→" : "↓", "Move " + (across ? "right" : "down"), "down"),
    b("⧉", "Duplicate (add one more like this)", "copy"), b(it.classList.contains("xt-hid") ? "Show" : "Hide", it.classList.contains("xt-hid") ? "Show to visitors" : "Hide from visitors", "hide"), b("✕", "Delete", "delete"),
    h("button", { type: "button", title: "Edit in the side panel", onclick: (ev) => { ev.stopPropagation(); openPanel(blockOf(it), it); } }, "Edit"));
  doc.body.append(itemBar);
  const r = it.getBoundingClientRect();
  itemBar.style.top = Math.max(win.scrollY + 2, r.top + win.scrollY - itemBar.offsetHeight + 4) + "px";
  itemBar.style.left = Math.max(4, Math.min(r.right + win.scrollX - itemBar.offsetWidth, doc.documentElement.clientWidth - itemBar.offsetWidth - 4)) + "px";
}

// ---------- texts ----------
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
function textField(key, create) {
  const texts = create ? part("texts") : (pe().texts || {});
  if (create && !texts[key]) texts[key] = {};
  return texts[key];
}
function tidyText(key) {
  const t = pe().texts; if (!t || !t[key]) return;
  const f = t[key]; for (const p of ["size", "color", "custom", "hidden"]) if (!f[p]) delete f[p];
  if (Object.keys(f).every((p) => p === "orig")) delete t[key];
}
// a text changed on the page (its element already shows the new words)
function saveText(el) {
  if (outerItem(el)) return commitList(el);
  const key = el.dataset.xe, f = textField(key, true);
  if (f.orig == null) f.orig = tokenize(el.dataset.xorig ?? el.innerHTML);
  f.html = tokenize(sanitize(el.innerHTML));
  if (f.html === f.orig) delete f.html;
  tidyText(key); touch();
}
const styleOf = (el) => ({
  size: ((el.className.match(/(?:^|\s)fs-[ht]-(s|m|l|xl)(?:\s|$)/) || [])[1] || "").toUpperCase(),
  color: el.style.color ? "custom" : ((el.className.match(/(?:^|\s)c-([a-z]+)(?:\s|$)/) || [])[1] || ""),
  custom: el.style.color ? rgbHex(el.style.color) : "",
  hidden: el.classList.contains("xt-hid"),
});
function rgbHex(c) { const m = c.match(/\d+/g); return m ? "#" + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, "0")).join("") : c; }
function applyStyle(el, f, kind) {
  [...el.classList].forEach((c) => { if (/^(fs-|c-)/.test(c)) el.classList.remove(c); });
  if (f.size) el.classList.add(`fs-${kind}-${f.size.toLowerCase()}`);
  if (f.color && f.color !== "custom") el.classList.add(`c-${f.color}`);
  el.style.color = f.color === "custom" && f.custom ? f.custom : "";
  el.classList.toggle("xt-hid", !!f.hidden);
}
function setTextStyle(el, change) {
  const kind = el.dataset.xk || "t";
  const f = { ...styleOf(el), ...change };
  applyStyle(el, f, kind);
  if (outerItem(el)) return commitList(el);
  const key = el.dataset.xe, saved = textField(key, true);
  if (saved.orig == null) saved.orig = tokenize(el.dataset.xorig ?? el.innerHTML);
  Object.assign(saved, { size: f.size, color: f.color, custom: f.custom, hidden: f.hidden });
  tidyText(key); touch();
}
function resetText(el) {
  if (outerItem(el)) return toast("Texts inside items: use Undo (Ctrl+Z) to go back.");
  const t = pe().texts || {}, f = t[el.dataset.xe];
  if (f && f.orig != null) el.innerHTML = detokenize(f.orig);
  delete t[el.dataset.xe];
  applyStyle(el, {}, el.dataset.xk || "t"); touch();
}

// on-page typing
let editing = null, tbar = null;
function startText(el) {
  stopText(); itemBar?.remove(); itemBar = null; barItem = null;
  if (el.dataset.xorig == null) el.dataset.xorig = el.innerHTML;
  editing = { el };
  el.contentEditable = "true"; el.spellcheck = true; el.classList.add("xt-active"); el.focus();
  el.addEventListener("input", onInput); el.addEventListener("keydown", onKey); el.addEventListener("paste", onPaste);
  showTextBar();
}
function onInput() { if (editing) saveText(editing.el); }
function onKey(e) { if ((e.key === "Enter" && !e.shiftKey) || e.key === "Escape") { e.preventDefault(); stopText(); } }
function onPaste(e) { e.preventDefault(); e.target.ownerDocument.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); }
function stopText() {
  if (!editing) return;
  const { el } = editing;
  el.contentEditable = "false"; el.classList.remove("xt-active");
  el.removeEventListener("input", onInput); el.removeEventListener("keydown", onKey); el.removeEventListener("paste", onPaste);
  editing = null; tbar?.remove(); tbar = null; tip.hide();
  const lost = linkedTokens(el.dataset.xorig || "").filter((k) => !linkedTokens(el.innerHTML).includes(k));
  if (lost.length) toast(`⚠ This text no longer shows the ${lost.map((k) => TOKEN_NAMES[k].toLowerCase()).join(" and ")} from Settings, so a later change in Settings will not reach it. Undo (Ctrl+Z) links it again.`, 9000);
}
document.addEventListener("mousedown", (e) => { if (!e.target.closest("dialog, #panel")) stopText(); });
function showTextBar() {
  tbar?.remove();
  const { el } = editing;
  tbar = formatBar(el, { doc, win, root: el, sync: () => saveText(el), refresh: () => editing && showTextBar() });
  tbar.classList.add("xt-ui", "xt-textbar");
  doc.body.append(tbar);
  const r = el.getBoundingClientRect();
  const top = r.top + win.scrollY - tbar.offsetHeight - 10;
  tbar.style.top = (top < win.scrollY + 4 ? r.bottom + win.scrollY + 10 : top) + "px";
  tbar.style.left = Math.max(8, Math.min(r.left + win.scrollX, doc.documentElement.clientWidth - tbar.offsetWidth - 8)) + "px";
}
// size / colour / accent bar, used on the page and in the side panel
function formatBar(el, ctx) {
  const kind = el.dataset.xk || "t", f = styleOf(el);
  const sizes = data.design.sizes[kind === "h" ? "heading" : "text"];
  const D = ctx.doc;
  const mk = (label, title, on, active, cls = "") => {
    const b = D.createElement("button"); b.type = "button"; b.className = `xt-tb${active ? " on" : ""} ${cls}`; b.setAttribute("aria-label", title);
    if (label.nodeType) b.append(label); else b.textContent = label;
    b.addEventListener("mousedown", (e) => e.preventDefault()); b.addEventListener("click", on);
    tip.attach(b, title); return b;
  };
  const set = (change) => { setTextStyle(el, change); ctx.refresh(); };
  const sel = () => { const s = ctx.win.getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0); return ctx.root.contains(r.commonAncestorContainer) ? r : null; };
  const wrap = (cls) => { const r = sel(); if (!r) return toast("Select some words first."); const span = D.createElement("span"); span.className = cls; span.append(r.extractContents()); r.insertNode(span); span.querySelectorAll("span.hl, span.outline").forEach((s) => s.replaceWith(...s.childNodes)); ctx.sync(); };
  const clear = () => { const r = sel(); if (!r) return toast("Select the words to clear first."); const anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement; const sp = anc.closest("span.hl, span.outline, b, strong, a"); if (sp && ctx.root.contains(sp) && sp !== ctx.root) sp.replaceWith(...sp.childNodes); else { const t = r.toString(); r.deleteContents(); r.insertNode(D.createTextNode(t)); } ctx.sync(); };
  const link = () => { const r = sel(); if (!r) return toast("Select the words to turn into a link first."); const url = prompt("Link to: a page (vehicles.html), a section (#contact), a phone (tel:2046545084) or a web address (https://…)", "#contact"); if (!url) return; const a = D.createElement("a"); a.href = url.trim(); if (/^https?:/i.test(url)) { a.target = "_blank"; a.rel = "noopener"; } a.append(r.extractContents()); r.insertNode(a); ctx.sync(); };
  const bold = () => { if (!sel()) return toast("Select some words first."); D.execCommand("bold"); ctx.sync(); };
  const sw = (c) => { const b = mk("", hint(c), () => set({ color: c.key, custom: "" }), f.color === c.key, "xt-sw"); b.style.background = c.hex; return b; };
  const other = mk(f.color === "custom" ? "●" : "Other…", "A colour that is not in the palette", () => customColor((hex) => set({ color: "custom", custom: hex })), f.color === "custom", "xt-other");
  if (f.color === "custom") other.style.color = f.custom;
  const grp = (...kids) => { const g = D.createElement("div"); g.className = "xt-grp"; g.append(...kids); return g; };
  const lbl = (t) => { const s = D.createElement("small"); s.textContent = t; return s; };
  const B = D.createElement("b"); B.textContent = "B";
  const A1 = D.createElement("span"); A1.className = "xt-hl"; A1.textContent = "A";
  const A2 = D.createElement("span"); A2.className = "xt-ol"; A2.textContent = "A";
  const bar = D.createElement("div"); bar.className = "xt-fmt";
  bar.append(
    grp(lbl("Size"), mk("Auto", "The block's normal size", () => set({ size: "" }), !f.size), ...sizes.map((s) => mk(s.key, `${s.key} · ${s.px} px — ${hint(s)}`, () => set({ size: s.key }), f.size === s.key))),
    grp(lbl("Colour"), mk("Auto", "The block's normal colour", () => set({ color: "", custom: "" }), !f.color), ...data.design.colors.map(sw), other),
    grp(mk(B, "Bold (selected words)", bold), mk(A1, "Accent colour (selected words)", () => wrap("hl")), mk(A2, "Outline letters (selected words)", () => wrap("outline")),
      mk("🔗", "Make the selected words a link", link), mk("⌫", "Remove styling or the link from the selected words", clear),
      mk(f.hidden ? "Show" : "Hide", f.hidden ? "Show this text again" : "Hide this text from visitors", () => set({ hidden: !f.hidden })),
      mk("↺", "Back to the original text", () => { stopText(); resetText(el); ctx.refresh(); })));
  return bar;
}
// hint bubble (works in the page frame and in the editor)
const tip = {
  el: null,
  attach(btn, text) { btn.addEventListener("mouseenter", () => tip.show(btn, text)); btn.addEventListener("mouseleave", () => tip.hide()); },
  show(btn, text) {
    tip.hide(); const d = btn.ownerDocument, w = d.defaultView;
    tip.el = d.createElement("div"); tip.el.className = "xt-ui xt-tip"; tip.el.textContent = text; d.body.append(tip.el);
    const r = btn.getBoundingClientRect();
    tip.el.style.top = r.bottom + w.scrollY + 8 + "px";
    tip.el.style.left = Math.max(8, Math.min(r.left + w.scrollX - 10, d.documentElement.clientWidth - tip.el.offsetWidth - 8)) + "px";
  },
  hide() { tip.el?.remove(); tip.el = null; },
};
function customColor(done, value = "#ffffff") {
  const dlg = $("#dlg2"); dlg.innerHTML = "";
  const pick = h("input", { type: "color", value, class: "xt-colorpick" });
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
// colour row (palette first, custom behind a warning) for blocks and buttons
function colourRow(label, value, custom, onPick, extra = []) {
  const row = h("div", { class: "pn-row" }, h("small", {}, label));
  const opt = (txt, title, on, active, style) => { const b = h("button", { type: "button", class: `xt-tb${active ? " on" : ""}${style ? " xt-sw" : ""}`, title, onclick: on }, txt); if (style) b.style.background = style; return b; };
  row.append(opt("Auto", "The block's normal colour", () => onPick("", ""), !value));
  for (const [k, txt, title] of extra) row.append(opt(txt, title, () => onPick(k, ""), value === k));
  for (const c of data.design.colors) row.append(opt("", `${c.key}: ${hint(c)}`, () => onPick(c.key, ""), value === c.key, c.hex));
  const o = opt(value === "custom" ? "●" : "Other…", "A colour that is not in the palette", () => customColor((hex) => onPick("custom", hex), custom || "#ffffff"), value === "custom");
  if (value === "custom") o.style.color = custom;
  row.append(o);
  return row;
}

// ---------- side panel: everything inside one block ----------
const panel = $("#panel");
let panelBlock = null, panelTab = "content";
const cardFor = new WeakMap(); // page element -> its card in the panel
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
  if (t === "P") return "Text";
  return "Text";
};
const ONE = { "Menu links": "link", "Specialty menu": "link", "Footer columns": "column", "Contact lines": "line", "Bottom line": "part", Steps: "step", Questions: "question", Numbers: "number", Checklist: "line", Clients: "client", "Service cards": "card", Reviews: "review", Tiles: "tile", Links: "link", Photos: "photo", "Moving text": "word", Reasons: "reason", Badges: "badge", "Jump links": "link", Items: "item" };
const IMG_LINK = /\.(jpe?g|png|webp|gif|avif)$/i;
const imgLabel = (img) => img.classList.contains("logo") ? "Logo" : img.classList.contains("cmp-b") ? "Before photo" : img.classList.contains("cmp-a") ? "After photo" : "Photo";

function group(title, ...kids) { return h("section", { class: "pn-sec" }, h("h3", {}, title), ...kids); }
function hoverLink(field, el) {
  field.addEventListener("mouseenter", () => el.classList.add("xt-target"));
  field.addEventListener("mouseleave", () => el.classList.remove("xt-target"));
}
function closePanel() {
  panelBlock = null; panel.hidden = true; panel.innerHTML = "";
  if (doc) $$(".xt-target", doc).forEach((x) => x.classList.remove("xt-target"));
}
function refreshPanel() {
  if (!panelBlock || !doc) return;
  const b = editBlocks().find((x) => x.dataset.xb === panelBlock);
  if (!b) return closePanel();
  const y = panel.querySelector(".pn-body")?.scrollTop || 0;
  const open = $$(".pn-card.open", panel).map((c) => c.dataset.key);
  openPanel(b, null, true);
  $$(".pn-card", panel).forEach((c) => open.includes(c.dataset.key) && c.classList.add("open"));
  const body = panel.querySelector(".pn-body"); if (body) body.scrollTop = y;
}
function openPanel(b, focus, keep) {
  if (!b) return;
  stopText();
  if (focus === "look") panelTab = "look"; else if (!keep) panelTab = "content";
  $$(".xt-target", doc).forEach((x) => x.classList.remove("xt-target"));
  panelBlock = b.dataset.xb;
  panel.hidden = false; panel.innerHTML = "";
  const tab = (k, label) => h("button", { type: "button", class: `pn-tab${panelTab === k ? " on" : ""}`, onclick: () => { panelTab = k; openPanel(b, null, true); } }, label);
  const body = panelTab === "look" ? lookPane(b) : contentPane(b);
  panel.append(
    h("div", { class: "pn-head" }, h("div", { class: "pn-title" }, h("small", {}, "Block"), h("b", {}, blockLabel(b))),
      h("button", { type: "button", class: "pn-x", title: "Close the panel", onclick: closePanel }, "✕")),
    h("div", { class: "pn-tabs" }, tab("content", "Content"), tab("look", "Block look")),
    body, linkList());
  if (focus && focus.nodeType) {
    let el = focus, card = null;
    for (; el && !card; el = el.parentElement) card = cardFor.get(el);
    if (card) {
      card.classList.add("open", "flash");
      setTimeout(() => card.scrollIntoView({ block: "center" }), 30);
      setTimeout(() => card.classList.remove("flash"), 1600);
    }
  }
}

// --- Content tab
function contentPane(b) {
  const wrap = h("div", { class: "pn-body" });
  const inList = (el) => !!el.closest("[data-xli]");
  const inSlider = (el) => !!el.closest(".slider");
  const units = $$("[data-xe]", b).filter((el) => !inList(el) && !inSlider(el));
  if (units.length) wrap.append(group("Heading & texts", h("p", { class: "pn-hint" }, "Click a field to change its words, size or colour. Pointing at a field outlines it on the page."), units.map((el) => textInput(el))));
  for (const row of $$("[data-xg]", b).filter((r) => !inList(r))) wrap.append(buttonsGroup(row));
  const imgs = $$("img[data-xi]", b).filter((x) => !inList(x) && !inSlider(x));
  if (imgs.length) wrap.append(group("Photos", h("p", { class: "pn-hint" }, "Swap a photo for one from the photo library (its description comes along) or upload a new one."), imgs.map(photoCard)));
  for (const sl of $$(".slider[data-album]", b)) wrap.append(sliderSection(sl));
  const firsts = new Map(); // one group per list (a container can hold two lists, e.g. the menu around "Specialty")
  for (const it of $$("[data-xli]", b)) if (!it.parentElement.closest("[data-xli]") && !firsts.has(it.dataset.xli)) firsts.set(it.dataset.xli, it);
  for (const it of firsts.values()) wrap.append(listGroup(it.parentElement, it.dataset.xli));
  const srcs = [...new Set($$("[data-src]", b).map((x) => x.dataset.src))].filter((s) => SETTINGS_LINKS[s]);
  if (srcs.length) wrap.append(group("From Site settings", h("p", { class: "pn-hint" }, "Some parts of this block come from Site settings, so they stay the same on every page that shows them."),
    h("div", { class: "pn-actions" }, srcs.map((s) => h("a", { class: "tb-btn small", href: SETTINGS_LINKS[s][1] }, "Edit " + SETTINGS_LINKS[s][0] + " →")))));
  if (!wrap.children.length) wrap.append(h("p", { class: "pn-hint" }, "Nothing to type in this block. Its background, colours and spacing are under Block look."));
  return wrap;
}

// a text: typed here or on the page; the size/colour bar shows while the field is in use
function textInput(el, label) {
  if (el.dataset.xorig == null) el.dataset.xorig = el.innerHTML;
  const ed = h("div", { class: "pn-rich", contenteditable: "true", html: el.innerHTML });
  const bar = h("div", { class: "pn-fmt", hidden: true });
  const sync = () => { el.innerHTML = sanitize(ed.innerHTML); saveText(el); };
  const showBar = () => { bar.innerHTML = ""; bar.append(formatBar(el, { doc: document, win: window, root: ed, sync, refresh: showBar })); bar.hidden = false; field.classList.toggle("is-hidden", el.classList.contains("xt-hid")); };
  ed.addEventListener("input", sync);
  ed.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); });
  ed.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
  ed.addEventListener("focus", () => { $$(".pn-fmt", panel).forEach((x) => { if (x !== bar) x.hidden = true; }); showBar(); el.scrollIntoView({ block: "center", behavior: "smooth" }); });
  const had = linkedTokens(el.dataset.xorig);
  const links = h("div", { class: "pn-links" });
  const warn = h("p", { class: "pn-warn", hidden: true });
  const showLinks = () => {
    const now = linkedTokens(el.innerHTML), lost = had.filter((k) => !now.includes(k));
    links.innerHTML = "";
    if (now.length) links.append(h("small", {}, "From Settings: " + now.map((k) => TOKEN_NAMES[k]).join(", ") + " (updates by itself)"));
    warn.hidden = !lost.length;
    warn.textContent = lost.length ? `⚠ This text no longer shows the ${lost.map((k) => TOKEN_NAMES[k].toLowerCase()).join(" and ")} from Settings. If it changes in Settings later, this text will NOT change. To link it again, use “Insert from Settings”, or Undo.` : "";
  };
  const ins = h("select", { class: "pn-ins", title: "Put a value from Site settings here. It stays linked: when it changes in Settings, this text changes too.", onchange: (e) => {
    const k = e.target.value; e.target.value = ""; if (!k) return;
    ed.focus(); document.execCommand("insertText", false, String(tokens[k]));
  } }, h("option", { value: "" }, "Insert from Settings…"), Object.entries(TOKEN_NAMES).filter(([k]) => tokens[k]).map(([k, n]) => h("option", { value: k }, `${n}: ${tokens[k]}`)));
  ed.addEventListener("input", showLinks);
  showLinks();
  const field = h("div", { class: `pn-field${el.classList.contains("xt-hid") ? " is-hidden" : ""}` }, h("div", { class: "pn-lblrow" }, h("label", {}, label || FIELD_NAMES(el)), ins), ed, links, warn, bar);
  hoverLink(field, el); cardFor.set(el, field);
  return field;
}

// one list: steps, questions, numbers, reviews, clients… each item its own card
function listGroup(container, key) {
  const items = $$(`:scope > [data-xli="${key}"]`, container);
  const name = listName(container), one = ONE[name] || "item";
  const r0 = items[0].getBoundingClientRect(), r1 = items[1] && items[1].getBoundingClientRect();
  const across = !!r1 && Math.abs(r1.top - r0.top) < 8;
  const cards = h("div", { class: "pn-cards" });
  items.forEach((it, i) => cards.append(itemCard(it, i, items.length, one, across, container)));
  sortable(cards, (from, to) => {
    const its = $$(`:scope > [data-xli="${key}"]`, container), m = its[from], ref = its[to];
    if (from < to) ref.after(m); else ref.before(m);
    commitList(m); refreshPanel();
  });
  const add = () => { const last = $$(`:scope > [data-xli="${key}"]`, container).pop(); itemOp(last, "copy"); const c = $$(".pn-card", cards.closest(".pn-sec") ? panel : panel); setTimeout(() => { const nc = $$(`.pn-card[data-list="${last.dataset.xli}"]`, panel).pop(); nc?.classList.add("open"); nc?.scrollIntoView({ block: "center" }); }, 40); };
  return group(`${name} (${items.length})`,
    h("p", { class: "pn-hint" }, `Each ${one} is a card: open it to change it. Drag ⠿ or use the arrows to change the order. On the page, point at a ${one} for the same tools.`),
    cards,
    h("div", { class: "pn-actions" }, h("button", { type: "button", class: "tb-btn small", onclick: add }, `+ Add a ${one}`)));
}
function itemCard(it, i, n, one, across, container) {
  const hidden = it.classList.contains("xt-hid"), soon = it.classList.contains("xt-uc");
  const roomy = soon || (it.offsetHeight > 70 && it.offsetWidth > 110 && page !== "_shared"); // big enough for the "Under construction" label
  const logoImg = it.querySelector(":scope > img");
  const parts = $$("[data-xe]", it).concat(it.dataset.xe ? [it] : []).map((x) => norm(x.textContent)).filter(Boolean);
  const sum = clip(parts.length ? parts.join(" · ") : it.textContent, 60) ||(logoImg ? "logo: " + (logoImg.alt || "") : "");
  const tool = (txt, title, op, dis) => h("button", { type: "button", title, disabled: dis, onclick: (e) => { e.stopPropagation(); itemOp(it, op); } }, txt);
  const head = h("div", { class: "pn-card-head", onclick: () => { card.classList.toggle("open"); if (card.classList.contains("open")) it.scrollIntoView({ block: "center", behavior: "smooth" }); } },
    h("span", { class: "pn-handle", title: "Drag to move" }, "⠿"),
    h("b", {}, `${one[0].toUpperCase() + one.slice(1)} ${i + 1}`), h("span", { class: "pn-sum" }, hidden ? "(hidden) " + sum : soon ? "(under construction) " + sum : sum),
    h("span", { class: "row-tools" },
      tool(across ? "←" : "↑", "Move " + (across ? "left" : "up"), "up", i === 0), tool(across ? "→" : "↓", "Move " + (across ? "right" : "down"), "down", i === n - 1),
      tool("⧉", "Duplicate", "copy"), tool(hidden ? "show" : "hide", hidden ? "Show to visitors" : "Hide from visitors", "hide"), roomy ? tool(soon ? "ready" : "soon", soon ? "Remove the Under construction label" : "Under construction: greyed out with a label, the link is off", "soon") : null, tool("✕", "Delete", "delete")));
  const body = h("div", { class: "pn-card-body" });
  // texts
  for (const el of $$("[data-xe]", it).concat(it.dataset.xe ? [it] : [])) body.append(textInput(el));
  // where it leads
  const links = [it, ...$$("a[href]", it)].filter((a) => a.tagName === "A" && a.hasAttribute("href") && !IMG_LINK.test(a.getAttribute("href")) && !a.classList.contains("btn") && !(a.parentElement && a.parentElement.closest("[data-xe]")));
  for (const a of links) body.append(h("label", { class: "pn-field" }, h("span", { class: "pn-lbl" }, "Opens (link)"),
    h("input", { value: a.getAttribute("href"), list: "xt-links", placeholder: "vehicles.html, #contact, tel:…, https://…", oninput: (e) => { a.setAttribute("href", e.target.value.trim()); if (/^https?:/i.test(a.href)) { a.target = "_blank"; a.rel = "noopener"; } else { a.removeAttribute("target"); a.removeAttribute("rel"); } commitList(a); } })));
  // icons
  for (const ic of $$("svg, img.xt-icon", it).filter((s) => !s.closest(".btn") && !(s.parentElement && s.parentElement.closest("svg")))) {
    const prev = h("span", { class: "pn-icon" }, ic.cloneNode(true));
    body.append(h("div", { class: "pn-field pn-row" }, h("span", { class: "pn-lbl" }, "Icon"), prev,
      h("button", { type: "button", class: "tb-btn small", onclick: () => uploadIcon((icon) => { swapIcon(ic, icon); commitList(it); refreshPanel(); }) }, "Upload icon (SVG or PNG)"),
      h("button", { type: "button", class: "tb-btn small", onclick: () => pickIcon((svg) => { swapIcon(ic, { svg }); commitList(it); refreshPanel(); }) }, "Use an icon from the site")));
  }
  // photos
  for (const img of $$("img", it).concat(it.tagName === "IMG" ? [it] : []).filter((x) => !x.classList.contains("xt-icon") && !(container.classList.contains("client-row")))) body.append(photoCard(img));
  // button rows inside the item
  for (const row of $$("[data-xg]", it)) body.append(buttonsGroup(row, true));
  // clients: a logo instead of the name
  if (container.classList.contains("client-row")) {
    if (logoImg) body.append(h("div", { class: "pn-field pn-row" }, h("span", { class: "pn-lbl" }, "Logo"), h("span", { class: "pn-icon wide" }, h("img", { src: logoImg.src, alt: "" })),
      h("label", { class: "pn-field" }, h("span", { class: "pn-lbl" }, "Company name (read by Google and screen readers)"), h("input", { value: logoImg.alt, oninput: (e) => { logoImg.alt = plain(e.target.value); commitList(it); } })),
      h("button", { type: "button", class: "tb-btn small", onclick: () => uploadIcon((icon) => { setLogo(it, icon, logoImg.alt); refreshPanel(); }, 400) }, "Change logo"),
      h("button", { type: "button", class: "tb-btn small", onclick: () => { it.textContent = logoImg.alt || "Client name"; commitList(it); refreshPanel(); } }, "Show the name as text instead")));
    else body.append(h("div", { class: "pn-actions" }, h("button", { type: "button", class: "tb-btn small", onclick: () => uploadIcon((icon) => { setLogo(it, icon, norm(it.textContent)); refreshPanel(); }, 400) }, "Use a logo instead of the name")));
  }
  if (!body.children.length) body.append(h("p", { class: "pn-hint" }, "Click it on the page to change it."));
  const card = h("div", { class: `pn-card${hidden ? " is-hidden" : ""}`, "data-i": i, "data-list": it.dataset.xli, "data-key": it.dataset.xli + ":" + i }, head, body);
  hoverLink(card, it); cardFor.set(it, card);
  return card;
}
function setLogo(it, icon, name) {
  it.innerHTML = "";
  const img = doc.createElement("img"); img.src = icon.src; img.alt = name || ""; if (icon.path) img.dataset.xpath = icon.path;
  it.append(img); it.removeAttribute("data-xe"); it.classList.remove("xt-editable");
  commitList(it);
}
function swapIcon(old, icon) {
  let el;
  if (icon.svg) {
    const t = doc.createElement("div"); t.innerHTML = icon.svg; el = t.querySelector("svg");
    for (const a of ["width", "height", "class", "aria-hidden"]) { const v = old.getAttribute(a); if (v != null) el.setAttribute(a, v); else el.removeAttribute(a); }
    if (!el.getAttribute("width")) { const r = old.getBoundingClientRect(); if (r.width) { el.setAttribute("width", Math.round(r.width)); el.setAttribute("height", Math.round(r.height)); } }
  } else {
    el = doc.createElement("img"); el.className = "xt-icon"; el.alt = ""; el.src = icon.src; if (icon.path) el.dataset.xpath = icon.path;
    const r = old.getBoundingClientRect(); el.width = Math.round(r.width) || 32; el.height = Math.round(r.height) || 32;
  }
  old.replaceWith(el);
}
// drag only by the ⠿ handle, so text in the cards can still be selected
function sortable(container, move) {
  let from = null;
  for (const card of $$(":scope > [data-i]", container)) {
    const handle = card.querySelector(".pn-handle"); if (!handle) continue;
    handle.addEventListener("mousedown", () => { card.draggable = true; });
    handle.addEventListener("click", (e) => e.stopPropagation());
    card.addEventListener("dragstart", (e) => { from = +card.dataset.i; card.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ""); });
    card.addEventListener("dragend", () => { card.draggable = false; card.classList.remove("dragging"); $$(".over", container).forEach((x) => x.classList.remove("over")); });
    card.addEventListener("dragover", (e) => { if (from == null) return; e.preventDefault(); card.classList.add("over"); });
    card.addEventListener("dragleave", () => card.classList.remove("over"));
    card.addEventListener("drop", (e) => { e.preventDefault(); const to = +card.dataset.i; const f = from; from = null; if (f == null || f === to) return; move(f, to); });
  }
  document.addEventListener("mouseup", () => $$(":scope > [draggable=true]", container).forEach((c) => { if (!c.classList.contains("dragging")) c.draggable = false; }));
}

// --- buttons
const STYLES = [["hi", "Main (cyan)"], ["ghost", "Outline"], ["white", "White"], ["", "Plain (the block's own look)"], ["custom", "Custom colours"]];
function readButtons(row) {
  return $$(":scope > a", row).map((a) => {
    const st = (a.className.match(/btn-(hi|ghost|white|custom)/) || [])[1] || "";
    const b = { text: tokenize(norm(a.textContent)), link: tokenize(a.getAttribute("href") || ""), style: st, arrow: !!a.querySelector("svg") };
    if (a.classList.contains("xt-hid")) b.hidden = true;
    if (st === "custom") for (const [p, v] of [["bg", "--b-bg"], ["fg", "--b-fg"], ["hbg", "--b-hbg"], ["hfg", "--b-hfg"]]) { const x = a.style.getPropertyValue(v).trim(); if (x) { b[p] = "custom"; b[p + "Custom"] = x; } }
    return b;
  });
}
function drawButtons(row, list) { row.innerHTML = list.map((b, i) => buttonHtml({ ...b, text: detokenize(b.text), link: detokenize(b.link) }, i, data.design)).join(""); }
function buttonsGroup(row, inItem) {
  const key = row.dataset.xg;
  const inside = !!outerItem(row);
  const list = !inside && (pe().buttons || {})[key] ? structuredClone(pe().buttons[key]) : readButtons(row);
  const save = () => { drawButtons(row, list); if (inside) commitList(row); else { part("buttons")[key] = structuredClone(list); touch(); } };
  const cards = h("div", { class: "pn-cards" });
  const draw = () => {
    cards.innerHTML = "";
    list.forEach((btn, i) => {
      const sel = h("select", { onchange: (e) => { btn.style = e.target.value; if (btn.style === "custom" && !btn.bg) Object.assign(btn, { bg: "navy", fg: "white", hbg: "cyan", hfg: "ink" }); save(); draw(); } }, STYLES.map(([v, l]) => h("option", { value: v }, l)));
      sel.value = btn.style || "";
      const move = (d) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; save(); draw(); };
      const body = h("div", { class: "pn-card-body" },
        h("label", { class: "pn-field" }, h("span", { class: "pn-lbl" }, "Button text"), h("input", { value: detokenize(btn.text), oninput: (e) => { btn.text = tokenize(plain(e.target.value)); save(); } })),
        h("label", { class: "pn-field" }, h("span", { class: "pn-lbl" }, "Opens (link)"), h("input", { value: detokenize(btn.link), list: "xt-links", placeholder: "#contact, vehicles.html, tel:2046545084, https://…", oninput: (e) => { btn.link = tokenize(e.target.value.trim()); save(); } })),
        h("div", { class: "pn-field pn-row" }, h("span", { class: "pn-lbl" }, "Look"), sel,
          h("label", { class: "pn-check" }, h("input", { type: "checkbox", checked: !!btn.arrow, onchange: (e) => { btn.arrow = e.target.checked; save(); } }), "Arrow →")));
      if (btn.style === "custom") {
        const c = (label, p) => colourRow(label, btn[p] || "", btn[p + "Custom"] || "", (k, hex) => { btn[p] = k; btn[p + "Custom"] = hex; save(); draw(); });
        body.append(c("Button colour", "bg"), c("Text colour", "fg"), c("Button colour when pointed at", "hbg"), c("Text colour when pointed at", "hfg"));
      }
      const card = h("div", { class: `pn-card open${btn.hidden ? " is-hidden" : ""}`, "data-i": i },
        h("div", { class: "pn-card-head" }, h("span", { class: "pn-handle", title: "Drag to move" }, "⠿"), h("b", {}, `Button ${i + 1}`), h("span", { class: "pn-sum" }, detokenize(btn.text)),
          h("span", { class: "row-tools" },
            h("button", { type: "button", title: "Move left", disabled: i === 0, onclick: () => move(-1) }, "←"),
            h("button", { type: "button", title: "Move right", disabled: i === list.length - 1, onclick: () => move(1) }, "→"),
            h("button", { type: "button", title: btn.hidden ? "Show" : "Hide", onclick: () => { btn.hidden = !btn.hidden; if (!btn.hidden) delete btn.hidden; save(); draw(); } }, btn.hidden ? "show" : "hide"),
            h("button", { type: "button", title: "Delete", onclick: () => { if (!confirm("Delete this button?")) return; list.splice(i, 1); save(); draw(); } }, "✕"))),
        body);
      const a = row.querySelector(`[data-xbtn="${i}"]`); if (a) { hoverLink(card, a); cardFor.set(a, card); }
      cards.append(card);
    });
    sortable(cards, (f, t) => { const [m] = list.splice(f, 1); list.splice(t, 0, m); save(); draw(); });
  };
  draw();
  cardFor.set(row, cards);
  return group(inItem ? "Buttons in this item" : "Buttons", cards,
    h("div", { class: "pn-actions" },
      h("button", { type: "button", class: "tb-btn small", onclick: () => { list.push({ text: "Get a free quote", link: "index.html#contact", style: list.length ? "ghost" : "hi", arrow: !list.length }); save(); draw(); } }, "+ Add a button"),
      !inside && (pe().buttons || {})[key] ? h("button", { type: "button", class: "tb-btn small", onclick: () => { delete part("buttons")[key]; touch(); render(); } }, "↺ Original buttons") : null));
}
function linkList() { return h("datalist", { id: "xt-links" }, LINKS.map((v) => h("option", { value: v }))); }

// --- single photos
function photoCard(img) {
  const k = img.dataset.xi, inside = !!outerItem(img);
  const cell = h("div", { class: "pn-pic" },
    h("img", { src: img.src, alt: "" }),
    h("div", {}, h("b", {}, imgLabel(img)), h("small", {}, img.alt || "(no description)"),
      h("div", { class: "pn-actions" },
        h("button", { type: "button", class: "tb-btn small", onclick: () => pickPhotos({ single: true }, ([id]) => { setImage(img, id); refreshPanel(); }) }, "Choose from library"),
        img.classList.contains("logo")
          ? h("button", { type: "button", class: "tb-btn small", title: "PNG with a see-through background or SVG works best", onclick: () => uploadIcon((icon) => { setLogoImage(img, icon); refreshPanel(); }, 800) }, "Upload a logo")
          : h("button", { type: "button", class: "tb-btn small", onclick: () => uploadPhotos(([id]) => { setImage(img, id); refreshPanel(); }, true) }, "Upload new"),
        !inside && k && (pe().images || {})[k] ? h("button", { type: "button", class: "tb-btn small", onclick: () => { delete part("images")[k]; touch(); render(); } }, "↺ Original") : null)));
  hoverLink(cell, img); cardFor.set(img, cell);
  return cell;
}
function setLogoImage(img, icon) {
  img.src = icon.src; if (icon.path) img.dataset.xpath = icon.path;
  img.removeAttribute("srcset");
  if (outerItem(img)) return commitList(img);
  part("images")[img.dataset.xi] = { src: icon.path || icon.src, alt: img.alt }; touch();
}
function setImage(img, id) {
  const p = data.photos.items[id]; if (!p) return;
  img.src = imgSrc(p.image); img.alt = p.alt || "";
  if (pendingImages[p.image]) img.dataset.xpath = p.image; else delete img.dataset.xpath;
  img.removeAttribute("srcset");
  const a = img.closest("a"); // photo links that open the big picture follow the new photo
  if (a && IMG_LINK.test(a.getAttribute("href") || "")) a.setAttribute("href", p.image);
  if (outerItem(img)) return commitList(img);
  part("images")[img.dataset.xi] = { photo: id }; touch();
}

// --- slider = one album from the photo library
function sliderSection(sl) {
  const slot = sl.dataset.album;
  const name = ((pe().sliders || {})[slot]) || slot, alb = data.photos.albums[name] || { ids: [] };
  const done = () => { touch(); sl = renderSlider(sl); refreshPanel(); };
  const pick = h("select", { onchange: (e) => { const v = e.target.value; if (v === slot) delete part("sliders")[slot]; else part("sliders")[slot] = v; done(); } },
    Object.entries(data.photos.albums).map(([k, a]) => h("option", { value: k }, a.label || k)));
  pick.value = name;
  const cards = h("div", { class: "pn-cards" });
  alb.ids.forEach((id, i) => {
    const p = data.photos.items[id]; if (!p) return;
    const hidden = (alb.hidden || []).includes(id);
    const card = h("div", { class: `pn-card pn-photo${hidden ? " is-hidden" : ""}`, "data-i": i, "data-key": "sl:" + id },
      h("div", { class: "pn-card-head", onclick: () => card.classList.toggle("open") },
        h("span", { class: "pn-handle", title: "Drag to move" }, "⠿"), h("img", { src: imgSrc(p.image), alt: "" }),
        h("span", { class: "pn-sum" }, (hidden ? "(hidden) " : "") + (p.title || p.kind || p.alt || id) + (p.before ? " · before/after" : "")),
        h("span", { class: "row-tools" },
          h("button", { type: "button", title: "Move left", disabled: i === 0, onclick: (e) => { e.stopPropagation(); [alb.ids[i - 1], alb.ids[i]] = [alb.ids[i], alb.ids[i - 1]]; done(); } }, "←"),
          h("button", { type: "button", title: "Move right", disabled: i === alb.ids.length - 1, onclick: (e) => { e.stopPropagation(); [alb.ids[i + 1], alb.ids[i]] = [alb.ids[i], alb.ids[i + 1]]; done(); } }, "→"),
          h("button", { type: "button", title: hidden ? "Show in this slider" : "Hide in this slider", onclick: (e) => { e.stopPropagation(); alb.hidden = hidden ? (alb.hidden || []).filter((x) => x !== id) : [...(alb.hidden || []), id]; if (!alb.hidden.length) delete alb.hidden; done(); } }, hidden ? "show" : "hide"),
          h("button", { type: "button", title: "Take out of this album (the photo stays in the library)", onclick: (e) => { e.stopPropagation(); alb.ids.splice(i, 1); done(); } }, "✕"))),
      h("div", { class: "pn-card-body" }, photoFields(p, id, () => { sl = renderSlider(sl); })));
    cards.append(card);
  });
  sortable(cards, (f, t) => { const [m] = alb.ids.splice(f, 1); alb.ids.splice(t, 0, m); done(); });
  return group("Photo slider",
    h("label", { class: "pn-field" }, h("span", { class: "pn-lbl" }, "Shows album"), pick),
    h("p", { class: "pn-hint" }, "Albums are shared: a change here (order, captions, photos) shows everywhere the album is used. All photos are in the Photos tab."),
    cards,
    h("div", { class: "pn-actions" },
      h("button", { type: "button", class: "tb-btn small", onclick: () => pickPhotos({ exclude: alb.ids }, (ids) => { alb.ids.push(...ids); data.photos.albums[name] = alb; done(); }) }, "+ Add from library"),
      h("button", { type: "button", class: "tb-btn small", onclick: () => uploadPhotos((ids) => { alb.ids.push(...ids); data.photos.albums[name] = alb; done(); }) }, "+ Upload new")));
}
function renderSlider(sl) {
  const extra = [...sl.classList].filter((c) => c !== "slider" && !/^xt-/.test(c)).join(" ");
  const html = env.render("slider.njk", { album: sl.dataset.album, label: sl.getAttribute("aria-label"), extraClass: extra, photos: data.photos, pageEdits: data.edits, page: { fileSlug: page === "home" ? "" : page }, editing: true });
  const tmp = doc.createElement("div"); tmp.innerHTML = html.trim();
  const el = tmp.firstElementChild; sl.replaceWith(el); swapPending(el);
  if (win.xtInit) win.xtInit(el.parentElement);
  return el;
}

// --- Block look tab: background, colours, spacing
function lookPane(b) {
  const bs = blockSet(b);
  const set = (ch) => { setBlock(b, ch); refreshPanel(); };
  const band = !!b.querySelector(".marquee");
  const space = (label, prop) => h("div", { class: "pn-row" }, h("small", {}, label),
    [{ key: "", en: "The block's normal spacing" }, ...data.design.spacing].map((s) => {
      const btn = h("button", { type: "button", class: `xt-tb${(bs[prop] || "") === s.key ? " on" : ""}`, onclick: () => set({ [prop]: s.key }) }, s.key || "Auto");
      tip.attach(btn, hint(s)); return btn;
    }));
  const c = (label, p, extra) => colourRow(label, bs[p] || "", bs[p + "Custom"] || "", (k, hex) => set({ [p]: k, [p + "Custom"]: hex }), extra);
  const state = bs.hidden ? "hidden" : bs.soon ? "soon" : "";
  const vis = (k, t) => h("button", { type: "button", class: `xt-tb${state === k ? " on" : ""}`, onclick: () => set({ hidden: k === "hidden", soon: k === "soon" }) }, t);
  return h("div", { class: "pn-body" },
    group("Visitors see",
      h("div", { class: "pn-actions" }, vis("", "The block"), canSoon(b) ? vis("soon", "Under construction") : null, vis("hidden", "Nothing (hidden)")),
      bs.soon && !bs.hidden ? h("label", { class: "pn-field" }, h("span", { class: "pn-lbl" }, "Note under the heading"),
        h("textarea", { rows: 3, placeholder: SOON_TEXT, oninput: (e) => setBlock(b, { soonText: e.target.value.trim() }) }, bs.soonText || "")) : null,
      h("p", { class: "pn-hint" }, "Under construction keeps the block's heading and shows a short notice with a quote button. The contents stay saved, so switching back brings everything back.")),
    group("Background",
      c("Background", "bg", [["split", "Blend", "No background of its own: the top half takes the colour of the block above, the bottom half the colour of the block below"]]),
      h("p", { class: "pn-hint" }, band ? "Blend puts the moving band on the seam between the block above and the block below (for example white above, black below)." : "Blend: the top half takes the colour of the block above, the bottom half the block below.")),
    group("Colours",
      c(band ? "Text on the band" : "Text colour", "fg"),
      c(band ? "Band colour" : "Accent colour (small labels, highlighted words, numbers)", "accent"),
      c(band ? "Stars between the words, edge line" : "Line colour (lines next to small labels)", "line"),
      h("p", { class: "pn-hint" }, "Palette colours keep the site consistent. Other… lets you pick any colour.")),
    b.classList.contains("topbar") ? group("When the page scrolls",
      h("div", { class: "pn-actions" },
        h("button", { type: "button", class: `xt-tb${bs.sticky ? "" : " on"}`, onclick: () => set({ sticky: false }) }, "Scrolls away (as now)"),
        h("button", { type: "button", class: `xt-tb${bs.sticky ? " on" : ""}`, onclick: () => set({ sticky: true }) }, "Always visible")),
      h("p", { class: "pn-hint" }, "Always visible: the blue strip stays at the top of the screen above the menu while visitors scroll.")) : null,
    group("Spacing", space("Space above", "spaceTop"), space("Space below", "spaceBottom"),
      // photo slider next to text: extra spacing can go into the photo instead of empty room
      [...b.querySelectorAll(".slider")].some((s) => s.parentElement && s.parentElement.children.length > 1) ? h("div", {},
        h("div", { class: "pn-row" }, h("small", {}, "Auto layout"),
          h("button", { type: "button", class: `xt-tb${bs.fill ? "" : " on"}`, onclick: () => set({ fill: false }) }, "Off"),
          h("button", { type: "button", class: `xt-tb${bs.fill ? " on" : ""}`, onclick: () => set({ fill: true }) }, "On")),
        bs.fill ? h("div", { class: "pn-row" }, h("small", {}, "Photo height"),
          ...[["", "Auto"], ["S", "S"], ["M", "M"], ["L", "L"], ["XL", "XL"]].map(([k, t]) => h("button", { type: "button", class: `xt-tb${(bs.grow || "") === k ? " on" : ""}`, onclick: () => set({ grow: k }) }, t))) : null,
        h("p", { class: "pn-hint" }, bs.fill
          ? "On: the photo and the text are the same height. The text stays together at the top, level with the photo, and the buttons go to the photo's bottom. Photo height makes the photo taller (Auto = as tall as the text). Space above and below still set the margins. Phones keep the normal layout."
          : "Off: the photo keeps its normal size. Turn On to make it taller and line the text up with it.")) : null),
    group("Whole block",
      h("div", { class: "pn-actions" },
        b.hasAttribute("data-xshared") ? null : h("button", { type: "button", class: "tb-btn small", onclick: () => moveBlock(b, -1) }, "Move up"),
        b.hasAttribute("data-xshared") ? null : h("button", { type: "button", class: "tb-btn small", onclick: () => moveBlock(b, 1) }, "Move down"),
        h("button", { type: "button", class: "tb-btn small", onclick: () => set({ bg: "", bgCustom: "", fg: "", fgCustom: "", accent: "", accentCustom: "", line: "", lineCustom: "", spaceTop: "", spaceBottom: "", fill: false, grow: "" }) }, "↺ Original look"))));
}

// ---------- icons ----------
function cleanSvg(text) {
  const d = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = d.querySelector("svg"); if (!svg) return null;
  svg.querySelectorAll("script, foreignObject, iframe, image, a, use[href^='http'], style").forEach((x) => x.remove());
  for (const n of [svg, ...svg.querySelectorAll("*")]) for (const a of [...n.attributes]) if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) n.removeAttribute(a.name);
  svg.removeAttribute("id");
  if (!svg.getAttribute("viewBox") && svg.getAttribute("width")) svg.setAttribute("viewBox", `0 0 ${parseFloat(svg.getAttribute("width"))} ${parseFloat(svg.getAttribute("height"))}`);
  return new XMLSerializer().serializeToString(svg).replace(/ xmlns:xlink="[^"]*"/, "");
}
// SVG stays as drawing (takes the text colour); PNG/JPG is shrunk and uploaded with Publish
function uploadIcon(done, max = 160) {
  const input = h("input", { type: "file", accept: ".svg,image/svg+xml,image/png,image/jpeg,image/webp" });
  input.addEventListener("change", async () => {
    const file = input.files[0]; if (!file) return;
    try {
      if (/svg/.test(file.type) || /\.svg$/i.test(file.name)) {
        const svg = cleanSvg(await file.text()); if (!svg) throw new Error();
        if (max > 200) { // logos: keep as a file
          const path = `images/uploads/${slug(file.name.replace(/\.[^.]+$/, "")) || "logo"}-${Date.now().toString(36)}.svg`;
          pendingImages[path] = "data:image/svg+xml;base64," + toB64(svg);
          return done({ src: pendingImages[path], path });
        }
        return done({ svg });
      }
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, max * 2 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      const path = `images/uploads/${slug(file.name.replace(/\.[^.]+$/, "")) || "icon"}-${Date.now().toString(36)}.png`;
      pendingImages[path] = c.toDataURL("image/png");
      done({ src: pendingImages[path], path });
    } catch { alert(`${file.name} can't be used.`); }
  });
  input.click();
}
function pickIcon(done) {
  const seen = new Set(), icons = [];
  for (const s of $$("main svg", doc)) {
    if (s.closest(".btn, .sl-arrow, .cmp, .xt-ui") || s.parentElement.closest("svg")) continue;
    const c = s.cloneNode(true); c.removeAttribute("class"); c.removeAttribute("width"); c.removeAttribute("height");
    const html = c.outerHTML; if (seen.has(html) || html.length > 6000) continue; seen.add(html); icons.push(html);
  }
  const dlg = $("#dlg2"); dlg.innerHTML = "";
  dlg.append(h("div", { class: "dlg-box" },
    h("div", { class: "dlg-head" }, h("h2", {}, "Choose an icon"), h("button", { type: "button", class: "tb-btn", onclick: () => dlg.close() }, "Cancel")),
    h("div", { class: "icon-pick" }, icons.map((svg) => h("button", { type: "button", class: "pick", html: svg, onclick: () => { dlg.close(); done(svg); } })))));
  dlg.showModal();
}

// ---------- photo library ----------
// a photo's details; also its "before" photo, replacing the picture, deleting it
function photoFields(p, id, after) {
  const upd = (prop) => (e) => { p[prop] = plain(e.target.value); touch(); after && after(); };
  const before = p.before && data.photos.items[p.before];
  return h("div", { class: "ph-fields" },
    h("label", {}, h("small", {}, "Customer / project"), h("input", { value: p.title || "", oninput: upd("title") })),
    h("label", {}, h("small", {}, "What we did"), h("input", { value: p.kind || "", oninput: upd("kind") })),
    h("label", { class: "wide" }, h("small", {}, "Description (for Google and blind visitors)"), h("input", { value: p.alt || "", placeholder: "One plain sentence, e.g. White Ford Transit van with a full King's Services wrap", oninput: upd("alt") })),
    h("div", { class: "wide ph-before" }, h("small", {}, "Before photo"),
      before ? h("img", { src: imgSrc(before.image), alt: "" }) : h("span", { class: "pn-hint" }, "none: the photo shows on its own"),
      h("button", { type: "button", class: "tb-btn small", title: "Pick the same job before the work. Sliders then show the photo split in half: before on the left, after on the right.", onclick: () => pickPhotos({ single: true, exclude: [id], title: "Choose the BEFORE photo" }, ([b]) => { p.before = b; touch(); after && after(); redrawPhotoViews(); }) }, before ? "Change" : "Add a before photo"),
      before ? h("button", { type: "button", class: "tb-btn small", onclick: () => { delete p.before; touch(); after && after(); redrawPhotoViews(); } }, "Remove") : null),
    h("div", { class: "wide pn-actions" },
      h("button", { type: "button", class: "tb-btn small", title: "Upload a new picture for this photo. Its texts and albums stay, and every page that uses it shows the new picture.", onclick: () => uploadPhotos(([nid]) => { const np = data.photos.items[nid]; p.image = np.image; delete data.photos.items[nid]; touch(); after && after(); redrawPhotoViews(); }, true) }, "Replace the picture"),
      h("button", { type: "button", class: "tb-btn small danger", onclick: () => deletePhoto(id) }, "Delete photo")));
}
function photoUses(id) {
  const uses = [];
  for (const [k, a] of Object.entries(data.photos.albums)) if (a.ids.includes(id)) uses.push(`album “${a.label || k}”`);
  for (const [pk, pg] of Object.entries(data.edits.pages || {})) for (const o of Object.values(pg.images || {})) if (o.photo === id) uses.push(`a photo on the ${(PAGES.find((x) => x[0] === pk) || [, , pk])[2]} page`);
  for (const [oid, o] of Object.entries(data.photos.items)) if (o.before === id) uses.push(`the before photo of “${o.title || oid}”`);
  return uses;
}
function deletePhoto(id) {
  const p = data.photos.items[id]; if (!p) return;
  const uses = photoUses(id);
  if (!confirm(`Delete this photo from the library?${uses.length ? "\n\nIt is used in: " + uses.join(", ") + ".\nIt will be taken out of those places." : ""}\n\nYou can bring it back with Undo (Ctrl+Z) until you leave the editor.`)) return;
  for (const a of Object.values(data.photos.albums)) { a.ids = a.ids.filter((x) => x !== id); if (a.hidden) a.hidden = a.hidden.filter((x) => x !== id); }
  for (const pg of Object.values(data.edits.pages || {})) for (const [k, o] of Object.entries(pg.images || {})) if (o.photo === id) delete pg.images[k];
  for (const o of Object.values(data.photos.items)) if (o.before === id) delete o.before;
  delete data.photos.items[id];
  touch(); redrawPhotoViews(); if ($("#v-photos").hidden) render();
  toast("Photo deleted. Publish to save it.");
}
function redrawPhotoViews() { if (!$("#v-photos").hidden) drawLibrarySoon(0); else if (panelBlock) { $$(".slider[data-album]", doc).forEach(renderSlider); refreshPanel(); } }

const FILTERS = [["", "All photos"], ["#none", "Not in any album"], ["#nodesc", "Missing a description"], ["#ba", "With a before photo"]];
function matches(id, p, q, filter) {
  if (filter === "#none" && Object.values(data.photos.albums).some((a) => a.ids.includes(id))) return false;
  if (filter === "#nodesc" && p.alt) return false;
  if (filter === "#ba" && !p.before) return false;
  if (filter && !filter.startsWith("#") && !(data.photos.albums[filter] || { ids: [] }).ids.includes(id)) return false;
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
  const album = libState.filter && !libState.filter.startsWith("#") ? data.photos.albums[libState.filter] : null;
  for (const id of ids.slice(0, libState.shown)) {
    const p = data.photos.items[id];
    const i = album ? album.ids.indexOf(id) : -1;
    grid.append(h("div", { class: "lib-card" },
      h("a", { href: imgSrc(p.image), target: "_blank", rel: "noopener", class: `lib-img${p.before ? " has-before" : ""}` },
        p.before && data.photos.items[p.before] ? h("img", { class: "lib-before", src: imgSrc(data.photos.items[p.before].image), alt: "", loading: "lazy" }) : null,
        h("img", { src: imgSrc(p.image), alt: "", loading: "lazy" }),
        p.before ? h("span", { class: "lib-ba" }, "Before | After") : null),
      album ? h("div", { class: "row-tools lib-order" }, h("small", {}, `In “${album.label}”: #${i + 1}`),
        h("button", { type: "button", title: "Earlier in this album", disabled: i === 0, onclick: () => { [album.ids[i - 1], album.ids[i]] = [album.ids[i], album.ids[i - 1]]; touch(); drawLibrarySoon(0); } }, "←"),
        h("button", { type: "button", title: "Later in this album", disabled: i === album.ids.length - 1, onclick: () => { [album.ids[i + 1], album.ids[i]] = [album.ids[i], album.ids[i + 1]]; touch(); drawLibrarySoon(0); } }, "→")) : null,
      photoFields(p, id),
      h("div", { class: "chips" }, h("small", {}, "Albums:"), Object.entries(data.photos.albums).map(([k, a]) => {
        const on = a.ids.includes(id);
        return h("button", { type: "button", class: `chip${on ? " on" : ""}`, title: on ? "In this album: click to take it out" : "Click to add to this album", onclick: (e) => { if (on) a.ids.splice(a.ids.indexOf(id), 1); else a.ids.push(id); touch(); e.currentTarget.classList.toggle("on"); drawLibrarySoon(); } }, a.label || k);
      }))));
  }
  const albums = h("div", { class: "lib-albums" }, h("b", {}, "Albums"), " ",
    Object.entries(data.photos.albums).map(([k, a]) => h("span", { class: "alb" },
      h("input", { value: a.label || k, title: "Album name (you can rename it)", oninput: (e) => { a.label = plain(e.target.value) || k; touch(); } }),
      h("small", {}, ` ${a.ids.length}`),
      h("button", { type: "button", class: "alb-x", title: "Delete this album (its photos stay in the library)", onclick: () => deleteAlbum(k) }, "✕"))),
    h("button", { type: "button", class: "tb-btn small", onclick: () => { const name = prompt("Name of the new album (e.g. Ford trucks)"); if (!name) return; let k = slug(name) || "album"; while (data.photos.albums[k]) k += "-2"; data.photos.albums[k] = { label: plain(name), ids: [] }; touch(); drawLibrary(); } }, "+ New album"));
  v.append(h("div", { class: "lib-top" },
    h("div", { class: "lib-head" }, h("h1", {}, "Photo library"), h("span", { class: "dlg-hint" }, `${ids.length} of ${Object.keys(data.photos.items).length} photos`),
      ...filterBar(libState, () => { libState.shown = 60; drawLibrary(); }),
      h("button", { type: "button", class: "tb-btn tb-primary", onclick: () => uploadPhotos((nids) => { if (album) album.ids.push(...nids); else { libState.filter = ""; libState.q = ""; } drawLibrary(); }) }, album ? `+ Upload into “${album.label}”` : "+ Upload photos")),
    h("p", { class: "dlg-hint" }, "Each photo's customer, kind of work and description show wherever the photo is used. Albums feed the photo sliders on the pages. Pick an album in the list above to put its photos in order. A photo with a before photo shows split in half: before | after."),
    albums), grid);
  if (ids.length > libState.shown) v.append(h("button", { type: "button", class: "tb-btn lib-more", onclick: () => { libState.shown += 60; drawLibrary(); } }, `Show more (${ids.length - libState.shown} left)`));
}
function deleteAlbum(k) {
  const used = [];
  for (const sl of new Set(Object.values(data.edits.pages || {}).flatMap((pg) => Object.values(pg.sliders || {})))) if (sl === k) used.push("a slider that was switched to it");
  if (["home", "vehicles", "exteriors", "interiors", "printing", "lawn-signs", "goalie-mask-wraps", "flatbed-printing", "installation", "company-decals", "paint-protection-film", "tractor-trailer-stripes"].includes(k)) used.push("the photo slider of a page (it would show no photos)");
  if (!confirm(`Delete the album “${data.photos.albums[k].label || k}”? Its photos stay in the library.${used.length ? "\n\nCareful: it is used by " + used.join(" and ") + "." : ""}`)) return;
  delete data.photos.albums[k];
  for (const pg of Object.values(data.edits.pages || {})) for (const [s, v] of Object.entries(pg.sliders || {})) if (v === k) delete pg.sliders[s];
  if (libState.filter === k) libState.filter = "";
  touch(); drawLibrary();
}
let soon; function drawLibrarySoon(ms = 400) { clearTimeout(soon); soon = setTimeout(() => { const y = $("#v-photos").scrollTop; drawLibrary(); $("#v-photos").scrollTop = y; }, ms); }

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
      } }, h("img", { src: imgSrc(p.image), alt: "", loading: "lazy" }), h("span", {}, (p.before ? "◧ " : "") + (p.title || p.kind || ""))));
    }
    if (ids.length > st.shown) grid.append(h("button", { type: "button", class: "tb-btn", onclick: () => { st.shown += 80; draw(); } }, "Show more"));
  };
  dlg.innerHTML = "";
  dlg.append(h("div", { class: "dlg-box" },
    h("div", { class: "dlg-head" }, h("h2", {}, opts.title || (opts.single ? "Choose a photo" : "Add photos")), h("div", { class: "dlg-actions" },
      h("button", { type: "button", class: "tb-btn", onclick: () => uploadPhotos((ids) => { dlg.close(); done(opts.single ? ids.slice(0, 1) : ids); }, opts.single) }, "Upload new"),
      h("button", { type: "button", class: "tb-btn", onclick: () => dlg.close() }, "Cancel"), ok)),
    h("div", { class: "lib-head" }, ...filterBar(st, draw)), grid));
  draw(); dlg.showModal();
}

// new photos: shrunk in the browser (longest side 1600 px, JPEG), added to the library, uploaded on Publish
function uploadPhotos(done, single) {
  const input = h("input", { type: "file", accept: "image/*", multiple: !single });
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
    toast(ids.length ? `${ids.length} photo${ids.length === 1 ? "" : "s"} ready. Fill in the customer and description, then Publish.` : "");
    touch(); if (ids.length) done(ids);
  });
  input.click();
}

function toast(msg, ms = 6000) {
  const el = $("#toast"); clearTimeout(toast.t);
  if (!msg) { el.hidden = true; return; }
  el.textContent = msg; el.hidden = false; toast.t = setTimeout(() => { el.hidden = true; }, ms);
}

// ---------- views, sign-in, start ----------
function show(view) {
  $$(".tab[data-view]").forEach((t) => t.classList.toggle("on", t.dataset.view === view));
  $("#v-pages").hidden = view !== "pages"; $("#v-photos").hidden = view !== "photos";
  $("#page-pick").hidden = view !== "pages";
  if (view === "photos") drawLibrary(); else render();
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
  who.title = u.email || "";
  who.append(h("span", {}, u.email || ""), " ", h("button", { type: "button", class: "tb-link", onclick: () => { if (changeCount() && !confirm("You have unpublished changes. Sign out anyway?")) return; localStorage.removeItem(USER_KEY); location.reload(); } }, "Sign out"));
}
$("#page").append(...PAGES.map(([k, , label]) => h("option", { value: k }, label)));
$("#page").addEventListener("change", (e) => { stopText(); closePanel(); page = e.target.value; history.replaceState(null, "", "?page=" + page); $("#loading").hidden = false; render(); });
$("#publish").addEventListener("click", publish);
$("#undo").addEventListener("click", () => undoRedo(-1));
$("#redo").addEventListener("click", () => undoRedo(1));
window.addEventListener("beforeunload", (e) => { if (data.edits && changeCount()) { e.preventDefault(); e.returnValue = "You have unpublished changes."; } });

async function start() {
  $("#loading").hidden = false;
  try {
    await loadConfig();
    if (!LOCAL) await accessToken();
    showUser();
    await loadData();
    tokens = await (await fetch("/admin/raw/tokens.json", { cache: "no-store" })).json();
  } catch (e) {
    if (e.login) return showLogin();
    $("#loading").textContent = "Could not load the site data. " + e.message; return;
  }
  env = new nunjucks.Environment(new nunjucks.WebLoader("/admin/edit/tpl", { async: false, useCache: false }), { autoescape: false });
  hist = [snap()]; hpos = 0;
  updateStatus();
  const want = new URLSearchParams(location.search).get("page");
  page = PAGES.some((p) => p[0] === want) ? want : "home";
  if (location.hash === "#photos") show("photos"); else render();
}
start();
