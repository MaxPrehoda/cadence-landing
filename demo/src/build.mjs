// Builds the real Cadence window the homepage demo runs (one agent as a chat,
// one in a terminal, the tests beside them) from a voice-flow checkout into
// ../app/ as static files.
//
//   VOICE_FLOW=/path/to/voice-flow node demo/src/build.mjs
//
// The app ships a sample-data backend for its own design work
// (src/lib/dev/mock*.ts, opened with ?mock) and a sample window
// (src/lib/terminal/demo.ts). cast.mjs swaps the sample projects for the
// bakery's online store; bridge.js stands in for the backend, and the sample
// screens this page never shows are left out (LEFT_OUT). The checkout is only
// read: patches happen in memory, the cache goes to tmp.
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
const PAGES = (process.env.PAGES || "terminal").split(",");

/** What the demo does without: only the names the window asks for. Mostly sample data for screens it never shows. */
const LEFT_OUT = {
  // A visitor to the homepage is not somebody using the app: the demo counts nothing.
  "src/lib/telemetry.ts": "export const track = async () => {}; export const refreshUsageSetting = () => {}; export const countBucket = () => '';",
  "src/lib/dev/datasets.ts": "export const sampleModel = () => null; export const sampleFeed = () => [];",
  "src/lib/dev/mockFleet.ts": "export const fleetModel = () => null;",
  "src/lib/dev/mockServer.ts": "export const SERVER_COMMANDS = []; export const answerForServer = () => null; export const foldersHere = () => [];",
  "src/lib/dev/mockMoves.ts": "export {};",
  "src/lib/dev/mockOutside.ts": "export {};",
  "src/lib/dev/mockDirectorTerminal.ts": "export {};",
};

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
      resolveId(id) {
        if (id.endsWith("/dev/mockTauri")) return path.join(HERE, "bridge.js");
        if (id.startsWith("cadence-app/")) return path.join(VF, id.slice("cadence-app/".length));
      },
      load(id) {
        return LEFT_OUT[path.relative(VF, id.split("?")[0])] ?? null;
      },
      transform(code, id) {
        const file = path.relative(VF, id.split("?")[0]);
        if (!file.startsWith("src/")) return null;
        // A web page has no Mac permissions to check, so App's check always fails here: keep it out of visitors' consoles.
        const web = code.replace('console.error("Permission check failed:", e);', "");
        return recast(file, web.replaceAll("import.meta.env.DEV && location.search", "location.search").replace('if (import.meta.env.DEV) await import("../dev/mockTauri")', 'await import("../dev/mockTauri")'));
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
