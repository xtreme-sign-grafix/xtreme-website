# Guide for AI tools and developers

Read this first. It is the handover note for anyone (a person, Claude, or another AI) who continues work on the website of **Xtreme Sign & Grafix**, a sign and vehicle wrap shop in Winnipeg, Canada.

- `README.md`: how the editor is used, launchers, launch list.
- `src/admin/manual/`: the illustrated manual for people who are not developers. Live at `/admin/manual/`, also as a PDF.

**This repository is public.** Never put passwords, tokens, private emails, names of account owners, prices we pay or internal notes in it.

## Who you are working for

The people who ask for changes are usually not developers. So:

- Answer in the language they write in. The website, the admin panel and the documents stay in **English** (Canadian spelling: colour, centre).
- Explain in plain words what you changed and what they will see. Show the result (screenshot or preview) before a bigger change goes live.
- Never invent facts: prices, warranties, years, certificates, customers, reviews. Ask, or leave the spot marked with `class="draft"` (a yellow note).
- Never ask for passwords or tokens and never type them. The person signs in themself.

## The site in one minute

| | |
|---|---|
| Live address | https://xtremesign.ca since December 17, 2026. `www` redirects to it. The old temporary address was new.xtremesign.ca |
| Admin | `/admin/` own page editor and photo library, `/admin/settings/` Decap CMS, `/admin/manual/` manual |
| Code | Eleventy 3, Nunjucks templates, plain CSS and JavaScript. No framework, no database |
| Hosting | Cloudflare, in the account of our web host (Web Wizards). Builds **every push to `main`** and is live 2 to 5 minutes later |
| Build command there | `npm ci --omit=dev && npx @11ty/eleventy --output=upload`, so anything the build needs must be in `dependencies`, not `devDependencies` |
| Admin login | DecapBridge (email and password). It writes to this repository with its own GitHub token |
| Quote form | Web3Forms, key in `src/_data/site.json` (`quoteFormKey`). Empty key: the form opens the visitor's email program |
| Statistics | Cloudflare Web Analytics is on (`cfAnalyticsToken` in `seo.json`, no cookies; the token is public by design). Google Analytics is built in but off until `analyticsId` is filled, which also turns on the cookie notice |
| Google | `hideFromGoogle: false` in `seo.json`, the site may be indexed. Don't switch it on: the site would drop out of Google |
| Search Console | Ownership codes for Google and Bing in `seo.json` (`googleVerification`, `bingVerification`), printed as meta tags on every page. All codes are edited in the admin, Settings → SEO & Google; its status panel is in `src/admin/settings/index.html` |
| Email | @xtremesign.ca mailboxes are separate, at the web host. **Never touch the MX records** |

## Run it

```
npm install
npm start          # site http://localhost:8080, admin http://localhost:8080/admin/ (no login, saves into the files)
```

On Windows double-click `START WEBSITE + ADMIN.cmd`. If the folder path contains `&`, `npx` and `.cmd` shims fail: call the scripts directly, e.g. `node node_modules/@11ty/eleventy/cmd.cjs --output=_test`.

After changing `lib/page-edits.js` or `eleventy.config.js`, restart the server.

## Where things are

| Path | What it is |
|---|---|
| `src/*.njk` | The pages |
| `src/_includes/base.njk` | Layout: top bar, menu, footer, head, cookie notice |
| `src/_includes/slider.njk`, `svc-cards.njk`, `lawn-prices.njk` | Photo slider, Home service cards, price table |
| `src/_data/pageEdits.json` | **Everything people changed in the page editor**, laid over the templates |
| `src/_data/photos.json` | Photo library: `items` (picture, customer, kind of work, description) and `albums`. Sliders show albums |
| `src/_data/site.json`, `lawnSigns.json`, `about.json` | Contacts and keys, lawn sign prices, About page (edited in Settings) |
| `src/_data/seo.json` | Search engine and statistics codes (Settings → SEO & Google) |
| `src/_data/services.json` | Home service cards |
| `src/_data/design.json` | Sizes, palette and spacing offered in the editor |
| `src/styles.css`, `src/app.js` | All styling and behaviour |
| `src/images/` | Photos. `uploads/` holds the ones added through the admin |
| `lib/page-edits.js` | Lays `pageEdits.json` over a page. Used by the build **and** by the editor in the browser |
| `src/admin/index.html`, `src/admin/edit/` | The page editor |
| `src/admin/settings/config.yml` | Fields of the Settings part |
| `src/_headers.njk`, `src/_redirects` | Security headers, old addresses to new ones |
| `src/sitemap.xml` | Written by hand: add new pages |

Not in the repository: original photos, logo sources and company files. They are in the folder `4 website/` on the office computer (ignored by git).

## How the editor's changes work (read before touching a template)

Templates keep the original page. The editor saves only the differences to `pageEdits.json`; at build time `applyEdits()` finds the pieces and changes them.

- **Block**: each direct child of `<main>`. Key = its `id`, or `b` + hash of its first text.
- **Text**: key = `t` + hash of the original text. **Button row** `g…`, **image** `i…`, **list of repeated items** `l…`.
- `pages._shared` holds the top bar, menu and footer for all pages.
- Values from Settings are stored as tokens: `{phone}`, `{tel}`, `{email}`, `{street}`, `{city}`, `{hours}`, `{fromPrice}`…

Rules that follow from this:

1. **Changing a text in a template changes its key.** A saved edit, block order or list that used the old key stops working without an error. Before changing a template, look at that page in `pageEdits.json`; afterwards compare keys and move them if needed.
2. Give new blocks an `id`. It makes their key stable.
3. If something looks different on the site than in the template, the answer is in `pageEdits.json`.
4. To take something off the site "for now", hide it through the data, don't delete it: `blocks.<key>.hidden: true`, or `soon: true` for an "Under construction" notice (`soonText` = own note). A card in `services.json` takes `hidden: true`. Hidden things are removed from the published page but stay in the editor.
5. Every change must also open and look right **in the editor**, not only on the site.
6. `/admin/raw/<page>.html` is the page before edits. The editor starts from it.

### Adding a page

Template in `src/` (copy a similar one), then: menu and footer in `base.njk`, `sitemap.xml`, `PAGES` and the link list in `src/admin/edit/editor.js`, a card in `services.json`, related links on similar pages, the choices of the quote form if it is a new service. Update the page list in the manual.

## House rules

- **Look**: deep black `#050506`, cyan `#23BDF6`, indigo `#344295`, navy `#242048`, font Archivo. Compact. Show photos rather than long text. The largest text on the site is the Home title.
- **Words**: short and concrete, for customers. No filler.
- **Public pages have a strict Content-Security-Policy**: no inline JavaScript, images only from this site. Behaviour goes in `app.js`. Template notes use `{# #}` so they don't reach visitors.
- **Photos**: copy into `src/images/` (never link to another site), longest side 1600 px, JPEG about q80, real `alt` text, width and height set. Blur number plates when it makes sense.
- **Links** are written `vehicles.html`. The online build turns them into `/vehicles`.
- **SEO**: one `h1` per page that starts with the keyword line, own title and description, JSON-LD kept in step with the text.
- Avoid new npm packages.
- **Architectural vinyl** is an interior product: don't write that it comes off clean or lasts outdoors. Warranty lengths come from the shop, not from other sellers' websites.

## Before you push

People also publish from the online editor, which commits straight to `main`. So:

1. `git pull --rebase origin main` first. Never force-push and never rewrite history.
2. Build: `node node_modules/@11ty/eleventy/cmd.cjs --output=_test`. Open the changed pages at desktop and phone width (390 px, no sideways scrolling), and open them in the editor.
3. Check links, images, and the browser console.
4. If you tested by publishing in the local editor, put the test data back.
5. Commit with a clear message, push, wait a few minutes, check the live page. A failed build shows as a red cross next to the commit, and the last good version stays online.

Undo a bad change with `git revert <commit>`.

## The manual

`src/admin/manual/index.html` (one `<section class="pg">` = one PDF page) and `manual.css`. Update it when the editor or a service changes, then run:

```
node lib/manual-pdf.cjs
```

It makes `src/admin/manual/xtreme-website-manual.pdf` with Edge or Chrome. A page must stay within 816 px of height or it is cut off in the PDF.

## State in December 2026

- The site was launched on xtremesign.ca on December 17, 2026. Hidden until the shop confirms the facts: block `ceramic` and the question "Which ceramic coating should I pick?" on Paint protection film (are we a Gtechniq Accredited Detailer? the 5- and 9-year guarantees depend on it), and block `materials` on Flatbed printing. When confirmed, remove the yellow `draft` note in the template, then show them again in the editor. Also open: the list under "After the launch" in `README.md`.
- Channel letters are hidden on purpose (block `channel` on Exteriors, card on Home) and replaced by the Architectural vinyl page.

## Starter prompt

For someone who opens this project with an AI for the first time:

> You are taking over the website of Xtreme Sign & Grafix, a sign and vehicle wrap shop in Winnipeg. First read AGENTS.md and README.md. Then tell me in simple words what you understood. Change nothing yet. I am not a developer: explain things simply, show me the result before you publish, and don't invent facts, prices, warranties or reviews. Ask me instead. What I want to do: …
