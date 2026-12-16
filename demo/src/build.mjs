// Builds the real Cadence windows the homepage demo runs (the all-agents
// overview, the panel with Inbox, Drive and For you) from a voice-flow
// checkout into ../app/ as static files.
//
//   VOICE_FLOW=/path/to/voice-flow node demo/src/build.mjs
//
// The app ships a sample-data backend for its own design work
// (src/lib/dev/mock*.ts, opened with ?mock). This build turns it on, and
// cast.mjs swaps its sample projects for the bakery's online store. The
// checkout is only read: patches happen in memory, the cache goes to tmp.
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { recast, FORBIDDEN } from "./cast.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.OUT ? path.resolve(process.env.OUT) : path.resolve(HERE, "../app");
const VF = path.resolve(process.env.VOICE_FLOW || "");
if (!process.env.VOICE_FLOW) throw new Error("Set VOICE_FLOW to a voice-flow checkout");
const mod = (p) => import(pathToFileURL(path.join(VF, "node_modules", p)).href);

const { build } = await mod("vite/dist/node/index.js");
const { svelte } = await mod("@sveltejs/vite-plugin-svelte/src/index.js");
const tailwind = (await mod("@tailwindcss/vite/dist/index.mjs")).default;
const pkg = JSON.parse(fs.readFileSync(path.join(VF, "package.json"), "utf8"));
const PAGES = (process.env.PAGES || "continuous,agents-popover,terminal").split(",");

await build({
  root: VF,
  configFile: false,
  publicDir: false,
  base: "./",
  logLevel: "warn",
  cacheDir: path.join(os.tmpdir(), "cadence-demo-vite"),
  plugins: [
    {
      name: "cadence-demo-cast",
      enforce: "pre",
      transform(code, id) {
        const file = path.relative(VF, id.split("?")[0]);
        if (!file.startsWith("src/")) return null;
        // A web page has no Mac permissions to check, so App's check always fails here: keep it out of visitors' consoles.
        const web = code.replace('console.error("Permission check failed:", e);', "");
        return recast(file, web.replaceAll("import.meta.env.DEV && location.search", "location.search"));
      },
    },
    svelte({ configFile: path.join(VF, "svelte.config.js"), onwarn: () => {} }),
    tailwind(),
  ],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    target: "esnext",
    outDir: OUT,
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: Object.fromEntries(PAGES.map((p) => [p, path.join(VF, `${p}.html`)])) },
  },
});

// guard.js has to run before the app's module script.
fs.copyFileSync(path.join(HERE, "guard.js"), path.join(OUT, "guard.js"));
for (const p of PAGES) {
  const f = path.join(OUT, `${p}.html`);
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace("<head>", '<head>\n    <script src="./guard.js"></script>\n    <meta name="robots" content="noindex">'));
}

// Nothing internal may reach the public page.
let total = 0, bad = [];
for (const f of fs.readdirSync(OUT, { recursive: true })) {
  const p = path.join(OUT, f);
  if (!fs.statSync(p).isFile()) continue;
  total += fs.statSync(p).size;
  if (!/\.(js|html|css)$/.test(p)) continue;
  const text = fs.readFileSync(p, "utf8");
  for (const word of FORBIDDEN) if (text.includes(word)) bad.push(`${f}: ${word}`);
}
console.log(`demo/app from Cadence ${pkg.version}: ${(total / 1024 / 1024).toFixed(1)} MB`);
if (bad.length) { console.error("Internal names left in the build:\n  " + bad.join("\n  ")); process.exit(1); }
