// The demo's cast: one story, told the same way on every screen. A bakery is
// launching its online store, and nine agents are working on it. The app's own
// sample data (src/lib/dev/mock*.ts, src/lib/terminal/demo.ts) supplies the
// behaviour; this file swaps what it says.
//
// Every swap must match. When the app's sample data changes, the build stops
// and names the swap to fix, so nothing half-translated ships.

export const FORBIDDEN = ["voice-flow", "cadence-ios", "jira", "oxygen", "mushies", "Pubba", "loudticity", "Maxwell", "relay-server", "spike/", "Wiring the terminal", "api/telemetry"];

const now = "now";
const secs = (n) => `Math.floor(Date.now()/1000)-${n}`;
const agent = (key, name, title, cli, status, latest, ago) =>
  `{ key: ${JSON.stringify(key)}, name: ${JSON.stringify(name)}, title: ${JSON.stringify(title)}, cli: ${JSON.stringify(cli)}, status: ${JSON.stringify(status)}, latest: ${JSON.stringify(latest)}, preview: null, last_used: ${secs(ago)} }`;

const OVERVIEW = `let continuousState: import("../continuous/types").Snapshot = {
  active: true, heard: "And let people add a note to the baker.", pending: "And let people add a note to the baker.", checking: false, error: null,
  requests: [
    { id: 1, text: "Add Apple Pay to the checkout.", phase: "started", target: "Checkout", key: "fleet-1", error: null },
    { id: 2, text: "Find out why order emails arrive late.", phase: "sent", target: "Emails", key: "fleet-2", error: null },
  ],
  agents: [
    ${[
      agent("fleet-1", "Checkout", "Apple Pay on the checkout", "claude", "working", "Added the Apple Pay button above the card form.\nChecking it on a narrow phone screen.\n⏺ Edit(src/checkout/PayButton.tsx)", 20),
      agent("fleet-2", "Emails", "Order emails go out on time", "codex", "idle", "Found it: the queue waited for a full batch.\n\n24 tests passed · 0 failed\nEmails now leave within 5 seconds.", 400),
      agent("fleet-3", "Gift cards", "Ready for your decision", "claude", "needs you", "Gift cards work from purchase to checkout. Should they expire after 12 months?", 90),
      agent("herdr:w1:p1", "Orders", "Moving orders to the new table", "claude", "working", "⏺ Bash(pnpm db:migrate --dry-run)\n  ⎿ 3 migrations pending", 5),
      agent("herdr:w1:p2", "Help", "Delivery and returns guide", "gemini", "working", "⏺ Read(docs/delivery/zones.md)", 50),
      agent("herdr:w1:p3", "Delivery", "Same-day delivery zones", "codex", "working", "⏺ WebSearch(same-day courier API pricing)", 700),
      agent("herdr:w2:p1", "Invoices", "Invoice rounding", "claude", "idle", "Rounding now happens once, at the invoice total.", 5000),
      agent("herdr:w2:p2", "Icons", "Tidy the icon set", "cursor", "idle", "Removed 14 unused icons.", 90000),
      agent("herdr:w2:p3", "Search", "Find cakes by allergen", "amp", "working", "⏺ Grep(allergens)", 2000),
      agent("director-1", "Director", "The overview", "director", "idle", "Five agents are on the launch. Gift cards is waiting on your call about expiry.", 300),
    ].join(",\n    ")},
  ],
  summary: {
    done: [
      { text: "Order emails leave within 5 seconds. They were waiting for a full batch.", agent: "Emails", key: "fleet-2" },
      { text: "The Apple Pay button is on the checkout page.", agent: "Checkout", key: "fleet-1" },
      { text: "Invoice totals round once, at the end.", agent: "Invoices", key: "herdr:w2:p1" },
    ],
    decisions: [
      { text: "Send each order email on its own instead of in batches.", agent: "Emails", key: "fleet-2" },
      { text: "Orders move to a new table instead of widening the old one.", agent: "Orders", key: "herdr:w1:p1" },
    ],
    updated_at: Math.floor(Date.now()/1000),
  },
};
(window as any).__emit = emit;
`;

const MOCK_TAURI = [
  [/let continuousState: [\s\S]*?\n};\n/, OVERVIEW],
  // Sessions
  [`display_name: "voice-flow",\n    config: { name: "voice-flow", display_name: "voice-flow", working_dir: "/Users/max/Developer/voice-flow"`, `display_name: "Photos",\n    config: { name: "photos", display_name: "Photos", working_dir: "/Users/max/bakery"`],
  [`last_assistant_message: "Done — the popover now streams replies and folds tool calls."`, `last_assistant_message: "All 86 product photos are resized. The shop page loads in 0.9 seconds."`],
  [`display_name: "jira-mcp",\n    config: { name: "jira-mcp", display_name: "jira-mcp", working_dir: "/Users/max/Developer/jira-mcp"`, `display_name: "Orders",\n    config: { name: "orders", display_name: "Orders", working_dir: "/Users/max/bakery"`],
  [`pending_prompts: ["Then fix whatever is flaky"],\n    current_activity: "Running pytest"`, `pending_prompts: ["Then add the refund column"],\n    current_activity: "Running pnpm db:migrate"`],
  [`display_name: "Frontend",\n    config: { name: "frontend", display_name: "Frontend"`, `display_name: "Checkout",\n    config: { name: "checkout", display_name: "Checkout"`],
  [`branch: "cadence/frontend-abc"`, `branch: "cadence/apple-pay"`],
  [`command: "cd ~/Developer/web && pnpm test --run 2>&1 | tail -40", description: "Run the test suite"`, `command: "pnpm test checkout", description: "Run the checkout tests"`],
  [`summary: "$ cd ~/Developer/web && pnpm test --run 2>&1 | tail -40\\n\\nRun the test suite"`, `summary: "$ pnpm test checkout\\n\\nRun the checkout tests"`],
  [`display_name: "Backend",\n    config: { name: "backend", display_name: "Backend"`, `display_name: "Order emails",\n    config: { name: "order-emails", display_name: "Order emails"`],
  [`last_assistant_message: "All 42 tests pass. Want me to open the PR?"`, `last_assistant_message: "Order emails leave within 5 seconds now. All 42 tests pass. Want me to open the PR?"`],
  [`last_assistant_message: "Frontend is on the auth form, Backend is running tests."`, `last_assistant_message: "Checkout is adding Apple Pay. Order emails is finished."`],
  [`    "> Redesign the popover chat so replies stream in and tool calls are folded.",`, `    "> Resize the product photos so the shop page loads fast.",`],
  [/    "I'll look at the current popover first[\s\S]*?same thread into the dashboard lane\?",/, `    "All 86 product photos are resized. The shop page loads in 0.9 seconds.",`],
  // Agents in terminals
  [/const herdrAgents: any\[\] = \[[\s\S]*?\n\];/, `const herdrAgents: any[] = [
  { pane_id: "w1:p1", workspace: "bakery", label: "gift-cards", kind: "codex", status: "blocked", cwd: "/Users/max/bakery", machine: "local", last_lines: ["› Add gift cards to the store", "Gift cards work from purchase to checkout. Should they expire?", "❯ 1. Never", "  2. After 12 months"], question: { prompt: "Gift cards work from purchase to checkout. Should they expire?", options: ["Never", "After 12 months"], kind: "numbered" }, updated_at: now - 30_000 },
  { pane_id: "w2:p1", workspace: "bakery", label: "help-pages", kind: "opencode", status: "working", cwd: "/Users/max/bakery", machine: "local", last_lines: ["› Write the delivery and returns guide", "✻ Working…"], question: null, updated_at: now - 8_000 },
  { pane_id: "w3:p1", workspace: "bakery", label: "nightly-backup", kind: "claude", status: "idle", cwd: "/home/max/bakery", machine: "Mac mini", last_lines: ["Last night's backup finished. 1.2 GB, 4 minutes."], question: null, updated_at: now - 120_000 },
];`],
  // What Cadence learned
  [`"run-only-relevant-tests", "voice-flow"`, `"run-only-relevant-tests", "bakery"`],
  [`"permission:pnpm test@shop", 0, 34, 34, 0, 36, 36`, `"permission:pnpm test@bakery", 0, 34, 34, 0, 36, 36`],
  [`"permission:cargo test@voice-flow", 1, 41`, `"permission:pnpm build@bakery", 1, 41`],
  [`"question:scope@voice-flow"`, `"question:scope@bakery"`],
  [`{ name: "shop", path: "/Users/max/shop", goal: "Launch the store with checkout that just works, on web and mobile."`, `{ name: "bakery", path: "/Users/max/bakery", goal: "Open the online store before the holidays."`],
  [`      { name: "voice-flow", path: "/Users/max/voice-flow", goal: "Cadence runs your agents on your judgment while you're away.", done_when: null, priority: "now", line: "before_push", source: "you", updated_at: now },\n`, ``],
  [`agent: "Frontend", prompt: "Allow run pnpm test?"`, `agent: "Checkout", prompt: "Run pnpm test"`],
  [`category: "permission:pnpm test@shop", agent`, `category: "permission:pnpm test@bakery", agent`],
  // For you
  [`why: "It's open in your TODO.md, and you said you'd come back to it."`, `why: extra.why ?? "It's open in your TODO.md, and you said you'd come back to it."`],
  [`task("p:shop:a1", "shop", "Add Apple Pay to checkout", "proposed")`, `task("p:shop:a1", "bakery", "Email people who left a cake in their cart", "proposed", { why: "31 carts were abandoned this month and nothing follows up. Order emails already work, so this is one more template." })`],
  [`task("p:shop:m1", "shop", "Build the order history screen", "proposed", {`, `task("p:shop:m1", "bakery", "Let customers reorder in one tap", "proposed", { why: "4 in 10 orders repeat an earlier one, and customers rebuild the cart by hand every time.",`],
  [`task("p:voice-flow:b2", "voice-flow", "Reposition landing copy around one inbox", "proposed", { score: 0.5, sources: [{ kind: "tracker", label: "TODO-one-parity.md", quote: "| 9 | Landing copy: every agent, one inbox | ⏳ |" }] })`, `task("p:bakery:b2", "bakery", "Shrink the photos on the cake pages", "proposed", { why: "The wedding cake page is 11 MB and takes 6 seconds on a phone.", score: 0.5 })`],
  [`"Fix the cart badge count"`, `"Fix the cart badge count"`],
  [`category: "start@shop", project: "shop"`, `category: "start@bakery", project: "bakery"`],
  [`prompt: "Allow cargo test?", category: "permission:cargo test@voice-flow"`, `prompt: "Allow pnpm build?", category: "permission:pnpm build@bakery"`],
  [`{ category: "permission:cargo test@voice-flow", risk: 0`, `{ category: "permission:pnpm build@bakery", risk: 0`],
  [`"permission:git push@voice-flow"`, `"permission:git push@bakery"`],
  [`"question:color@voice-flow", risk: 1, total: 6, answered: 6, top_answer: "Keep the teal"`, `"question:color@bakery", risk: 1, total: 6, answered: 6, top_answer: "Keep the pink"`],
  [`"plan:plan@oxygen"`, `"plan:plan@bakery"`],
  [`"permission:edit@mushies"`, `"permission:edit@blog"`],
  [`handed: ["permission:cargo test@voice-flow"]`, `handed: ["permission:pnpm build@bakery"]`],
  [/target: "voice-flow-06"/g, `target: "Orders"`],
  [/target: "voice-flow"/g, `target: "Orders"`],
  [`return [{ who: "Pubba's iPhone", since: Date.now() - 90_000, idle_ms: 400 }];`, `return [];`],
];

const DRIVE = [
  [/const texts: Record<string, string> = \{[\s\S]*?\n\};/, `const texts: Record<string, string> = {
  "store/order-emails.md": "# Order emails\\nEvery order sends one email the moment it's paid.\\n\\n## Timing\\nEmails leave within 5 seconds.\\nRetry after 1, 5 and 30 minutes.\\nAfter 3 tries the order is flagged for the baker.\\n\\n## Pickup\\nPickup orders say the time and the shop's address.\\n",
  "store/delivery-rules.md": "free_over: 40\\nsame_day_before: 11:00\\nradius_km: 8\\nclosed: sunday\\n",
  "store/opening-hours.yaml": "mon_fri: 07:00-18:00\\nsat: 08:00-16:00\\nsun: closed\\n",
  "data/cakes.csv": "name,price,allergens\\nCarrot cake,38,nuts\\nLemon tart,29,\\nBlack forest,42,dairy\\n",
  "data/customers.csv": "name,orders\\nAna,12\\nLi,7\\n",
  "notes/checkout.md": "# Apple Pay on the checkout\\n\\n## Goal\\nLet people pay with Apple Pay on iPhone and Mac.\\n\\n## Where it stands\\n- The button is live above the card form.\\n- 12 new tests pass.\\n\\n## Waiting on you\\n- Gift cards: should they expire after 12 months?\\n\\n## Next step\\nTake gift cards at checkout.\\n\\n## Branch\\napple-pay, 2 uncommitted files\\n",
  "notes/order-emails.md": "# Order emails: done\\nEmails leave within 5 seconds. Next: the cart reminder.\\n",
  "notes/search.md": "# Search: done\\nCustomers can filter 86 cakes by allergen.\\n",
  "launch-plan.md": "# Launch plan\\n1. Apple Pay\\n2. Gift cards\\n3. Open on December 20\\n",
};`],
  [/let files: any\[\] = \[[\s\S]*?\n\];/, `let files: any[] = [
  { path: "store/order-emails.md", size: 6144, by: agent("Checkout"), device: "Mac Studio", at_ms: m(0.1), conflict: false },
  { path: "store/delivery-rules.md", size: 2048, by: agent("Delivery"), device: "MacBook Pro", at_ms: m(0.2), conflict: !q.has("nodriveconflict") },
  { path: "store/opening-hours.yaml", size: 1024, by: you, device: "MacBook Pro", at_ms: m(120), conflict: false },
  { path: "store/storefront.png", size: 1_468_000, by: phone, device: "iPhone", at_ms: m(9), conflict: false },
  { path: "data/cakes.csv", size: 18_400, by: agent("Search"), device: "Mac mini", at_ms: m(0.4), conflict: false },
  { path: "data/customers.csv", size: 3_100, by: agent("Search"), device: "Mac mini", at_ms: m(30), conflict: false },
  { path: "notes/checkout.md", size: 900, by: agent("Checkout"), device: "Mac Studio", at_ms: m(60), conflict: false },
  { path: "notes/order-emails.md", size: 800, by: agent("Order emails"), device: "MacBook Pro", at_ms: m(62), conflict: false },
  { path: "notes/search.md", size: 700, by: agent("Search"), device: "Mac mini", at_ms: m(70), conflict: false },
  { path: "launch-plan.md", size: 9_200, by: agent("Help pages"), device: "Mac mini", at_ms: m(65), conflict: false },
];`],
  [`path: "old/notes-draft.md", at_ms: m(300), size: 1200, by: agent("docs"), device: "Gaming PC"`, `path: "old/menu-draft.md", at_ms: m(300), size: 1200, by: agent("Help pages"), device: "Mac mini"`],
  [`path: "specs/retry-v1.md"`, `path: "store/delivery-v1.md"`],
  [/const conflict = \{[\s\S]*?\n\};/, `const conflict = {
  path: "store/delivery-rules.md",
  theirs_rev: 41,
  theirs_by: agent("Delivery"),
  theirs_device: "MacBook Pro",
  ours_by: agent("Checkout"),
  ours_hash: "a",
  theirs_hash: "b",
  text: true,
  pieces: [
    { kind: "disputed", base: "free_over: 50\\n", ours: "free_over: 50\\nsame_day_before: 11:00\\n", theirs: "free_over: 40\\n" },
    { kind: "same", text: "radius_km: 8\\nclosed: sunday\\n" },
  ],
  at_ms: m(0.5),
};`],
  [`["Replays are idempotent by event id.", "A replay never charges twice.", "Alerts go to #payments after 2 failures."]`, `["Gift orders hide the price.", "Cancelled orders send one email, not two.", "The baker gets a copy of every custom order."]`],
  [/path: "specs\/api-notes\.md", by: agent\("checkout-page"\)/, `path: "store/order-emails.md", by: agent("Checkout")`],
  [/path: "specs\/retry-policy\.md", by: agent\("webhooks"\)/, `path: "store/delivery-rules.md", by: agent("Delivery")`],
  [/path: "fixtures\/events\.csv", by: agent\("search-index"\)/, `path: "data/cakes.csv", by: agent("Search")`],
  [`texts["specs/api-notes.md"].split("\\n## Checkout")`, `texts["store/order-emails.md"].split("\\n## Pickup")`],
  [`texts["specs/api-notes.md#live"] = base`, `texts["store/order-emails.md#live"] = base`],
  [`texts[args.path === "specs/api-notes.md" && texts["specs/api-notes.md#live"] ? "specs/api-notes.md#live" : args.path]`, `texts[args.path === "store/order-emails.md" && texts["store/order-emails.md#live"] ? "store/order-emails.md#live" : args.path]`],
  [`return ["max_attempts: 8\\nalert_after: 2\\n"]`, `return ["free_over: 40\\nsame_day_before: 11:00\\n"]`],
  [/agent\("webhooks"\)/g, `agent("Order emails")`],
  [/agent\("checkout-page"\)/g, `agent("Checkout")`],
  [/Maxwell's MacBook Pro/g, `MacBook Pro`],
  [/device: "Studio"/g, `device: "Mac Studio"`],
];

const TERMINAL = [
  // The story in each pane
  [/const CLAUDE_RUNTIME = \[[\s\S]*?\n  box\(\n/, `const CLAUDE_RUNTIME = [
  box([\`\${c.orange("✻")} Welcome to \${c.bold("Claude Code")}\`, "", c.gray("cwd: ~/bakery")], 54, c.orange),
  "",
  \`\${c.gray(">")} Let customers save an address, then run the migration.\`,
  "",
  \`\${c.green("⏺")} I'll read how orders store an address first.\`,
  "",
  \`\${c.green("⏺")} \${c.bold("Read")}(src/orders/schema.ts)\`,
  \`  \${c.gray("⎿  Read 212 lines")}\`,
  "",
  \`\${c.green("⏺")} \${c.bold("Update")}(src/orders/schema.ts)\`,
  \`  \${c.gray("⎿  Updated with 9 additions and 2 removals")}\`,
  \`     \${c.gray("41")} \${c.green("+  addressId: text('address_id'),")}\`,
  \`     \${c.gray("42")} \${c.green("+  note: text('note_to_baker'),")}\`,
  \`     \${c.gray("43")} \${c.red("-  address: text('address'),")}\`,
  "",
  \`\${c.green("⏺")} The orders table needs the new columns.\`,
  "",
  box(
`],
  [/const CARGO_LINES = \[[\s\S]*?\n\];/, `const CARGO_LINES = [
  "running 118 tests",
  " ✓ cart adds and removes cakes",
  " ✓ cart keeps a note to the baker",
  " ✓ checkout shows Apple Pay",
  " ✓ checkout falls back to a card",
  " ✓ delivery is free over 40",
  " ✓ delivery stops past 8 km",
  " ✓ gift cards pay part of an order",
  " ✓ gift cards never go below zero",
  " ✓ order email within 5 seconds",
  " ✓ order email retries three times",
  " ✓ search filters by allergen",
  " ✓ search finds cakes with a typo",
  " ✓ invoices round once",
  " ✓ refunds return to the same card",
  " ✓ closed days take no orders",
];`],
  [/const CARGO = \[[\s\S]*?\n\]\.join\(nl\);/, `const CARGO = [
  \`\${prompt("~/bakery")}pnpm test\`,
  "",
  ...CARGO_LINES.slice(0, 9).map((l) => l.replace("✓", c.green("✓"))),
].join(nl);`],
  // The third pane is Codex in its terminal, beside Claude's chat.
  [/const SHELL = \[[\s\S]*?\n\]\.join\(nl\);/, `const SHELL = [
  box([\`\${c.bold(">_ OpenAI Codex")}\`, "", c.gray("directory: ~/bakery")], 34, c.gray),
  "",
  \`\${c.bold("›")} Suggest addresses as they type.\`,
  "",
  \`\${c.gray("•")} \${c.bold("Explored")}\`,
  \`  \${c.gray("└")} \${c.cyan("Read")} Address.tsx, schema.ts\`,
  "",
  \`\${c.gray("•")} \${c.bold("Added")} AddressSearch.tsx \${c.green("+64")}\`,
  \`    \${c.green("12 + const found =")}\`,
  \`    \${c.green("13 +   useAddresses(typed)")}\`,
].join(nl);
/** What Codex goes on to do: when, and its lines. */
const CODEX_WORKS: [number, string[]][] = [
  [2200, ["", \`\${c.gray("•")} \${c.bold("Edited")} Address.tsx \${c.green("+9")} \${c.red("-2")}\`]],
  [5200, ["", \`\${c.gray("•")} \${c.bold("Ran")} pnpm vitest run AddressSearch\`]],
  [7000, [\`  \${c.gray("└ 6 passed, 0 failed")}\`]],
  [9600, ["", \`\${c.gray("•")} They show up after 3 letters.\`, "  Return picks the first one."]],
];`],
  [/const CODEX = \[[\s\S]*?\n\]\.join\(nl\);/, `const CODEX = [
  \`\${c.bold(">_ OpenAI Codex")}\`,
  "",
  \`\${c.cyan("user")}\`,
  "Order emails arrive late. Find out why and fix it.",
  "",
  \`\${c.magenta("thinking")}\`,
  c.gray("The queue waits for a full batch of 20 before it sends anything."),
  "",
  \`\${c.green("•")} Edited \${c.bold("src/email/queue.ts")} \${c.green("+14")} \${c.red("-3")}\`,
  \`\${c.green("•")} Ran \${c.bold("pnpm test email")}\`,
  \`  \${c.gray("└ 24 passed, 0 failed")}\`,
  "",
  \`\${c.cyan("codex")}\`,
  "Fixed. Each email now leaves on its own, within 5 seconds of the order.",
  "Added a test that places one order and checks the clock.",
  "",
  \`\${c.gray("▌")} \${c.gray("Ask Codex to do anything")}\`,
].join(nl);`],
  [/const PI = \[[\s\S]*?\n\]\.join\(nl\);/, `const PI = [
  \`\${c.gray(">")} keep going\`,
  "",
  \`\${c.green("⏺")} Picking up saved addresses from your MacBook Pro.\`,
  "  The migration ran and 118 tests pass. The address form is next.",
  "",
  \`\${c.green("⏺")} \${c.bold("Write")}(src/checkout/AddressForm.tsx)\`,
  \`  \${c.gray("⎿  Wrote 96 lines")}\`,
  "",
  \`\${c.green("⏺")} \${c.bold("Bash")}(pnpm test address)\`,
  \`  \${c.gray("⎿  9 passed (4 new)")}\`,
  "",
  \`\${c.orange("✻")} \${c.orange("Adding it to the checkout…")}\`,
].join(nl);`],
  ["max@devbox", "max@mac-mini"],
  [`c.blue("~/relay-server")`, `c.blue("~/bakery")`],
  ["Ship the push notification batching to main.", "Ship the delivery zones to main."],
  ["Tests pass (212). Changes are on ${c.cyan(\"batch-push\")}.", "Tests pass (118). Changes are on ${c.cyan(\"delivery-zones\")}."],
  [/git push origin batch-push:main/g, "git push origin delivery-zones:main"],
  [/const LOGS = \[[\s\S]*?\n\]\.join\(nl\);/, `const LOGS = [
  c.gray("09:41:02") + " store    listening on http://127.0.0.1:4000",
  c.gray("09:41:07") + " order    #2041 paid, 2 cakes",
  c.gray("09:41:09") + " email    #2041 sent in 1.8 s",
  c.gray("09:43:40") + " order    #2042 paid, 1 lemon tart",
  c.gray("09:43:42") + " email    #2042 sent in 2.1 s",
].join(nl);`],
  // Panes
  [`"Claude · decision card", "~/code/voice-flow-runtime"`, `"Claude · Addresses", "~/bakery"`],
  [`summary: "Adding the table that records each decision. The schema is written; it is waiting on your OK to run the migration on dev.", recap: "Wrote the decisions table and its migration. Run it on dev?"`, `summary: "Letting customers save an address. The columns are written; it is waiting on your OK to run the migration on dev.", recap: "Wrote the address columns and their migration. Run it on dev?"`],
  [`"cargo test", "~/code/voice-flow-runtime/crates/cadence-runtime"`, `"pnpm test", "~/bakery"`],
  [`mk("p3", "zsh", "~/code/voice-flow-runtime", "idle"), text: SHELL, shell: { cwd: "~/code/voice-flow-runtime", branch: "spike/cadence-runtime", line: "" }`, `mk("p3", "Codex · Address search", "~/bakery", "working", { agent: "codex", msg: "Editing the checkout" }), text: SHELL`],
  [`"runtime log", "~/code/voice-flow-runtime"`, `"store log", "~/bakery"`],
  [`"Codex · dictation pause", "~/code/voice-flow-dictation"`, `"Codex · Order emails", "~/bakery-emails"`],
  [`summary: "Fixed dictation cutting off after a two-second pause. Tests pass and the change is in the Inbox for you to look at."`, `summary: "Order emails now leave within 5 seconds. Tests pass and the change is ready for you to look at."`],
  [`"Pi · key bar", "~/code/cadence-ios", "idle", { agent: "pi" }`, `"Claude · Address form", "~/bakery", "working", { agent: "claude", machine: "Mac mini", msg: "Adding it to the checkout" }`],
  [`"Claude · push batching", "~/relay-server", "blocked", { agent: "claude", machine: "devbox"`, `"Claude · Delivery zones", "~/bakery", "blocked", { agent: "claude", machine: "Mac mini"`],
  // Claude's chat on the left; Codex's terminal over the tests on the right.
  [`ratio: 0.56, a: leaf("p1"), b: { type: "split", dir: "vertical", ratio: 0.55, a: leaf("p2"), b: leaf("p3") }`, `ratio: 0.54, a: leaf("p1"), b: { type: "split", dir: "vertical", ratio: 0.56, a: leaf("p3"), b: leaf("p2") }`],
  [`    // Cadence's countdowns.\n`, `    for (const [at, lines] of CODEX_WORKS) setTimeout(() => this.emit({ type: "output", pane: "p3", data: nl + lines.join(nl) }), at);
    setTimeout(() => this.emit({ type: "pane", pane: { ...this.model!.panes.p3, state: "done", msg: "Finished" } }), 9700);
    // Cadence's countdowns.\n`],
  // One pane fewer on screen: the minimised log.
  [/floating: \[\{ pane_id: "p4"[^\]]*\]/, `floating: []`],
  // Sidebar
  [/m\.projects = \[[\s\S]*?\n  \];/, `m.projects = [
    {
      id: "bakery",
      name: "bakery",
      root: "~/bakery",
      worktrees: [
        { id: "b-main", branch: "main", path: "~/bakery", main: true },
        { id: "b-addr", branch: "saved-addresses", path: "~/bakery-addresses", main: false },
        { id: "b-mail", branch: "order-emails", path: "~/bakery-emails", main: false },
      ],
      tray: 1,
      proposals: 2,
    },
    { id: "bakery-mini", name: "bakery", root: "Mac mini:~/bakery", machine: "Mac mini", worktrees: [{ id: "mini-addr", branch: "saved-addresses", path: "Mac mini:~/bakery", main: true }, { id: "mini-zones", branch: "delivery-zones", path: "Mac mini:~/bakery-zones", main: false }] },
  ];`],
  [`label: "runtime",\n      project: "voice-flow",\n      worktree: "vf-runtime"`, `label: "Addresses",\n      project: "bakery",\n      worktree: "b-addr"`],
  [`label: "dictation", project: "voice-flow", worktree: "vf-dictation"`, `label: "Order emails", project: "bakery", worktree: "b-mail"`],
  [`label: "ios", project: "cadence-ios", worktree: "ios-main"`, `label: "Address form", project: "bakery-mini", worktree: "mini-addr"`],
  [`label: "relay", project: "relay-server", worktree: "relay-main"`, `label: "Delivery zones", project: "bakery-mini", worktree: "mini-zones"`],
  [`why: "You said yes to db:migrate on dev 14 times out of 14. Never on prod.",\n      at: now + 9_000`, `why: "You said yes to this 14 times out of 14.",\n      at: now + 8_000`],
  [`CARGO_LINES[i].replace(" ok", \` \${c.green("ok")}\`)`, `CARGO_LINES[i].replace("✓", c.green("✓"))`],
  [`\${nl}\${nl}test result: \${c.green("ok")}. 118 passed; 0 failed\${nl}\${prompt("~/code/voice-flow-runtime/crates/cadence-runtime", "spike/cadence-runtime")}`, `\${nl}\${nl} \${c.green("118 passed")}, 0 failed\${nl}\${prompt("~/bakery")}`],
  [`["Cargo.toml", "CONTEXT.md", "crates", "docs", "package.json", "src", "src-tauri"]`, `["README.md", "docs", "migrations", "package.json", "public", "src"]`],
  [`project: at?.project ?? "voice-flow", worktree: at?.worktree ?? "vf-main"`, `project: at?.project ?? "bakery", worktree: at?.worktree ?? "b-main"`],
  [`from?.cwd ?? "~/code/voice-flow-runtime"`, `from?.cwd ?? "~/bakery"`],
  [`cwd.includes("runtime") ? "spike/cadence-runtime" : undefined`, `cwd === "~/bakery" ? "saved-addresses" : undefined`],
  // After the migration the agent finishes in its chat (bridge.js), so the window ends a step further on.
  [`      delete this.model!.decisions[pane];
      this.emit({ type: "decision", pane, decision: null });
    }, 1600);`, `      delete this.model!.decisions[pane];
      this.emit({ type: "decision", pane, decision: null });
    }, 1600);
    if (yes && pane === "p1") void (window as any).__demoAnswered().then(() => {
      this.emit({ type: "pane", pane: { ...this.model!.panes[pane], state: "done", msg: "Finished" } });
    });`],
  ["Applied 2 migrations (0007_decision_answered_by, 0008_index)", "Applied 2 migrations (0007_saved_addresses, 0008_index)"],
];

const CHAT = [
  [/\/Users\/max\/Developer\/voice-flow\/src\/App\.svelte/g, "/Users/max/bakery/src/App.tsx"],
];

const BY_FILE = {
  "src/lib/dev/mockChatLog.ts": CHAT,
  "src/lib/dev/mockTauri.ts": MOCK_TAURI,
  "src/lib/dev/mockDrive.ts": DRIVE,
  "src/lib/terminal/demo.ts": TERMINAL,
};

export function recast(file, code) {
  const swaps = BY_FILE[file];
  if (!swaps) return file.endsWith(".ts") || file.endsWith(".svelte") ? { code, map: null } : null;
  for (const [from, to] of swaps) {
    const hit = typeof from === "string" ? code.includes(from) : new RegExp(from.source, from.flags).test(code);
    if (!hit) throw new Error(`${file}: sample data changed, fix this swap in cast.mjs:\n  ${String(from).slice(0, 160)}`);
    code = code.replace(from, () => to);
  }
  return { code, map: null };
}
