# Xtreme Sign & Grafix — website

New website for https://xtremesign.ca/. Pages are built from templates with [Eleventy](https://www.11ty.dev/), and day-to-day content (contacts, prices, photos) is edited in a local admin panel ([Decap CMS](https://decapcms.org/)). Everything runs on this computer; nothing is online yet.

## Everyday use

| Double-click | What it does |
|---|---|
| `START WEBSITE + ADMIN.cmd` | Starts the preview at http://localhost:8080 and opens the admin panel at http://localhost:8080/admin/. Keep the black window open while you work; close it to stop. |
| `BUILD FOR UPLOAD.cmd` | Makes the finished website in the `upload` folder. Upload everything inside `upload` to the web host. The admin panel is never included. |

In the admin panel (no password needed on this computer, click **Login**):

- **Contact & business info**: phone, email, address, hours, social links. Change once, it updates on every page, in click-to-call links and in Google's business markup. Also the **Hide the site from Google** switch: keep it ON until launch day.
- **Lawn sign prices**: both price tables. The "From $x / sign" badges follow the cheapest price automatically.
- **Home page work**: the "Built in Winnipeg" photo grid (add, remove, reorder, tile size, filter group).
- **Photo sliders**: the rotating photos at the top of the home page and the service pages.

Click **Publish → Publish now** to save. The preview updates within a second or two. Uploaded photos go to `src/images/uploads`.

## What's in this folder

| Path | What it is |
|---|---|
| `src/*.njk` | The 13 pages (content only). Edit text here. |
| `src/_includes/base.njk` | The shared layout: top bar, menu, footer. Change the menu once here. |
| `src/_includes/slider.njk`, `lawn-prices.njk` | Reusable pieces |
| `src/_data/*.json` | Data the admin panel edits: `site.json`, `lawnSigns.json`, `home.json`, `sliders.json` |
| `src/admin/` | Admin panel setup (`config.yml` lists the editable fields) |
| `src/styles.css`, `src/app.js` | Styling and behaviour for every page |
| `src/images/` | Photos used by the site |
| `src/_headers`, `src/_redirects` | Security headers and old `.cfm` → new page redirects (read by Cloudflare Pages / Netlify) |
| `4 website/` | Company source photos and the **`_TO GET` checklist**. Not part of the site. |
| `_old-static/` | The previous plain-HTML version, kept for reference. Not used. |
| `_site/`, `upload/`, `node_modules/` | Generated automatically. Don't edit. |

## Logo and colours (trial)

- The site shows the **new logo** as a trial: `src/logo-new-light.svg` (white "SIGN" for the dark header and footer); `src/logo-new.svg` is the original colours. Taken from `4 website/New Logo/Asset 3LOGO 2.svg` (a stray hairline artifact removed). `favicon.svg` is the X mark.
- The **old logo is kept** as `src/logo.png`. To switch back, change `logo-new-light.svg` to `logo.png` in `src/_includes/base.njk` (two places) and set `.logo{height:60px}` in `src/styles.css`.
- Accent colours come from the new logo (top of `src/styles.css`): cyan `#23BDF6`, X gradient `#33BAF4 → #344295`, navy `#242048`. Dark surfaces are a deep neutral black `#050506` with a faint paper-grain texture.
- Type scale rule: the home page headline is the biggest text on the site; page titles and section headings stay smaller.

## Before it goes live

1. **Hide from Google → OFF** in the admin panel (Contact & business info).
2. **Move the old-site photos into the site.** Some photos still load from `https://xtremesign.ca/images/...` and `.../gallery/shots/...`; they break when the old site is replaced. Download them into `src/images/` and update the paths (most are in `src/_data/*.json`).
3. **Fill the DRAFT spots** (yellow labels): founding year, team, flatbed materials. See `4 website/_TO GET/TO GET - website checklist.html`.
4. **Quote form**: it currently opens the visitor's email app with a pre-filled message. To send directly, connect a form service or the host's form handling.

## Sharing a preview link (Netlify Drop, free)

1. Double-click `BUILD FOR UPLOAD.cmd`.
2. Open https://app.netlify.com/drop and sign in (free account).
3. Drag the whole `upload` folder onto the page. A link like `something.netlify.app` appears in a few seconds.
4. To update the same link later: open that site in Netlify → **Deploys** → drag the new `upload` folder onto the drop area there.

The preview stays hidden from Google (Hide from Google is ON) and has no admin panel.

## Hosting

`BUILD FOR UPLOAD.cmd` produces plain static files, so any host works, including the current Web Wizards server. The admin panel stays on this computer: edit → build → upload. If editing from anywhere is wanted later, the admin can be connected to an online login (email + password) instead.

## Technical notes

- The folder name contains `&`, which breaks Windows' `npx`/`.cmd` shims, so scripts call `node node_modules/...` directly.
- Strict Content-Security-Policy in `_headers`: no inline JavaScript in pages (image error handling lives in `app.js`).
- Tested at 375 px (phone), 1100–1440 px and 1920 px.
