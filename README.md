# Xtreme Sign & Grafix — website

Website of Xtreme Sign & Grafix, Winnipeg. Pages are built with [Eleventy](https://www.11ty.dev/); contacts, prices, photos and the team are edited in an admin panel ([Decap CMS](https://decapcms.org/)).

## Editing the site online

Open `https://<site address>/admin/` and log in with your email and password (login by [DecapBridge](https://decapbridge.com); new people are invited there under **Manage collaborators**). The admin has three tabs:

- **Pages**: the real pages with tools on them. Pick a page at the top. Click any text to retype it and choose a size (S/M/L/XL), a colour from the brand palette, accent or outline words, or a link. Hover a block for **Content** and **Block look** (both open a side panel), **Hide** and **Move up/down**.
  - **Content** lists the block's heading and texts, its buttons (text, link, look: cyan / outline / white / plain / custom colours with a hover colour, arrow on or off), photos, photo slider, and every group of repeated items: steps, questions, numbers, reviews, clients, cards, tiles, links, the moving band's words. Each item is a card: add, duplicate, delete, hide, move (drag the ⠿ handle or use the arrows), change its link, icon (upload SVG/PNG or reuse one from the site) or photo; clients can show a logo instead of the name. Pointing at an item on the page shows the same tools.
  - **Block look**: background (palette, any colour, or **Blend**: top half = block above, bottom half = block below), text, accent and line colours, space above and below. **Visitors see** switches a block between normal, **Under construction** (a short notice with your own note instead of the contents) and hidden; nothing is lost, switch it back any time. Cards in a list have the same two choices. Hidden things are left out of the public page. **Auto layout** (blocks with a photo slider) fills the height next to the photo; **Photo height** sets how tall.
  - **Header & footer (all pages)** (first entry in the Page list): the blue top bar (it can scroll away or stay on screen), the logo and menu, and the footer. Changes there show on every page.
  - Texts that show a value from Settings (phone, email, address, city, hours, lawn sign price) say so under the field and keep following Settings. **Insert from Settings…** puts such a value in a text. If a typed change removes one, a warning says that text will no longer follow Settings.
  - **Undo / Redo**: the ↶ ↷ buttons next to Publish, or Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z). Ctrl+S publishes.
- **Photos**: the photo library: every photo with its customer, kind of work and description, grouped in albums. Page sliders show albums, so a change here shows everywhere the photo is used. A photo can get a **before photo** (sliders then show it split: before | after), a new picture (**Replace the picture**), or be deleted; albums can be renamed, deleted and put in order.
- **Settings**: phone, address, hours, prices, About page and team (the classic admin, at `/admin/settings/`). Its **Media** button lists the site's picture files (`src/images`), used by photo fields there; the photo library with customers, descriptions and albums is the **Photos** tab.

- **Stats**: opens Google Analytics (visits per month, where visitors come from, cities, devices, popular pages). Statistics start once a Google Analytics ID (G-…) is entered in Settings -> Contact & business info -> **Visitor statistics**. From then on visitors see a cookie notice, and Google Analytics loads only for those who click Accept. The **Privacy & cookies** page (linked in the footer, with **Cookie settings**) explains this.

Click **Publish** when done. The change is saved to this GitHub repository (github.com/xtreme-sign-grafix/xtreme-website) as one commit and the web host rebuilds the site in about 2 minutes. On this computer (START WEBSITE + ADMIN.cmd) the same admin is at http://localhost:8080/admin/ and saves into the files.

Where things are stored: page changes in `src/_data/pageEdits.json` (laid over the page templates at build by `lib/page-edits.js`; the editor starts from untouched copies of the pages at `/admin/raw/` and uses the same code, so its preview matches the published page), photos and albums in `src/_data/photos.json`, sizes/colours/spacings with their hints in `src/_data/design.json`.

Settings sections:

- **Contact & business info**: phone, email, address, hours, social links (updates every page and Google's business markup), and the **Hide the site from Google** switch.
- **About page & team**: top photo, founding year, team members (name, job, one line, photo; hide or reorder people).
- **Lawn sign prices**: both price tables; the "From $x / sign" badges follow the cheapest price.

Big phone photos are shrunk automatically when the site is built (`eleventy.config.js`).

## Working on this computer

| Double-click | What it does |
|---|---|
| `START WEBSITE + ADMIN.cmd` | Gets the latest version from GitHub, starts the preview at http://localhost:8080 and the admin at http://localhost:8080/admin/ (no login here; saves go straight into the files). Keep the black window open while you work. |
| `UPDATE PREVIEW ONLINE.cmd` | Gets edits made online, then sends your changes to GitHub. The web host rebuilds the site by itself. |
| `BUILD FOR UPLOAD.cmd` | Makes the finished static site in `upload/` (for any other host). |

## What's in this repository

| Path | What it is |
|---|---|
| `src/*.njk` | The pages |
| `src/_includes/` | Shared layout (top bar, menu, footer) and reusable pieces |
| `src/_data/*.json` | Content the admin panel edits |
| `src/admin/` | Admin panel (`config.yml` lists the editable fields) |
| `src/styles.css`, `src/app.js` | Styling and behaviour |
| `src/images/` | Photos (`uploads/` and `team/` hold photos added through the admin) |
| `src/_headers.njk`, `src/_redirects` | Security headers (strict policy on every page, not on `/admin/`) and old `.cfm` → new page redirects |
| `netlify.toml` | Build settings Netlify uses |

## Before launch

1. **Hide the site from Google → OFF** (admin, Contact & business info).
2. Fill the remaining draft spots (founding year, team names and photos, flatbed materials).
3. Point the domain at this Netlify site and update the login URL in DecapBridge to `https://xtremesign.ca/admin/index.html`. Keep the email (MX) records as they are.

## Technical notes

- The local folder name contains `&`, which breaks Windows' `npx`/`.cmd` shims, so local scripts call `node node_modules/...` directly.
- Strict Content-Security-Policy: no inline JavaScript in pages. Notes inside templates use `{# … #}` so they never reach the public HTML.
