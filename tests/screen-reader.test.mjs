// What somebody who only hears the page depends on, read from the HTML itself:
// one h1, headings in order, a name on everything that can be pressed or filled in.
// Run: node --test tests/screen-reader.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
// Not pages: pieces shown inside others, and the picture for link previews.
const SKIP = /^(node_modules|\.git|\.vercel|art|embed|demo|media|launch)(\/|$)/;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const path = join(dir, e.name), rel = relative(ROOT, path);
  if (SKIP.test(rel)) return [];
  return e.isDirectory() ? walk(path) : e.name.endsWith(".html") ? [rel] : [];
});

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
export function parse(html) {
  const root = { tag: "#root", attrs: {}, kids: [], parent: null };
  let at = root;
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style|template)\b((?:"[^"]*"|'[^']*'|[^>"'])*)>[\s\S]*?<\/\1\s*>|<\/([a-z][\w-]*)\s*>|<([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|[^<]+|</gi;
  for (const m of html.matchAll(re)) {
    if (m[3]) { let n = at; while (n.parent && n.tag !== m[3].toLowerCase()) n = n.parent; if (n.parent) at = n.parent; }
    else if (m[4]) {
      const tag = m[4].toLowerCase(), attrs = {};
      for (const a of m[5].matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? "";
      const node = { tag, attrs, kids: [], parent: at };
      at.kids.push(node);
      if (!VOID.has(tag) && !/\/\s*$/.test(m[5])) at = node;
    } else if (!m[1] && !m[0].startsWith("<!")) at.kids.push({ text: m[0] });
  }
  return root;
}
const all = (n) => (n.kids ?? []).flatMap((k) => (k.tag ? [k, ...all(k)] : []));
// The place of a page that isn't there, before the first and after the last: `visibility: hidden` in the docs.
const EMPTY = (n) => n.parent?.attrs?.class === "doc-footer" && / empty$/.test(n.attrs.class ?? "");
const hidden = (n) => { for (let p = n; p; p = p.parent) if (p.attrs && ("hidden" in p.attrs || p.attrs["aria-hidden"] === "true" || "inert" in p.attrs || EMPTY(p))) return true; return false; };
const spoken = (n) => n.text ?? (n.attrs["aria-hidden"] === "true" ? "" : n.attrs["aria-label"] || (n.tag === "img" ? n.attrs.alt ?? "" : n.kids.map(spoken).join("")));
const said = (n) => spoken(n).replace(/&nbsp;/g, " ").trim();

const pages = walk(ROOT).map((file) => {
  const nodes = all(parse(readFileSync(join(ROOT, file), "utf8")));
  return { file, nodes, seen: nodes.filter((n) => !hidden(n)), ids: new Map(nodes.filter((n) => n.attrs.id).map((n) => [n.attrs.id, n])) };
}).filter((p) => !p.nodes.some((n) => n.tag === "meta" && n.attrs["http-equiv"]?.toLowerCase() === "refresh"));

const list = (what) => assert.equal(what.length, 0, `${what.length}:\n${what.slice(0, 60).join("\n")}`);
const each = (find) => list(pages.flatMap((p) => find(p).map((s) => `${p.file}: ${s}`)));
const short = (n) => `<${n.tag}${n.attrs.id ? ` id=${n.attrs.id}` : ""}${n.attrs.class ? ` class=${n.attrs.class}` : ""}>`;

test("there are pages to read", () => assert.ok(pages.length > 100, String(pages.length)));

test("every page says its language and its title, and has one main part", () => each((p) => {
  const out = [];
  if (!p.nodes.find((n) => n.tag === "html")?.attrs.lang) out.push("no lang");
  if (!said(p.nodes.find((n) => n.tag === "title") ?? { text: "" })) out.push("no title");
  const mains = p.seen.filter((n) => n.tag === "main" || n.attrs.role === "main").length;
  if (mains !== 1) out.push(`${mains} main`);
  return out;
}));

test("every page has one h1, and no heading skips a level", () => each((p) => {
  const heads = p.seen.filter((n) => /^h[1-6]$/.test(n.tag)), out = [];
  const ones = heads.filter((h) => h.tag === "h1").length;
  if (ones !== 1) out.push(`${ones} h1`);
  let last = 0;
  for (const h of heads) {
    const level = +h.tag[1];
    if (level > last + 1) out.push(`${h.tag} after ${last ? `h${last}` : "nothing"}: ${said(h).slice(0, 60)}`);
    if (!said(h)) out.push(`empty ${h.tag}`);
    last = level;
  }
  return out;
}));

test("everything that can be pressed or filled in has a name", () => each((p) => p.seen.flatMap((n) => {
  const by = (n.attrs["aria-labelledby"] ?? "").split(/\s+/).filter(Boolean);
  if (n.attrs["aria-label"]?.trim() || by.some((id) => p.ids.has(id) && said(p.ids.get(id)))) return [];
  if (n.tag === "button" || n.tag === "summary" || (n.tag === "a" && "href" in n.attrs) || n.attrs.role === "button")
    return said(n) || n.attrs.title ? [] : [short(n)];
  if (/^(input|select|textarea)$/.test(n.tag) && !/^(hidden|submit|button|reset)$/.test(n.attrs.type ?? "")) {
    let label = p.nodes.find((l) => l.tag === "label" && n.attrs.id && l.attrs.for === n.attrs.id);
    for (let q = n.parent; q && !label; q = q.parent) if (q.tag === "label") label = q;
    return label && said(label) ? [] : [`${short(n)} has no label`];
  }
  return [];
})));

test("every picture has its words, or says that it needs none", () => each((p) => p.seen.flatMap((n) => {
  if (n.tag === "img" && !("alt" in n.attrs)) return [`img ${n.attrs.src ?? ""} without alt`];
  if (n.tag === "iframe" && !n.attrs.title) return [`iframe ${n.attrs.src ?? ""} without title`];
  return [];
})));

test("what an element points to for its name or its panel is on the page", () => each((p) => p.nodes.flatMap((n) =>
  ["aria-labelledby", "aria-describedby", "aria-controls"].flatMap((a) => (n.attrs[a] ?? "").split(/\s+/).filter((id) => id && !p.ids.has(id)).map((id) => `${short(n)} ${a}=${id}`)))));

test("nothing that is only a div is made to be clicked", () => each((p) => p.seen.filter((n) =>
  "onclick" in n.attrs && !/^(a|button|input|summary|label|select)$/.test(n.tag) && !("tabindex" in n.attrs && n.attrs.role)).map(short)));

test("the tab key follows the page: no tabindex above 0", () => each((p) => p.nodes.filter((n) => +(n.attrs.tabindex ?? 0) > 0).map(short)));

test("the first thing the keyboard reaches is the way past the menu", () => each((p) => {
  const first = p.seen.find((n) => (n.tag === "a" && "href" in n.attrs) || n.tag === "button" || n.tag === "input");
  if (!p.nodes.some((n) => n.tag === "nav")) return [];
  return first?.attrs.class === "skip" && p.ids.get(first.attrs.href.slice(1))?.tag === "main" ? [] : [first ? short(first) : "nothing"];
}));

test("a table's headings say what they head", () => each((p) => p.seen.filter((n) => n.tag === "th" && !n.attrs.scope).map((n) => `th ${said(n)}`)));

test("white words on blue can be read: the darker blue under them, 4.5 to 1", () => {
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  for (const file of ["site.css", "index.html"]) {
    const fill = /--blue-fill:\s*(#[0-9a-f]{6})/i.exec(readFileSync(join(ROOT, file), "utf8"))?.[1];
    assert.ok(fill, `${file} names the blue for fills`);
    assert.ok(1.05 / (light(fill) + 0.05) >= 4.5, `${file}: ${fill} under white`);
  }
  // Every rule of every page. Only the bars of the wave have no words in them.
  const lighter = [];
  for (const file of ["site.css", ...walk(ROOT)])
    for (const rule of readFileSync(join(ROOT, file), "utf8").split("}")) {
      const open = rule.lastIndexOf("{");
      if (open < 0 || !/background(-color)?:[^;]*(var\(--blue\)|#3080ff)/i.test(rule.slice(open))) continue;
      const name = rule.slice(rule.lastIndexOf("\n", open) + 1, open).trim();
      if (name !== ".wave i") lighter.push(`${file}: ${name.slice(-90)}`);
    }
  assert.deepEqual(lighter, []);
});
