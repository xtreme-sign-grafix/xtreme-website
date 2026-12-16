// Makes the PDF of the website manual from src/admin/manual/index.html with Microsoft Edge (or Chrome).
// Run after changing the manual:  node lib/manual-pdf.cjs
// Another page can be given too:  node lib/manual-pdf.cjs page.html out.pdf
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process"), { pathToFileURL } = require("node:url");

const root = path.join(__dirname, "..");
const src = path.resolve(process.argv[2] || path.join(root, "src/admin/manual/index.html"));
const out = path.resolve(process.argv[3] || path.join(root, "src/admin/manual/xtreme-website-manual.pdf"));
const browser = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
].find((p) => fs.existsSync(p));
if (!browser) throw new Error("Edge or Chrome was not found.");

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "manual-"));
execFileSync(browser, ["--headless=new", "--disable-gpu", "--no-first-run", "--user-data-dir=" + profile,
  "--no-pdf-header-footer", "--generate-pdf-document-outline", "--virtual-time-budget=15000", "--print-to-pdf=" + out, pathToFileURL(src).href], { stdio: "ignore", timeout: 90000 });
console.log("Saved", out, Math.round(fs.statSync(out).size / 1024) + " KB");
