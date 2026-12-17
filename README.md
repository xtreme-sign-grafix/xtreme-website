# Xtreme Sign & Grafix — website

Website of Xtreme Sign & Grafix, Winnipeg. Pages are built with [Eleventy](https://www.11ty.dev/); texts, photos, contacts and prices are edited in an admin panel (own page editor, plus [Decap CMS](https://decapcms.org/) for the settings).

**Start here**

| You are… | Read |
|---|---|
| New to the website, or the owner | The illustrated manual: `/admin/manual/` on the site, or the PDF [xtreme-website-manual.pdf](src/admin/manual/xtreme-website-manual.pdf) |
| A developer, or working with Claude or another AI | [AGENTS.md](AGENTS.md): how everything works, what not to break, how to test, a ready starter prompt |
| Editing every day | The next section |

## Editing the site online

Open https://xtremesign.ca/admin/ and log in with your email and password (login by [DecapBridge](https://decapbridge.com); new people are invited there under **Manage collaborators**). The tabs of the admin:

- **Pages**: the real pages with tools on them. Pick a page at the top. Click any text to retype it and choose a size (S/M/L/XL), a colour from the brand palette, accent or outline words, or a link. Hover a block for **Content** and **Block look** (both open a side panel), **Hide** and **Move up/down**.
  - **Content** lists the block's heading and texts, its buttons (text, link, look: cyan / outline / white / plain / custom colours with a hover colour, arrow on or off), photos, photo slider, and every group of repeated items: steps, questions, numbers, reviews, clients, cards, tiles, links, the moving band's words. Each item is a card: add, duplicate, delete, hide, move (drag the ⠿ handle or use the arrows), change its link, icon (upload SVG/PNG or reuse one from the site) or photo; clients can show a logo instead of the name. Pointing at an item on the page shows the same tools.
  - **Block look**: background (palette, any colour, or **Blend**: top half = block above, bottom half = block below), text, accent and line colours, space above and below. **Visitors see** switches a block between normal, **Under construction** (a short notice with your own note instead of the contents) and hidden; nothing is lost, switch it back any time. Cards in a list have the same two choices. Hidden things are left out of the public page. **Auto layout** (blocks with a photo slider) fills the height next to the photo; **Photo height** sets how tall.
  - **Header & footer (all pages)** (first entry in the Page list): the blue top bar (it can scroll away or stay on screen), the logo and menu, and the footer. Changes there show on every page.
  - Texts that show a value from Settings (phone, email, address, city, hours, lawn sign price) say so under the field and keep following Settings. **Insert from Settings…** puts such a value in a text. If a typed change removes one, a warning says that text will no longer follow Settings.
  - **Undo / Redo**: the ↶ ↷ buttons next to Publish, or Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z). Ctrl+S publishes.
- **Photos**: the photo library: every photo with its customer, kind of work and description, grouped in albums. Page sliders show albums, so a change here shows everywhere the photo is used. A photo can get a **before photo** (sliders then show it split: before | after), a new picture (**Replace the picture**), or be deleted; albums can be renamed, deleted and put in order.
- **Settings**: phone, address, hours, prices and the About page (Decap CMS, at `/admin/settings/`). Its **Media** button lists the site's picture files (`src/images`), used by photo fields there; the photo library with customers, descriptions and albums is the **Photos** tab.

- **Stats: Cloudflare** opens Cloudflare Web Analytics (visits, pages, countries; no cookies, no notice). It is on; the numbers are in the Cloudflare account of Web Wizards.
- **Stats: Google** opens Google Analytics (visits per month, where visitors come from, cities, devices, popular pages). It starts once a Google Analytics ID (G-…) is entered in Settings -> SEO & Google. From then on visitors see a cookie notice, and Google Analytics loads only for those who click Accept. The **Privacy & cookies** page (linked in the footer, with **Cookie settings**) explains this.
- **Help**: the illustrated manual (opens in a new tab, with a PDF to download).

Click **Publish** when done. The change is saved to this GitHub repository (github.com/xtreme-sign-grafix/xtreme-website) as one commit and the web host rebuilds the site in about 2 minutes. On this computer (START WEBSITE + ADMIN.cmd) the same admin is at http://localhost:8080/admin/ and saves into the files.

Where things are stored: page changes in `src/_data/pageEdits.json` (laid over the page templates at build by `lib/page-edits.js`; the editor starts from untouched copies of the pages at `/admin/raw/` and uses the same code, so its preview matches the published page), photos and albums in `src/_data/photos.json`, sizes/colours/spacings with their hints in `src/_data/design.json`.

Settings sections:

- **Contact & business info**: phone, email, address, hours, social links (updates every page and Google's business markup), and the quote form key.
- **SEO & Google**: codes of Google Search Console, Bing Webmaster Tools, Cloudflare Web Analytics and Google Analytics, the **Hide the site from Google** switch, and a panel that shows what is connected.
- **About page**: top photo and its caption, intro line, founding year. Other texts of that page are edited under Pages.
- **Lawn sign prices**: both price tables; the "From $x / sign" badges follow the cheapest price.

Big phone photos are shrunk automatically when the site is built (`eleventy.config.js`).

## Working on this computer

| Double-click | What it does |
|---|---|
| `START WEBSITE + ADMIN.cmd` | Gets the latest version from GitHub, starts the preview at http://localhost:8080 and the admin at http://localhost:8080/admin/ (no login here; saves go straight into the files). Keep the black window open while you work. |
| `UPDATE PREVIEW ONLINE.cmd` | Gets edits made online, then sends your changes to GitHub. The web host rebuilds the site by itself. |
| `OPEN LOCAL VERSION.cmd` | Makes a copy of the site in `Local version/` that opens without a server. |
| `BUILD FOR UPLOAD.cmd` | Makes the finished static site in `upload/` (for any other host). |

## What's in this repository

| Path | What it is |
|---|---|
| `src/*.njk` | The pages |
| `src/_includes/` | Shared layout (top bar, menu, footer) and reusable pieces |
| `src/_data/*.json` | Content the admin panel edits |
| `src/admin/` | Admin panel: `edit/` the page editor, `settings/config.yml` the fields under Settings, `manual/` the manual |
| `lib/page-edits.js` | Lays the editor's changes over the pages |
| `lib/manual-pdf.cjs` | Makes the manual's PDF again after a change |
| `src/styles.css`, `src/app.js` | Styling and behaviour |
| `src/images/` | Photos (`uploads/` holds photos added through the admin) |
| `src/_headers.njk`, `src/_redirects` | Security headers (strict policy on every page, not on `/admin/`) and old `.cfm` → new page redirects |
| `netlify.toml` | Left from the first host, not used any more |

## Hosting

Cloudflare (in the account of our web host, Web Wizards) builds every push to `main` with `npm ci --omit=dev && npx @11ty/eleventy --output=upload`. The site is live 2 to 5 minutes later. A green tick next to a commit on GitHub means it was built.

## After the launch

The site moved to https://xtremesign.ca on December 17, 2026. Email (MX records) stayed where it was. Still to do:

1. Confirm the two hidden blocks (flatbed materials, Gtechniq ceramic levels), then remove their yellow draft notes and show them again.
2. Done December 17, 2026: the site is in Google Search Console and the sitemap is read. Check the Pages report in January.
3. Check that the Google Business Profile links to xtremesign.ca.

More in the manual, page "The move to xtremesign.ca".

## Technical notes

- The local folder name contains `&`, which breaks Windows' `npx`/`.cmd` shims, so local scripts call `node node_modules/...` directly.
- Strict Content-Security-Policy: no inline JavaScript in pages. Notes inside templates use `{# … #}` so they never reach the public HTML.
