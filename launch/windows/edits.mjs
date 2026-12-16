// Every change the site needs on the day Cadence for Windows ships.
// Applied only by scripts/windows-launch.mjs; nothing here is deployed.
//
//   needs:  claims (launch/windows/claims.json) that must be proven on Windows
//           before this text may be published. Unproven: the edit is left out
//           and the page keeps saying "Mac", which stays true.
//   unless: published only while these claims are NOT proven.
//   legal:  terms or privacy policy; needs --with-legal and a human read.
//   all:    the same text appears several times (meta, og, twitter) and every
//           copy changes.
//   {{x}}   a fact from facts.json.
//
// `find` must match the site exactly. `status` reports any that no longer do.

const CORE = ['download', 'hotkey', 'dictation', 'toolbar', 'inbox', 'talk', 'claude'];
const REQ = 'For Mac (macOS 13 or later, Apple Silicon) and Windows ({{minOS}}, {{arch}}).';

const GUIDES = [
    'guides/best-tools-parallel-coding-agents.html', 'guides/claude-code-and-codex-together.html',
    'guides/claude-code-notifications-mac.html', 'guides/claude-code-on-iphone.html',
    'guides/codex-notifications-mac.html', 'guides/coding-agents-on-a-server.html',
    'guides/herdr-mac-app.html', 'guides/offline-dictation-mac.html',
    'guides/run-multiple-claude-code-agents.html', 'guides/voice-control-claude-code.html',
];
const COMPARE = ['compare/claude-squad.html', 'compare/conductor.html', 'compare/one.html', 'compare/index.html'];

// ---- pages replaced or added whole ---------------------------------------
export const pages = [
    { from: 'windows.html', to: 'windows.html', needs: CORE },
    { from: 'docs/windows.md', to: 'docs/windows.md', needs: CORE },
];

// ---- patterns that repeat across many pages ------------------------------
export const rules = [
    {
        name: 'Guides and comparisons: the "Try Cadence" requirements line',
        files: [...GUIDES, ...COMPARE], needs: CORE, atLeast: 12,
        pattern: /Free, no account\. macOS 13 or later on Apple Silicon\./g,
        replace: `Free, no account. ${REQ}`,
    },
    {
        name: 'Guides and comparisons: the Homebrew line is for Macs only',
        files: [...GUIDES, ...COMPARE], needs: CORE, atLeast: 10,
        pattern: /<code>brew install --cask maxprehoda\/tap\/cadence<\/code>/g,
        replace: '<code data-os-only="mac">brew install --cask maxprehoda/tap/cadence</code>',
    },
    {
        name: 'Guides and comparisons: winget line for Windows visitors',
        files: [...GUIDES, ...COMPARE], needs: [...CORE, 'winget'], atLeast: 10,
        pattern: /<code(?: data-os-only="mac")?>brew install --cask maxprehoda\/tap\/cadence<\/code>/g,
        replace: '<code data-os-only="mac">brew install --cask maxprehoda/tap/cadence</code><code data-os-only="windows" hidden>winget install {{wingetId}}</code>',
    },
    {
        name: 'Guides: "Cadence is a free Mac app" becomes "for Mac and Windows"',
        files: GUIDES, needs: CORE, atLeast: 8,
        // Only sentences about Cadence: each starts with the link to the home
        // page, "Our app." or the comparison-table cell.
        pattern: /(<a href="\/">Cadence<\/a>(?: is|,) a free|Our app\. A free|<td>Free) (?:macOS|Mac) app\b/g,
        replace: (_, lead) => `${lead} app for Mac and Windows`,
    },
    {
        name: 'Comparisons: "Cadence is a Mac app" becomes "an app for Mac and Windows"',
        files: COMPARE, needs: CORE, atLeast: 2,
        pattern: /Cadence is a Mac app/g,
        replace: 'Cadence is an app for Mac and Windows',
    },
    {
        name: 'Comparisons: Cadence\'s platform cell',
        files: ['compare/claude-squad.html'], needs: CORE, atLeast: 1,
        pattern: /<td>macOS 13 or later, Apple Silicon only<\/td>/g,
        replace: '<td>macOS 13 or later on Apple Silicon, and {{minOS}} on {{arch}}</td>',
    },
];

// ---- exact edits ----------------------------------------------------------
export const edits = [
    // Switches: the Download button starts serving the installer.
    { file: 'platform.js', needs: CORE, find: 'const WINDOWS_LIVE = false;', replace: 'const WINDOWS_LIVE = true;' },
    { file: 'api/download.js', needs: CORE, find: 'const WINDOWS_LIVE = false;', replace: 'const WINDOWS_LIVE = true;' },

    // ---------------- Home page ----------------
    { file: 'index.html', needs: CORE, all: true,
      find: 'coding agents in one Mac app. See which',
      replace: 'coding agents in one app for Mac and Windows. See which' },
    { file: 'index.html', needs: CORE,
      find: '"operatingSystem": "macOS 13.0+",\n        "processorRequirements": "Apple Silicon",',
      replace: '"operatingSystem": "macOS 13.0+, {{minOS}}",\n        "processorRequirements": "Apple Silicon (Mac), {{arch}} (Windows)",' },
    { file: 'index.html', needs: CORE,
      find: '"description": "A Mac app for running Claude Code,',
      replace: '"description": "An app for Mac and Windows for running Claude Code,' },
    { file: 'index.html', needs: CORE,
      find: '"description": "Cadence Labs builds Cadence, a macOS control layer for AI coding agents."',
      replace: '"description": "Cadence Labs builds Cadence, a control layer for AI coding agents on Mac and Windows."' },
    { file: 'index.html', needs: CORE,
      find: '<p class="fine desk">Free, no account. Needs an Apple Silicon Mac on macOS 13 or later.</p>',
      replace: '<p class="fine desk">Free, no account. Needs <span data-os-only="mac">an Apple Silicon Mac on macOS 13 or later</span><span data-os-only="windows" hidden>{{minOS}}</span>.</p>' },
    { file: 'index.html', needs: CORE,
      find: '<p>Hold Option, talk and let go.',
      replace: '<p>Hold <span data-win="{{hotkey}}">Option</span>, talk and let go.' },
    { file: 'index.html', needs: CORE,
      find: '<h3>Double-tap Option and say what you need done.</h3>',
      replace: '<h3>Double-tap <span data-win="{{hotkey}}">Option</span> and say what you need done.</h3>' },
    { file: 'index.html', needs: CORE,
      find: '<div class="key k1">⌥</div><div class="key k2">⌥</div>',
      replace: '<div class="key k1" data-win="{{hotkey}}">⌥</div><div class="key k2" data-win="{{hotkey}}">⌥</div>' },
    { file: 'index.html', needs: CORE,
      find: '<div class="key">⌥</div>',
      replace: '<div class="key" data-win="{{hotkey}}">⌥</div>' },
    { file: 'index.html', needs: CORE,
      find: '<p class="fine">No account. Apple Silicon, macOS 13 or later.</p>',
      replace: '<p class="fine">No account. <span data-os-only="mac">Apple Silicon, macOS 13 or later</span><span data-os-only="windows" hidden>{{minOS}}</span>.</p>' },
    { file: 'index.html', needs: CORE,
      find: '<summary>Does my voice leave my Mac?</summary><p>No. Your Mac turns speech into text,',
      replace: '<summary>Does my voice leave my computer?</summary><p>No. Your computer turns speech into text,' },
    { file: 'index.html', needs: CORE,
      find: '<p>Not yet. We\'re building it. <a href="/windows">Join the waitlist</a> and you\'ll get one email, the day you can download it.</p>',
      replace: '<p>Yes, for {{minOS}} on {{arch}}. <a href="/windows">Get Cadence for Windows</a>.</p>' },

    // ---------------- Pricing ----------------
    { file: 'pricing.html', needs: CORE,
      find: '<p class="fine">No account. Apple Silicon, macOS 13 or later.</p>',
      replace: '<p class="fine">No account. <span data-os-only="mac">Apple Silicon, macOS 13 or later</span><span data-os-only="windows" hidden>{{minOS}}</span>.</p>' },
    { file: 'pricing.html', needs: CORE,
      find: '<strong>Talk instead of typing.</strong> Hold Option in any app',
      replace: '<strong>Talk instead of typing.</strong> Hold <span data-win="{{hotkey}}">Option</span> in any app' },
    { file: 'pricing.html', needs: CORE,
      find: 'In any app, tap Option twice and say the task.',
      replace: 'In any app, tap <span data-win="{{hotkey}}">Option</span> twice and say the task.' },
    { file: 'pricing.html', needs: [...CORE, 'pro'],
      find: 'Free and Plus run on your Mac.',
      replace: 'Free and Plus run on your computer.' },
    // If the Windows build launches before Pro is proven there, say so where people pay.
    { file: 'pricing.html', needs: CORE, unless: ['pro'],
      find: '<p class="after"><a href="/download">Try Pro free for 14 days.</a>',
      replace: '<p class="after"><strong>Plus and Pro run on the Mac today.</strong> On Windows, everything Cadence does is free.</p>\n<p class="after"><a href="/download">Try Pro free for 14 days.</a>' },

    // ---------------- FAQ ----------------
    { file: 'faq.html', needs: CORE, all: true,
      find: 'Short answers about Cadence, the Mac app for running',
      replace: 'Short answers about Cadence, the app for Mac and Windows for running' },
    { file: 'faq.html', needs: CORE,
      find: '<p>A Mac app for running coding agents',
      replace: '<p>An app for Mac and Windows for running coding agents' },
    { file: 'faq.html', needs: CORE,
      find: `<summary>What Mac do I need?</summary><p>Any Mac with Apple Silicon (M1 or newer) on macOS 13 or later. There's no Intel version.</p>`,
      replace: `<summary>What computer do I need?</summary><p>Any Mac with Apple Silicon (M1 or newer) on macOS 13 or later, or a PC with {{minOS}} on {{arch}}. There's no version for Intel Macs.</p>` },
    { file: 'faq.html', needs: CORE,
      find: `<p>Not yet. We're building it. <a href="/windows">Leave your email</a> and we'll write to you once, the day you can download it.</p>`,
      replace: '<p>Yes, for {{minOS}}. <a href="/windows">Get Cadence for Windows</a>.</p>' },
    { file: 'faq.html', needs: CORE,
      find: `<p><a href="/download">Download Cadence</a>, drag it to Applications and open it.`,
      replace: `<p>On Windows, <a href="/windows">download the installer</a> and run it. On a Mac, <a href="/download">download Cadence</a>, drag it to Applications and open it.` },
    { file: 'faq.html', needs: CORE,
      find: '<p>On your Mac, in <code>~/Library/Application Support/com.cadence.app</code>.</p>',
      replace: '<p>On your computer. On a Mac, in <code>~/Library/Application Support/com.cadence.app</code>. On Windows, in <code>{{dataDir}}</code>.</p>' },
    { file: 'faq.html', needs: CORE,
      find: '<p>Hold Option in any app and speak.',
      replace: '<p>Hold Option ({{hotkey}} on Windows) in any app and speak.' },
    { file: 'faq.html', needs: CORE,
      find: '<p>In any app, tap Option twice and say the task.',
      replace: '<p>In any app, tap Option ({{hotkey}} on Windows) twice and say the task.' },

    // ---------------- Docs (the .md files; the script rebuilds the .html) ----------------
    { file: 'docs/introduction.md', needs: CORE,
      find: 'Cadence is a Mac app that runs your coding agents',
      replace: 'Cadence is an app for Mac and Windows that runs your coding agents' },
    { file: 'docs/installation.md', needs: CORE,
      find: '## What you need\n',
      replace: '> This page is for the Mac. On a PC, see [Cadence on Windows](#/windows).\n\n## What you need\n' },
    { file: 'docs/hotkeys.md', needs: CORE,
      find: "On new installs it's the right Option key.",
      replace: "On new installs it's the right Option key on a Mac and {{hotkey}} on Windows, where shortcuts written here with `⌘` use `Ctrl`. See [Cadence on Windows](#/windows)." },
    { file: 'docs/troubleshooting.md', needs: CORE,
      find: '# Troubleshooting\n',
      replace: '# Troubleshooting\n\nMost of this page is about macOS permissions, which Windows doesn\'t have. For Windows install questions, see [Cadence on Windows](#/windows).\n' },
    { file: 'docs/privacy.md', needs: CORE,
      find: "You don't make a Cadence account. Plus and Pro use a license key.",
      replace: "You don't make a Cadence account. Plus and Pro use a license key.\n\nThis page says \"your Mac\" throughout. The same holds for a Windows PC, where Cadence's files are in `{{dataDir}}`." },
    { file: 'docs/index.json', needs: CORE,
      find: `          "seoTitle": "Install Cadence on your Mac · Cadence Docs"
        },`,
      replace: `          "seoTitle": "Install Cadence on your Mac · Cadence Docs"
        },
        {
          "id": "windows",
          "title": "Cadence on Windows",
          "seoTitle": "Install Cadence on Windows · Cadence Docs"
        },` },
    { file: 'scripts/build-docs.mjs', needs: CORE,
      find: "operatingSystem: 'macOS 13+', applicationCategory",
      replace: "operatingSystem: 'macOS 13+, {{minOS}}', applicationCategory" },
    { file: 'scripts/release-notes.mjs', needs: CORE,
      find: 'the Mac app that puts Claude Code, Codex and your other coding agents in one Inbox.',
      replace: 'the app for Mac and Windows that puts Claude Code, Codex and your other coding agents in one Inbox.' },
    { file: 'scripts/release-notes.mjs', needs: CORE,
      find: "operatingSystem: 'macOS 13+', applicationCategory",
      replace: "operatingSystem: 'macOS 13+, {{minOS}}', applicationCategory" },
    { file: 'scripts/release-notes.mjs', needs: CORE,
      find: 'Free for Apple Silicon Macs on macOS 13 or later. The download is always the newest version.',
      replace: 'Free for Apple Silicon Macs on macOS 13 or later and for {{minOS}} PCs. The download is always the newest version.' },

    // ---------------- Guides and comparisons: one-off sentences ----------------
    { file: 'guides/best-tools-parallel-coding-agents.html', needs: CORE,
      find: '<td>macOS 13+ (Apple Silicon only)</td>',
      replace: '<td>macOS 13+ (Apple Silicon only), {{minOS}}</td>' },
    { file: 'guides/best-tools-parallel-coding-agents.html', needs: CORE,
      find: 'Cadence is Apple Silicon only, and Vibe Island says',
      replace: "Cadence's Mac version is Apple Silicon only, and Vibe Island says" },
    { file: 'guides/best-tools-parallel-coding-agents.html', needs: CORE,
      find: '<th scope="row">You use Windows or Linux</th><td>Orca,',
      replace: '<th scope="row">You use Windows or Linux</th><td>On Windows, Cadence. On either, Orca,' },
    { file: 'guides/herdr-mac-app.html', needs: [...CORE, 'herdr'],
      find: '<td>macOS 13 or later, Apple Silicon</td>',
      replace: '<td>macOS 13 or later, Apple Silicon; also {{minOS}}</td>' },
    { file: 'guides/voice-control-claude-code.html', needs: CORE,
      find: '<td>Apple Silicon, macOS 13 or later</td>',
      replace: '<td>Apple Silicon and macOS 13 or later, or {{minOS}}</td>' },
    { file: 'guides/claude-code-on-iphone.html', needs: [...CORE, 'iphone'],
      find: 'Cadence on an Apple Silicon Mac with macOS 13 or later. The Mac has to be awake, because your agents run there.',
      replace: 'Cadence on an Apple Silicon Mac with macOS 13 or later, or on a {{minOS}} PC. That computer has to be awake, because your agents run there.' },
    { file: 'compare/one.html', needs: CORE, all: true,
      find: 'It runs on Apple Silicon Macs only.',
      replace: 'It runs on Apple Silicon Macs and on {{minOS}} PCs.' },
    { file: 'compare/one.html', needs: CORE, all: true,
      find: 'Cadence has no Intel build.',
      replace: 'Cadence has no Intel Mac build.' },
    { file: 'compare/one.html', needs: CORE,
      find: '<th scope="row">Mac</th><td>macOS 13 or later, Apple Silicon only</td>',
      replace: '<th scope="row">Mac and Windows</th><td>macOS 13 or later on Apple Silicon, and {{minOS}} on {{arch}}</td>' },
    { file: 'compare/conductor.html', needs: CORE,
      find: '<th scope="row">Mac</th><td>macOS 13 or later, Apple Silicon only</td>',
      replace: '<th scope="row">Mac and Windows</th><td>macOS 13 or later on Apple Silicon, and {{minOS}} on {{arch}}</td>' },

    // ---------------- llms.txt, sitemap, README ----------------
    { file: 'llms.txt', needs: CORE,
      find: '> Cadence is a Mac app that runs all your coding agents',
      replace: '> Cadence is an app for Mac and Windows that runs all your coding agents' },
    { file: 'llms.txt', needs: CORE,
      find: '- macOS 13 (Ventura) or later, Apple Silicon only (no Intel build)',
      replace: '- Mac: macOS 13 (Ventura) or later, Apple Silicon only (no Intel build)\n- Windows: {{minOS}} on {{arch}}; installer and what differs from the Mac at https://www.cadencevoice.ai/windows' },
    { file: 'llms.txt', needs: CORE,
      find: '- Windows: a Windows version is being built and is not available yet; there is no Windows download and no release date. Waitlist: https://www.cadencevoice.ai/windows\n',
      replace: '' },
    { file: 'llms.txt', needs: CORE,
      find: '- Signed and notarized by Apple from v0.5.0, so it opens normally on first launch',
      replace: '- The Mac app is signed and notarized by Apple from v0.5.0, so it opens normally on first launch' },
    { file: 'llms.txt', needs: CORE,
      find: '- Dictation: hold Option in any app',
      replace: '- Dictation: hold Option (Mac) or {{hotkey}} (Windows) in any app' },
    { file: 'llms.txt', needs: CORE,
      find: '- Talk: in any app, tap Option twice',
      replace: '- Talk: in any app, tap Option (Mac) or {{hotkey}} (Windows) twice' },
    { file: 'llms.txt', needs: CORE,
      find: '- [Cadence for Windows](https://www.cadencevoice.ai/windows): not released yet; what is being built and the waitlist',
      replace: '- [Cadence for Windows](https://www.cadencevoice.ai/windows): download, install steps, what works on Windows and what differs from the Mac' },
    { file: 'llms.txt', needs: CORE,
      find: 'A free Mac app that runs all your coding agents',
      replace: 'A free app for Mac and Windows that runs all your coding agents' },
    { file: 'sitemap.xml', needs: CORE,
      find: `    <url>
        <loc>https://www.cadencevoice.ai/docs/quickstart</loc>`,
      replace: `    <url>
        <loc>https://www.cadencevoice.ai/docs/windows</loc>
        <changefreq>monthly</changefreq>
        <priority>0.8</priority>
    </url>
    <url>
        <loc>https://www.cadencevoice.ai/docs/quickstart</loc>` },
    { file: 'README.md', needs: CORE,
      find: 'Marketing site, docs and blog for **Cadence**, the macOS app that keeps every coding agent moving from one inbox.',
      replace: 'Marketing site, docs and blog for **Cadence**, the app for Mac and Windows that keeps every coding agent moving from one inbox.' },

    // ---------------- Legal pages (only with --with-legal) ----------------
    { file: 'terms.html', needs: CORE, legal: true, all: true,
      find: 'Cadence terms of service: a free Mac app, provided as-is',
      replace: 'Cadence terms of service: a free app for Mac and Windows, provided as-is' },
    { file: 'terms.html', needs: CORE, legal: true, all: true,
      find: 'The terms for using Cadence, a free Mac app for running coding agents from one Inbox,',
      replace: 'The terms for using Cadence, a free app for Mac and Windows for running coding agents from one Inbox,' },
    { file: 'terms.html', needs: CORE, legal: true,
      find: 'govern your use of Cadence, a macOS control layer for AI coding agents',
      replace: 'govern your use of Cadence, a control layer for AI coding agents on macOS and Windows,' },
    { file: 'terms.html', needs: CORE, legal: true,
      find: '<li>Apple Silicon (M1 or newer); there is no Intel build</li>',
      replace: '<li>Apple Silicon (M1 or newer); there is no Intel build</li>\n                <li>Or <strong>{{minOS}}</strong> on an {{arch}} processor</li>' },
];
