// Builds public/ — the folder that gets uploaded to Cloudflare.
//
// This is an allowlist on purpose. Cloudflare uploads whatever directory you
// point it at, and it does not read .gitignore. If we pointed it at the repo
// root, family-register.json — every name, date and phone number in plain
// text — would go up with it. So we copy only what is meant to be public,
// and refuse to build if anything unexpected shows up.
//
//   node build.mjs
//
import { rm, mkdir, cp, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = import.meta.dirname;
const OUT = path.join(ROOT, "public");

// Everything here is safe to publish. Nothing else is.
// Anything missing from this list simply never reaches the site — if you add a
// file the page references, add it here too or it will 404 in production.
const PUBLIC = [
  "index.html", "encrypt.html", "robots.txt", "photos",
  // PWA: without these the app cannot be installed or work offline
  "manifest.webmanifest", "sw.js",
  "icon-192.png", "icon-512.png", "icon-maskable.png", "apple-touch-icon.png",
];

// Must never leave this machine.
const PRIVATE = ["family-register.json"];

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

for (const name of PUBLIC) {
  const src = path.join(ROOT, name);
  if (!existsSync(src)) {
    console.log("  skip   " + name + " (not present)");
    continue;
  }
  await cp(src, path.join(OUT, name), { recursive: true });
  const s = await stat(src);
  console.log("  copy   " + name + (s.isDirectory() ? "/" : "  " + s.size + " bytes"));
}

// Belt and braces: walk the output and fail loudly if anything private slipped in.
async function walk(dir, base = "") {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? base + "/" + e.name : e.name;
    if (e.isDirectory()) out.push(...(await walk(path.join(dir, e.name), rel)));
    else out.push(rel);
  }
  return out;
}

const shipped = await walk(OUT);
const leaked = shipped.filter(f => PRIVATE.some(p => path.basename(f) === p));

if (leaked.length) {
  // Destroy the folder rather than leave it sitting there — otherwise a later
  // `wrangler deploy` that skipped the build would happily upload the leak.
  await rm(OUT, { recursive: true, force: true });
  console.error("\nREFUSING TO BUILD — private file(s) would have shipped: " + leaked.join(", "));
  console.error("public/ has been deleted. Fix the PUBLIC list in build.mjs.");
  process.exit(1);
}

// The register is encrypted inside index.html; make sure it actually is.
const { readFile } = await import("node:fs/promises");
const html = await readFile(path.join(OUT, "index.html"), "utf8");
if (!/const VAULT=\{"v":1,"salt":"[^"]+","iv":"[^"]+","iter":\d+,"data":"[^"]+"\};/.test(html)) {
  console.error("\nREFUSING TO BUILD — index.html has no valid VAULT line. Re-lock with encrypt.html.");
  process.exit(1);
}

// Every local file the site asks for must actually be in public/. Without this,
// forgetting to add something to PUBLIC above ships a site that 404s at runtime
// — and a missing sw.js or manifest breaks installing silently.
const refs = new Set();
for (const m of html.matchAll(/(?:href|src)="(?!https?:|data:|#|mailto:|tel:)([^"]+)"/g)) refs.add(m[1]);

const has = f => shipped.includes(f);

// Read these only if they shipped; if they didn't, the check below reports it
// as a missing reference rather than crashing on the open.
if (has("manifest.webmanifest")) {
  const manifest = JSON.parse(await readFile(path.join(OUT, "manifest.webmanifest"), "utf8"));
  manifest.icons.forEach(i => refs.add(i.src));
}
if (has("sw.js")) {
  const sw = await readFile(path.join(OUT, "sw.js"), "utf8");
  for (const m of sw.matchAll(/"\.\/([^"]+)"/g)) refs.add(m[1]);
}

/* An inline `padding` shorthand beats a class's padding-top/bottom, so putting
   one on an element that carries a safe-area class silently throws the inset
   away — which is how the header ended up behind the status bar, unreadable and
   untappable. Easy to miss by eye, trivial to catch here. */
const clobbered = [...html.matchAll(/class(?:Name)?="([^"]*\b(?:safe-top|safe-bottom|safe-x|topbar)\b[^"]*)"[^>]*?style=\{\{([^}]*)\}\}/g)]
  .filter(m => /(^|[,{\s])padding:/.test(m[2]))
  .map(m => m[1]);

if (clobbered.length) {
  await rm(OUT, { recursive: true, force: true });
  console.error("\nREFUSING TO BUILD — inline `padding:` shorthand on safe-area element(s): " + clobbered.join(" | "));
  console.error("It overrides the inset and pushes content under the status bar.");
  console.error("Move the spacing to an inner wrapper, or use paddingLeft/paddingTop longhand.");
  process.exit(1);
}

const missing = [...refs]
  .map(r => r.replace(/^\.\//, ""))
  .filter(r => r !== "" && !has(r));
if (missing.length) {
  await rm(OUT, { recursive: true, force: true });
  console.error("\nREFUSING TO BUILD — referenced but not shipped: " + missing.join(", "));
  console.error("Add them to the PUBLIC list in build.mjs. public/ has been deleted.");
  process.exit(1);
}

console.log("\npublic/ ready — " + shipped.length + " file(s): " + shipped.join(", "));
