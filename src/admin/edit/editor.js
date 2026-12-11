/* Xtreme Sign & Grafix — visual editor (/admin/edit/).
   Shows the real page in a frame. Each editable block (data-block="…") gets a tool bar:
   Content (all texts, buttons and photos in one window), Spacing, Hide. Texts are edited by
   clicking them on the page; a small bar offers size, colour and accent styles from design.json.
   Blocks are drawn with the same Nunjucks templates as the build (copied to /admin/edit/tpl/).
   Saving: on localhost through decap-server (files on this computer); online through DecapBridge
   (same login as the classic admin) as one commit on GitHub, which the host then publishes. */
(() => {
"use strict";

// ---------- small helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
  return el;
};
const clone = (o) => JSON.parse(JSON.stringify(o));
const plain = (s) => String(s ?? "").replace(/[<>]/g, "").trim();
const toB64 = (str) => { const b = new TextEncoder().encode(str); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

// ---------- language ----------
let LANG = localStorage.getItem("xtLang") || "en";
const T = {
  en: {
    title: "Visual editor", page: "Page", morePages: "More pages coming soon", publish: "Publish", viewSite: "View site",
    classic: "Classic admin", loading: "Loading…", signIn: "Sign in", signInNote: "Same email and password as the admin panel.",
    email: "Email", password: "Password", signInClassic: "Or sign in through the classic admin, then come back to this page.",
    signOut: "Sign out", saved: "All changes published", unsaved: (n) => `${n} unpublished change${n === 1 ? "" : "s"}`,
    publishing: "Publishing…", published: "Published. The site updates in about 2 minutes.",
    savedLocal: "Saved into the files on this computer. To put it online, run UPDATE PREVIEW ONLINE.cmd.",
    content: "Content", spacing: "Spacing", hide: "Hide", show: "Show", hiddenBlock: "Hidden block: visitors don't see it",
    up: "Move up", down: "Move down", del: "Delete", add: "Add", done: "Done", cancel: "Cancel",
    size: "Size", color: "Colour", auto: "Auto", autoSize: "Block's normal size", autoColor: "Block's normal colour",
    other: "Other…", bold: "Bold", accent: "Accent colour (selected words)", outline: "Outline letters (selected words)",
    clear: "Remove styling from the selected words", hideField: "Hide this text", showField: "Show this text",
    customTitle: "Use a colour outside the palette?", useReady: "Pick a ready colour", chooseAnyway: "Choose anyway",
    spaceTop: "Space above", spaceBottom: "Space below", spaceAuto: "Block's normal spacing",
    texts: "Texts", buttons: "Buttons", photos: "Project photos", addButton: "Add button", addPhoto: "Add photo",
    btnText: "Button text", btnLink: "Opens", btnStyle: "Style", primary: "Main button (cyan)", secondary: "Outline button",
    replace: "Replace photo", client: "Customer / project", kind: "What we did", alt: "Describe the photo (for Google and blind visitors)",
    altHint: "One plain sentence, e.g. \"White Ford Transit van with a full King's Services wrap\".",
    formatHint: "Accent and outline styles: click the text on the page and select words.",
    hidden: "hidden", confirmDel: "Delete this?", leave: "You have unpublished changes. Leave anyway?",
    conflict: (f) => `Someone else changed ${f} after you opened the editor. Publish anyway and overwrite their change?`,
    errLoad: "Could not load the page data.", errSave: "Publishing failed: ", errLogin: "Sign-in failed. Check the email and password.",
    linkHint: "A page (e.g. vehicles), a section on this page (#contact) or a full address (https://…).",
    blockNames: { hero: "Top block (title, buttons, photos)" },
    fields: { brand: "Company name line", eyebrow: "Small label above the title", title: "Main title", lede: "Intro text" },
    working: "Preparing photo…", photoErr: "This file can't be used as a photo.",
  },
  ru: {
    title: "Визуальный редактор", page: "Страница", morePages: "Другие страницы скоро", publish: "Опубликовать", viewSite: "Открыть сайт",
    classic: "Обычная админка", loading: "Загрузка…", signIn: "Войти", signInNote: "Те же email и пароль, что в админке.",
    email: "Email", password: "Пароль", signInClassic: "Или войдите через обычную админку и вернитесь на эту страницу.",
    signOut: "Выйти", saved: "Всё опубликовано", unsaved: (n) => `Неопубликованных изменений: ${n}`,
    publishing: "Публикую…", published: "Опубликовано. Сайт обновится примерно через 2 минуты.",
    savedLocal: "Сохранено в файлы на этом компьютере. Чтобы выложить онлайн, запустите UPDATE PREVIEW ONLINE.cmd.",
    content: "Контент", spacing: "Отступы", hide: "Скрыть", show: "Показать", hiddenBlock: "Скрытый блок: посетители его не видят",
    up: "Выше", down: "Ниже", del: "Удалить", add: "Добавить", done: "Готово", cancel: "Отмена",
    size: "Размер", color: "Цвет", auto: "Авто", autoSize: "Обычный размер для этого блока", autoColor: "Обычный цвет для этого блока",
    other: "Другой…", bold: "Жирный", accent: "Акцентный цвет (выделенные слова)", outline: "Контурные буквы (выделенные слова)",
    clear: "Убрать оформление с выделенных слов", hideField: "Скрыть этот текст", showField: "Показать этот текст",
    customTitle: "Взять цвет не из палитры?", useReady: "Выбрать готовый цвет", chooseAnyway: "Всё равно выбрать",
    spaceTop: "Отступ сверху", spaceBottom: "Отступ снизу", spaceAuto: "Обычный отступ этого блока",
    texts: "Тексты", buttons: "Кнопки", photos: "Фото проектов", addButton: "Добавить кнопку", addPhoto: "Добавить фото",
    btnText: "Текст кнопки", btnLink: "Куда ведёт", btnStyle: "Вид", primary: "Главная кнопка (голубая)", secondary: "Кнопка-контур",
    replace: "Заменить фото", client: "Клиент / проект", kind: "Что сделали", alt: "Описание фото (для Google и незрячих посетителей)",
    altHint: "Одно простое предложение, например «White Ford Transit van with a full King's Services wrap».",
    formatHint: "Акцентный цвет и контур: щёлкните по тексту на странице и выделите слова.",
    hidden: "скрыто", confirmDel: "Удалить?", leave: "Есть неопубликованные изменения. Всё равно уйти?",
    conflict: (f) => `Кто-то изменил ${f} после того, как вы открыли редактор. Всё равно опубликовать и перезаписать?`,
    errLoad: "Не удалось загрузить данные страницы.", errSave: "Не удалось опубликовать: ", errLogin: "Не получилось войти. Проверьте email и пароль.",
    linkHint: "Страница (например, vehicles), раздел на этой странице (#contact) или полный адрес (https://…).",
    blockNames: { hero: "Первый блок (заголовок, кнопки, фото)" },
    fields: { brand: "Строка с названием компании", eyebrow: "Маленькая надпись над заголовком", title: "Главный заголовок", lede: "Вводный текст" },
    working: "Готовлю фото…", photoErr: "Этот файл не подходит как фото.",
  },
};
const t = (k, ...a) => { const v = T[LANG][k] ?? T.en[k] ?? k; return typeof v === "function" ? v(...a) : v; };
const hint = (o) => (o && (o[LANG] || o.en)) || "";
function applyLang() {
  document.documentElement.lang = LANG;
  $$("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  $("#lang").textContent = LANG === "en" ? "RU" : "EN";
  updateStatus();
}

// ---------- backend: local files (decap-server) or DecapBridge -> GitHub ----------
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const LOCAL_API = `${location.protocol}//${location.hostname}:8081/api/v1`;
const cfg = { identity: "", gateway: "", branch: "main" };
const USER_KEY = "gotrue.user"; // same place the classic admin keeps its login, so one sign-in serves both

async function loadConfig() {
  const y = await (await fetch("/admin/config.yml", { cache: "no-store" })).text();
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
async function accessToken() {
  const u = storedUser();
  if (!u || !u.token) throw Object.assign(new Error("login"), { login: true });
  if (!u.token.expires_at || u.token.expires_at < Date.now() + 60000) {
    try { u.token = await tokenRequest({ grant_type: "refresh_token", refresh_token: u.token.refresh_token }); }
    catch { localStorage.removeItem(USER_KEY); throw Object.assign(new Error("login"), { login: true }); }
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  }
  return u.token.access_token;
}
async function gh(path, opts = {}) {
  const r = await fetch(`${cfg.gateway}/github${path}`, { ...opts, headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", ...(opts.headers || {}) } });
  if (r.status === 401) { localStorage.removeItem(USER_KEY); throw Object.assign(new Error("login"), { login: true }); }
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
  // files: [{ path, text } | { path, base64 }]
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
const FILES = { home: "src/_data/home.json", sliders: "src/_data/sliders.json", design: "src/_data/design.json", site: "src/_data/site.json" };
const data = {}, loaded = {}, sha = {};
const pendingImages = {}; // "images/uploads/x.jpg" -> data: URL (shown until published)
const changedFiles = () => Object.keys(FILES).filter((k) => k !== "design" && JSON.stringify(data[k]) !== loaded[k]).concat(Object.keys(pendingImages).length ? ["photos"] : []);
const changeCount = () => changedFiles().filter((k) => k !== "photos").length + Object.keys(pendingImages).length;

async function loadData() {
  for (const [k, p] of Object.entries(FILES)) {
    const f = await readFile(p);
    data[k] = JSON.parse(f.text); loaded[k] = JSON.stringify(data[k]); sha[k] = f.sha;
  }
}

function updateStatus(msg) {
  const st = $("#status"), n = data.home ? changeCount() : 0;
  st.textContent = msg || (n ? t("unsaved", n) : (data.home ? t("saved") : ""));
  st.classList.toggle("dirty", !!n && !msg);
  $("#publish").disabled = !n;
}
const changed = () => updateStatus();

async function publish() {
  const btn = $("#publish"); btn.disabled = true; updateStatus(t("publishing"));
  try {
    const keys = Object.keys(FILES).filter((k) => k !== "design" && JSON.stringify(data[k]) !== loaded[k]);
    if (!LOCAL) for (const k of keys) {
      const now = await gh(`/contents/${FILES[k]}?ref=${encodeURIComponent(cfg.branch)}`);
      if (sha[k] && now.sha !== sha[k] && !confirm(t("conflict", FILES[k]))) { updateStatus(); return; }
    }
    // only photos that are still used get uploaded
    const all = JSON.stringify(data);
    const files = keys.map((k) => ({ path: FILES[k], text: JSON.stringify(data[k], null, 2) + "\n" }));
    for (const [p, url] of Object.entries(pendingImages)) if (all.includes(p)) files.push({ path: "src/" + p, base64: url.split(",")[1] });
    if (!files.length) { updateStatus(); return; }
    await writeFiles(files, "Update home page (visual editor)");
    for (const k of keys) loaded[k] = JSON.stringify(data[k]);
    if (!LOCAL) for (const k of keys) sha[k] = (await gh(`/contents/${FILES[k]}?ref=${encodeURIComponent(cfg.branch)}`)).sha;
    for (const p of Object.keys(pendingImages)) delete pendingImages[p];
    updateStatus(); toast(LOCAL ? t("savedLocal") : t("published"));
  } catch (e) {
    if (e.login) return showLogin();
    updateStatus(); alert(t("errSave") + e.message);
  }
}

// ---------- preview frame ----------
const frame = $("#frame");
let doc, win, env;
const BLOCKS = { hero: { file: "home", key: "hero", fields: { brand: "t", eyebrow: "t", title: "h", lede: "t" }, buttons: "buttons", photos: (b) => data.sliders[b.slider || "home"] } };

function setupFrame() {
  doc = frame.contentDocument; win = frame.contentWindow;
  if (!doc || !doc.body) return;
  doc.head.append(h("link", { rel: "stylesheet", href: "/admin/edit/frame.css" }));
  doc.documentElement.classList.add("xt-editing");
  // links and forms inside the preview don't navigate while editing
  doc.addEventListener("click", (e) => {
    if (e.target.closest(".xt-ui")) return;
    if (e.target.closest(".sl-arrow, .sl-dots button")) return;
    const a = e.target.closest("a, button[type=submit]");
    if (a) { e.preventDefault(); e.stopPropagation(); }
    const btn = e.target.closest("[data-btn]"), slide = e.target.closest("[data-slide]"), blk = e.target.closest("[data-block]");
    if (blk && btn) openContent(blk.dataset.block, "buttons");
    else if (blk && slide) openContent(blk.dataset.block, "photos", +slide.dataset.slide);
  }, true);
  doc.addEventListener("submit", (e) => e.preventDefault(), true);
  for (const id of Object.keys(BLOCKS)) renderBlock(id);
  $("#loading").hidden = true;
}

function blockData(id) { const B = BLOCKS[id]; return data[B.file][B.key]; }
function renderBlock(id) {
  const old = doc.querySelector(`[data-block="${id}"]`);
  if (!old) return;
  let html = env.render(`blocks/${id}.njk`, { home: data.home, sliders: data.sliders, site: data.site, editing: true });
  for (const [p, url] of Object.entries(pendingImages)) html = html.split(`"${p}"`).join(`"${url}"`);
  const tmp = doc.createElement("div"); tmp.innerHTML = html.trim();
  const el = tmp.firstElementChild; old.replaceWith(el);
  if (win.xtInit) win.xtInit(el);
  decorate(el, id);
}

// ---------- block tool bar ----------
const ICON = {
  gear: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  space: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4M3 12h4M17 12h4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.9 17.9A10.8 10.8 0 0 1 12 19C5 19 1 12 1 12a19.8 19.8 0 0 1 5.1-5.9M9.9 4.2A9.6 9.6 0 0 1 12 4c7 0 11 7 11 7a19.6 19.6 0 0 1-2.2 3.2M1 1l22 22"/></svg>',
};
function decorate(el, id) {
  const b = blockData(id);
  const bar = h("div", { class: "xt-ui xt-blockbar" },
    h("span", { class: "xt-bname" }, t("blockNames")[id] || id),
    h("button", { type: "button", title: t("content"), html: ICON.gear + `<span>${t("content")}</span>`, onclick: () => openContent(id) }),
    h("button", { type: "button", title: t("spacing"), html: ICON.space + `<span>${t("spacing")}</span>`, onclick: (e) => openSpacing(id, e.currentTarget) }),
    h("button", { type: "button", title: b.hidden ? t("show") : t("hide"), html: (b.hidden ? ICON.eye : ICON.eyeOff) + `<span>${b.hidden ? t("show") : t("hide")}</span>`, onclick: () => { b.hidden = !b.hidden; changed(); renderBlock(id); } }),
  );
  el.prepend(bar);
  if (b.hidden) el.prepend(h("div", { class: "xt-ui xt-hiddenbanner" }, t("hiddenBlock")));
  const kinds = BLOCKS[id].fields;
  $$("[data-f]", el).forEach((f) => {
    if (!kinds[f.dataset.f]) return;
    f.classList.add("xt-editable");
    f.addEventListener("click", (e) => { if (f.isContentEditable) return; e.preventDefault(); e.stopPropagation(); startText(id, f); });
  });
}

// ---------- editing text on the page ----------
const ALLOWED = { B: [], STRONG: [], I: [], EM: [], BR: [], SPAN: ["class"] };
function sanitize(html) {
  const box = document.createElement("div"); box.innerHTML = html;
  const walk = (node) => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType === 3) continue;
      if (c.nodeType !== 1) { c.remove(); continue; }
      walk(c);
      if (!(c.tagName in ALLOWED) || (c.tagName === "SPAN" && !/^(hl|outline)$/.test(c.className))) { c.replaceWith(...c.childNodes); continue; }
      for (const a of [...c.attributes]) if (!ALLOWED[c.tagName].includes(a.name)) c.removeAttribute(a.name);
      if (c.tagName !== "BR" && !c.textContent) c.remove();
    }
  };
  walk(box);
  return box.innerHTML.replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
let editing = null; // { id, el, key, kind }
let tbar = null;
function startText(id, el) {
  stopText();
  const key = el.dataset.f, kind = BLOCKS[id].fields[key];
  editing = { id, el, key, kind };
  el.contentEditable = "true"; el.spellcheck = true; el.classList.add("xt-active"); el.focus();
  el.addEventListener("input", onInput);
  el.addEventListener("keydown", onKey);
  el.addEventListener("paste", onPaste);
  showTextBar();
}
function field() { return editing && blockData(editing.id)[editing.key]; }
function onInput() { const f = field(); if (!f) return; f.html = sanitize(editing.el.innerHTML); changed(); }
function onKey(e) {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); stopText(); }
  if (e.key === "Escape") stopText();
}
function onPaste(e) { e.preventDefault(); doc.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); }
function stopText() {
  if (!editing) return;
  const { el } = editing;
  el.contentEditable = "false"; el.classList.remove("xt-active");
  el.removeEventListener("input", onInput); el.removeEventListener("keydown", onKey); el.removeEventListener("paste", onPaste);
  const f = field(); if (f) { f.html = sanitize(el.innerHTML); el.innerHTML = f.html; }
  editing = null; tbar?.remove(); tbar = null; tip.hide(); changed();
}
// click outside the text and its bar ends editing
document.addEventListener("mousedown", () => stopText());
function frameOutsideClick(e) { if (editing && !editing.el.contains(e.target) && !e.target.closest(".xt-textbar")) stopText(); }

function applyClasses(el, f, kind) {
  [...el.classList].forEach((c) => { if (/^(fs-|c-)/.test(c)) el.classList.remove(c); });
  if (f.size) el.classList.add(`fs-${kind}-${f.size.toLowerCase()}`);
  if (f.color) el.classList.add(`c-${f.color}`);
  el.style.color = f.color === "custom" && f.custom ? f.custom : "";
}
function wrapSelection(cls) {
  const sel = win.getSelection(); if (!sel.rangeCount || sel.isCollapsed) return;
  const r = sel.getRangeAt(0); if (!editing.el.contains(r.commonAncestorContainer)) return;
  const span = doc.createElement("span"); span.className = cls;
  span.append(r.extractContents()); r.insertNode(span);
  $$("span.hl, span.outline", span).forEach((s) => s.replaceWith(...s.childNodes));
  onInput();
}
function clearSelection() {
  const sel = win.getSelection(); if (!sel.rangeCount || sel.isCollapsed) return;
  const r = sel.getRangeAt(0); if (!editing.el.contains(r.commonAncestorContainer)) return;
  // selection inside one accent/outline span: remove that styling; otherwise strip styling from the selected words
  const anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
  const span = anc.closest("span.hl, span.outline, b, strong");
  if (span && editing.el.contains(span) && span !== editing.el) span.replaceWith(...span.childNodes);
  else { const text = r.toString(); r.deleteContents(); r.insertNode(doc.createTextNode(text)); }
  onInput(); const f = field(); editing.el.innerHTML = f.html;
}
function showTextBar() {
  tbar?.remove();
  const { el, kind } = editing, f = field();
  const sizes = data.design.sizes[kind === "h" ? "heading" : "text"];
  const mk = (label, title, on, active, cls = "") => {
    const b = h("button", { type: "button", class: `xt-tb${active ? " on" : ""} ${cls}`, "aria-label": title, onmousedown: (e) => e.preventDefault(), onclick: on }, label);
    tip.attach(b, title); return b;
  };
  const refresh = () => { applyClasses(el, f, kind); changed(); if (editing) showTextBar(); };
  const sizeBtns = [mk(t("auto"), t("autoSize"), () => { f.size = ""; refresh(); }, !f.size)]
    .concat(sizes.map((s) => mk(s.key, `${s.key} · ${s.px} px — ${hint(s)}`, () => { f.size = s.key; refresh(); }, f.size === s.key)));
  const sw = (c) => { const b = mk("", hint(c), () => { f.color = c.key; f.custom = ""; refresh(); }, f.color === c.key, "xt-sw"); b.style.background = c.hex; return b; };
  const colorBtns = [mk(t("auto"), t("autoColor"), () => { f.color = ""; f.custom = ""; refresh(); }, !f.color)]
    .concat(data.design.colors.map(sw))
    .concat(mk(f.color === "custom" ? "●" : t("other"), t("other"), () => customColor((hex) => { f.color = "custom"; f.custom = hex; refresh(); }), f.color === "custom", "xt-other"));
  if (f.color === "custom") colorBtns[colorBtns.length - 1].style.color = f.custom;
  const fmt = [
    mk(h("b", {}, "B"), t("bold"), () => { doc.execCommand("bold"); onInput(); }),
    mk(h("span", { class: "xt-hl" }, "A"), t("accent"), () => wrapSelection("hl")),
    mk(h("span", { class: "xt-ol" }, "A"), t("outline"), () => wrapSelection("outline")),
    mk("⌫", t("clear"), clearSelection),
    mk(f.hidden ? "👁" : "🚫", f.hidden ? t("showField") : t("hideField"), () => { f.hidden = !f.hidden; const id = editing.id; stopText(); changed(); renderBlock(id); }),
  ];
  tbar = h("div", { class: "xt-ui xt-textbar" },
    h("div", { class: "xt-grp" }, h("small", {}, t("size")), ...sizeBtns),
    h("div", { class: "xt-grp" }, h("small", {}, t("color")), ...colorBtns),
    h("div", { class: "xt-grp" }, ...fmt));
  doc.body.append(tbar);
  const r = el.getBoundingClientRect();
  const top = r.top + win.scrollY - tbar.offsetHeight - 10;
  tbar.style.top = Math.max(win.scrollY + 8, top) + "px";
  tbar.style.left = Math.max(8, Math.min(r.left + win.scrollX, doc.documentElement.clientWidth - tbar.offsetWidth - 8)) + "px";
}

// tooltip with the hint for each size / colour / spacing (inside the frame)
const tip = {
  el: null,
  attach(btn, text) { btn.addEventListener("mouseenter", () => tip.show(btn, text)); btn.addEventListener("mouseleave", () => tip.hide()); },
  show(btn, text) {
    tip.hide(); const d = btn.ownerDocument; const w = d.defaultView;
    tip.el = h("div", { class: "xt-ui xt-tip" }, text); d.body.append(tip.el);
    const r = btn.getBoundingClientRect();
    tip.el.style.top = r.bottom + w.scrollY + 8 + "px";
    tip.el.style.left = Math.max(8, Math.min(r.left + w.scrollX - 10, d.documentElement.clientWidth - tip.el.offsetWidth - 8)) + "px";
  },
  hide() { tip.el?.remove(); tip.el = null; },
};

function customColor(done) {
  const dlg = $("#dlg"); dlg.innerHTML = "";
  const pick = h("input", { type: "color", value: "#ffffff", class: "xt-colorpick" });
  dlg.append(h("div", { class: "dlg-box dlg-small" },
    h("h2", {}, t("customTitle")),
    h("p", {}, hint(data.design.customColorWarning)),
    h("div", { class: "pal" }, data.design.colors.map((c) => h("span", { class: "pal-sw", style: `background:${c.hex}`, title: hint(c) }))),
    h("div", { class: "dlg-actions" },
      h("button", { type: "button", class: "tb-btn tb-primary", onclick: () => dlg.close() }, t("useReady")),
      h("label", { class: "tb-btn" }, t("chooseAnyway"), pick))));
  pick.addEventListener("change", () => { if (/^#[0-9a-f]{6}$/i.test(pick.value)) done(pick.value); dlg.close(); });
  dlg.showModal();
}

// ---------- spacing pop-over ----------
function openSpacing(id, anchor) {
  stopText();
  const b = blockData(id);
  const old = doc.querySelector(".xt-spacepop"); if (old) { old.remove(); return; }
  const row = (label, prop) => h("div", { class: "xt-grp" }, h("small", {}, label),
    [{ key: "", label: t("auto"), text: t("spaceAuto") }].concat(data.design.spacing.map((s) => ({ key: s.key, label: s.key, text: hint(s) }))).map((s) => {
      const btn = h("button", { type: "button", class: `xt-tb${(b[prop] || "") === s.key ? " on" : ""}`, onclick: () => { b[prop] = s.key; changed(); renderBlock(id); } }, s.label);
      tip.attach(btn, s.text); return btn;
    }));
  const pop = h("div", { class: "xt-ui xt-spacepop" }, row(t("spaceTop"), "spaceTop"), row(t("spaceBottom"), "spaceBottom"));
  doc.body.append(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.top = r.bottom + win.scrollY + 6 + "px"; pop.style.left = r.left + win.scrollX + "px";
  setTimeout(() => doc.addEventListener("mousedown", function off(e) { if (!pop.contains(e.target)) { pop.remove(); tip.hide(); doc.removeEventListener("mousedown", off); } }), 0);
}

// ---------- content window (all texts, buttons and photos of a block) ----------
function openContent(id, focus, photoIndex) {
  stopText();
  const B = BLOCKS[id], b = blockData(id), dlg = $("#dlg");
  let dirty = false; const touch = () => { dirty = true; changed(); };
  dlg.innerHTML = "";
  const box = h("div", { class: "dlg-box" });
  box.append(h("div", { class: "dlg-head" }, h("h2", {}, t("blockNames")[id] || id), h("button", { type: "button", class: "tb-btn tb-primary", onclick: () => dlg.close() }, t("done"))));

  // texts
  const texts = h("section", { class: "dlg-sec" }, h("h3", {}, t("texts")), h("p", { class: "dlg-hint" }, t("formatHint")));
  for (const key of Object.keys(B.fields)) {
    const f = b[key];
    const ed = h("div", { class: "dlg-rich", contenteditable: "true", html: f.html });
    ed.addEventListener("input", () => { f.html = sanitize(ed.innerHTML); touch(); });
    ed.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); });
    ed.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
    const hide = h("input", { type: "checkbox", checked: !!f.hidden, onchange: (e) => { f.hidden = e.target.checked; touch(); } });
    texts.append(h("div", { class: "dlg-field" }, h("label", {}, t("fields")[key] || key), ed, h("label", { class: "dlg-check" }, hide, t("hide"))));
  }
  box.append(texts);

  // buttons
  if (B.buttons) {
    const list = b[B.buttons];
    const sec = h("section", { class: "dlg-sec", id: "sec-buttons" }, h("h3", {}, t("buttons")));
    const rows = h("div", { class: "dlg-rows" });
    const draw = () => {
      rows.innerHTML = "";
      list.forEach((btn, i) => {
        rows.append(h("div", { class: `dlg-row${btn.hidden ? " is-hidden" : ""}` },
          h("label", {}, h("small", {}, t("btnText")), h("input", { value: btn.text, oninput: (e) => { btn.text = plain(e.target.value); touch(); } })),
          h("label", {}, h("small", {}, t("btnLink")), h("input", { value: btn.link, list: "xt-links", title: t("linkHint"), oninput: (e) => { btn.link = e.target.value.trim(); touch(); } })),
          h("label", {}, h("small", {}, t("btnStyle")), (() => { const s = h("select", { onchange: (e) => { btn.style = e.target.value; touch(); } }, h("option", { value: "primary" }, t("primary")), h("option", { value: "secondary" }, t("secondary"))); s.value = btn.style; return s; })()),
          rowTools(list, i, draw, touch, btn)));
      });
    };
    draw();
    sec.append(rows, h("button", { type: "button", class: "tb-btn", onclick: () => { list.push({ text: "New button", link: "#contact", style: "secondary", hidden: false }); touch(); draw(); } }, "+ " + t("addButton")));
    sec.append(h("datalist", { id: "xt-links" }, ["#contact", "#services", "vehicles", "exteriors", "interiors", "printing", "installation", "lawn-signs", "paint-protection-film", "company-decals", "tractor-trailer-stripes", "flatbed-printing", "goalie-mask-wraps", "about"].map((v) => h("option", { value: v }))));
    box.append(sec);
  }

  // photos
  if (B.photos) {
    const list = B.photos(b);
    const sec = h("section", { class: "dlg-sec", id: "sec-photos" }, h("h3", {}, t("photos")));
    const rows = h("div", { class: "dlg-rows" });
    const src = (p) => pendingImages[p] || "/" + p;
    const draw = () => {
      rows.innerHTML = "";
      list.forEach((s, i) => {
        const img = h("img", { src: src(s.image), alt: "" });
        const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: async (e) => { const p = await takePhoto(e.target.files[0]); if (p) { s.image = p; touch(); draw(); } } });
        rows.append(h("div", { class: `dlg-row dlg-photo${s.hidden ? " is-hidden" : ""}${i === photoIndex ? " flash" : ""}`, draggable: "true", "data-i": i },
          h("div", { class: "ph" }, img, h("button", { type: "button", class: "tb-btn small", onclick: () => file.click() }, t("replace")), file),
          h("div", { class: "ph-fields" },
            h("label", {}, h("small", {}, t("client")), h("input", { value: s.title || "", oninput: (e) => { s.title = plain(e.target.value); touch(); } })),
            h("label", {}, h("small", {}, t("kind")), h("input", { value: s.kind || "", oninput: (e) => { s.kind = plain(e.target.value); touch(); } })),
            h("label", { class: "wide" }, h("small", {}, t("alt")), h("input", { value: s.alt || "", title: t("altHint"), placeholder: t("altHint"), oninput: (e) => { s.alt = plain(e.target.value); touch(); } }))),
          rowTools(list, i, draw, touch, s)));
      });
      dragSort(rows, list, () => { touch(); draw(); });
    };
    draw();
    const add = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: async (e) => {
      for (const fl of e.target.files) { const p = await takePhoto(fl); if (p) list.push({ image: p, alt: "", kind: "", title: "", hidden: false }); }
      touch(); draw(); rows.lastElementChild?.scrollIntoView({ block: "nearest" });
    } });
    sec.append(rows, h("button", { type: "button", class: "tb-btn", onclick: () => add.click() }, "+ " + t("addPhoto")), add);
    box.append(sec);
  }

  dlg.append(box);
  dlg.onclose = () => { if (dirty) renderBlock(id); };
  dlg.showModal();
  if (focus) setTimeout(() => {
    const target = focus === "photos" && photoIndex != null ? box.querySelector(".dlg-photo.flash") : box.querySelector("#sec-" + focus);
    target?.scrollIntoView({ block: "start" });
  }, 30);
}
function rowTools(list, i, draw, touch, item) {
  return h("div", { class: "row-tools" },
    h("button", { type: "button", title: t("up"), disabled: i === 0, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; touch(); draw(); } }, "↑"),
    h("button", { type: "button", title: t("down"), disabled: i === list.length - 1, onclick: () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; touch(); draw(); } }, "↓"),
    h("button", { type: "button", title: item.hidden ? t("show") : t("hide"), class: item.hidden ? "on" : "", onclick: () => { item.hidden = !item.hidden; touch(); draw(); } }, item.hidden ? t("hidden") : "👁"),
    h("button", { type: "button", title: t("del"), class: "danger", onclick: () => { if (confirm(t("confirmDel"))) { list.splice(i, 1); touch(); draw(); } } }, "✕"));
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

// photos are shrunk in the browser (longest side 1600 px, JPEG) before upload
async function takePhoto(file) {
  if (!file) return null;
  toast(t("working"));
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", 0.82);
    const base = file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";
    const path = `images/uploads/${base}-${Date.now().toString(36)}.jpg`;
    pendingImages[path] = url; toast(); return path;
  } catch { toast(); alert(t("photoErr")); return null; }
}

function toast(msg) {
  const el = $("#toast"); clearTimeout(toast.t);
  if (!msg) { el.hidden = true; return; }
  el.textContent = msg; el.hidden = false; toast.t = setTimeout(() => { el.hidden = true; }, 6000);
}

// ---------- sign-in ----------
function showLogin() {
  $("#loading").hidden = true; $("#login").hidden = false;
}
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault(); const f = e.target; $("#login-err").hidden = true;
  try { await signIn(f.email.value.trim(), f.password.value); f.password.value = ""; $("#login").hidden = true; start(); }
  catch { $("#login-err").textContent = t("errLogin"); $("#login-err").hidden = false; }
});
function showUser() {
  const who = $("#who"); who.innerHTML = "";
  if (LOCAL) { who.textContent = "localhost"; return; }
  const u = storedUser(); if (!u) return;
  who.append(u.email || "", " ", h("button", { type: "button", class: "tb-link", onclick: () => { localStorage.removeItem(USER_KEY); location.reload(); } }, t("signOut")));
}

// ---------- start ----------
$("#lang").addEventListener("click", () => { LANG = LANG === "en" ? "ru" : "en"; localStorage.setItem("xtLang", LANG); applyLang(); if (doc) for (const id of Object.keys(BLOCKS)) renderBlock(id); showUser(); });
$("#publish").addEventListener("click", publish);
window.addEventListener("beforeunload", (e) => { if (data.home && changeCount()) { e.preventDefault(); e.returnValue = t("leave"); } });

async function start() {
  $("#loading").hidden = false;
  try {
    await loadConfig();
    if (!LOCAL) await accessToken();
    showUser();
    await loadData();
  } catch (e) {
    if (e.login) return showLogin();
    $("#loading").textContent = t("errLoad") + " " + e.message; return;
  }
  env = new nunjucks.Environment(new nunjucks.WebLoader("/admin/edit/tpl", { async: false, useCache: false }), { autoescape: false });
  updateStatus();
  frame.src = $("#page").value;
}
// the frame reloads when the local preview rebuilds; set the tools up again each time
frame.addEventListener("load", () => { if (!env) return; setupFrame(); frame.contentDocument.addEventListener("mousedown", frameOutsideClick); });
applyLang();
start();
})();
