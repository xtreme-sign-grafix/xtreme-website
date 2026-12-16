import fs from "node:fs";
import { applyEdits } from "./lib/page-edits.js";

// Eleventy builds the site from src/ into _site/.
//   npm start      -> live preview at http://localhost:8080 + admin panel at http://localhost:8080/admin/
//   npm run build  -> final files in _site/ (the web host, Cloudflare, runs the same build itself)
export default function (eleventyConfig) {
  // Files copied as-is
  for (const p of ["src/styles.css", "src/app.js", "src/images", "src/favicon.ico", "src/favicon.png", "src/apple-touch-icon.png",
    "src/logo.png", "src/logo-new.svg", "src/logo-new-light.svg", "src/robots.txt", "src/sitemap.xml",
    "src/_redirects"]) {
    eleventyConfig.addPassthroughCopy(p);
  }
  // The admin panel (/admin/) is published with the site so it can be used online after login.
  // On this computer it saves straight into the files (local_backend in admin/config.yml).
  eleventyConfig.addPassthroughCopy("src/admin");
  // Visual editor (/admin/): photo sliders and service cards are redrawn in the browser with the same
  // templates and template engine (Nunjucks) as the build, so what you see while editing is what gets published.
  eleventyConfig.addPassthroughCopy({
    "src/_includes/slider.njk": "admin/edit/tpl/slider.njk",
    "lib/page-edits.js": "admin/edit/page-edits.js",
    "node_modules/nunjucks/browser/nunjucks.min.js": "admin/edit/nunjucks.min.js",
  });

  // Photos uploaded through the admin panel (often straight off a phone, 3–8 MB) are shrunk
  // in place before each build: longest side 1600 px, normal JPEG quality. Small files are left alone.
  eleventyConfig.on("eleventy.before", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const sharp = (await import("sharp")).default;
    for (const dir of ["src/images/uploads", "src/images/team"]) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        if (!/\.(jpe?g|png|webp)$/i.test(name)) continue;
        const file = path.join(dir, name);
        const buf = fs.readFileSync(file);
        const meta = await sharp(buf).metadata();
        if (buf.length < 700 * 1024 && Math.max(meta.width, meta.height) <= 1600) continue;
        let img = sharp(buf).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true });
        img = /\.png$/i.test(name) ? img.png({ compressionLevel: 9, palette: true }) : /\.webp$/i.test(name) ? img.webp({ quality: 80 }) : img.jpeg({ quality: 80, mozjpeg: true });
        const out = await img.toBuffer();
        if (out.length < buf.length) { fs.writeFileSync(file, out); console.log(`[photos] shrank ${file}: ${Math.round(buf.length / 1024)} KB -> ${Math.round(out.length / 1024)} KB`); }
      }
    }
  });

  // Runs before "clean-links" so the keys of edited pieces are the same in every kind of build.
  // Changes made in the visual editor (src/_data/pageEdits.json) laid over every page. See lib/page-edits.js.
  eleventyConfig.addTransform("visual-edits", async function (out) {
    if (!(this.page.outputPath || "").endsWith(".html")) return out;
    const read = (f) => JSON.parse(fs.readFileSync("src/_data/" + f, "utf8"));
    const site = read("site.json"), lawn = read("lawnSigns.json");
    const all = lawn.sizes.flatMap((x) => Object.values(x.single).map(Number)).filter((n) => n > 0);
    const tokens = { phone: site.phone, tel: "tel:+1" + String(site.phone).replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""), email: site.email,
      street: site.street, streetShort: site.streetShort, postal: site.postal, fax: site.fax, city: site.city, hours: site.hoursShort, fromPrice: "$" + Math.min(...all).toFixed(2) };
    const page = this.page.fileSlug === "" || this.page.fileSlug === "index" ? "home" : this.page.fileSlug;
    // the page as the templates wrote it, before the editor's changes: the site editor starts from this copy
    const path = await import("node:path");
    const rawDir = path.join(path.dirname(this.page.outputPath), "admin", "raw");
    fs.mkdirSync(rawDir, { recursive: true });
    fs.writeFileSync(path.join(rawDir, page + ".html"), out);
    fs.writeFileSync(path.join(rawDir, "tokens.json"), JSON.stringify(tokens));
    return applyEdits(page, out, read("pageEdits.json"), read("photos.json"), tokens, read("design.json"), true);
  });

  // Clean page addresses on the web host: Cloudflare serves vehicles.html at /vehicles and
  // redirects every ".html" link there, so links are written as "/vehicles" to skip that detour.
  // Copies opened straight from disk (OPEN LOCAL VERSION.cmd, BUILD FOR UPLOAD.cmd) and the live
  // preview (npm start) set PLAIN_HTML_LINKS or run in "serve" mode, and keep "vehicles.html".
  const cleanLinks = process.env.ELEVENTY_RUN_MODE === "build" && !process.env.PLAIN_HTML_LINKS;
  eleventyConfig.addTransform("clean-links", function (content) {
    if (!cleanLinks || !(this.page.outputPath || "").endsWith(".html")) return content;
    return content.replace(/href="([a-z0-9-]+)\.html([#?][^"]*)?"/g,
      (_, name, rest = "") => `href="/${name === "index" ? "" : name}${rest}"`);
  });

  // "204-654-5084" -> "tel:+12046545084"
  eleventyConfig.addFilter("tel", (p) => "tel:+1" + String(p).replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""));
  // "204-654-5084" -> "+1-204-654-5084" (for Google's business markup)
  eleventyConfig.addFilter("intl", (p) => "+1-" + String(p).replace(/^\+?1[-\s]?/, ""));
  // 3.3 -> "$3.30"
  eleventyConfig.addFilter("money", (n) => "$" + Number(n).toFixed(2));
  // cheapest single-sided price across all sizes, for the "From $x / sign" badges
  eleventyConfig.addFilter("fromPrice", (lawn) => {
    const all = lawn.sizes.flatMap((s) => Object.values(s.single).map(Number)).filter((n) => n > 0);
    return "$" + Math.min(...all).toFixed(2);
  });
  // Google Maps link built from the address
  eleventyConfig.addFilter("maps", (s) => "https://maps.google.com/?q=" + encodeURIComponent(`${s.street} ${s.city} ${s.province} ${s.postal}`));

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    templateFormats: ["njk"],
    htmlTemplateEngine: "njk",
  };
}
