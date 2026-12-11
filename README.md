# Xtreme Sign & Grafix — website

Website of Xtreme Sign & Grafix, Winnipeg. Pages are built with [Eleventy](https://www.11ty.dev/); contacts, prices, photos and the team are edited in an admin panel ([Decap CMS](https://decapcms.org/)).

## Editing the site online

1. Open `https://<site address>/admin/` and log in with your email and password (login by [DecapBridge](https://decapbridge.com); new people are invited there under **Manage collaborators**).
2. Change what you need and click **Publish → Publish now**.
3. The change is saved to this GitHub repository (github.com/xtreme-sign-grafix/xtreme-website) and the web host rebuilds the site in about a minute.

**Visual editor (new, home page top block so far):** open `https://<site address>/admin/edit/` (same login). The page opens with tools on it: click a text to retype it and pick a size, colour or accent; hover a block for **Content** (all texts, buttons and photos in one window), **Spacing** and **Hide**; then **Publish**. Sizes, colours and spacings come from `src/_data/design.json`, each with a note on when to use it. On this computer it works at http://localhost:8080/admin/edit/ and saves into the files.

Admin sections:

- **Contact & business info**: phone, email, address, hours, social links (updates every page and Google's business markup), and the **Hide the site from Google** switch.
- **About page & team**: top photo, founding year, team members (name, job, one line, photo; hide or reorder people).
- **Lawn sign prices**: both price tables; the "From $x / sign" badges follow the cheapest price.
- **Home page work**: the "Built in Winnipeg" photo grid.
- **Photo sliders**: the rotating photos at the top of each page.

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
