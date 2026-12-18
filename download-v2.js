// Dynamically populate download section from GitHub Releases API
async function loadDownloadLinks() {
    const REPO = 'MaxPrehoda/cadence-landing';

    try {
        const windows = navigator.userAgentData?.platform === 'Windows' || /Windows NT/.test(navigator.userAgent);
        const release = windows ? 'tags/v0.28.4' : 'latest';
        const response = await fetch(`https://api.github.com/repos/${REPO}/releases/${release}`);
        if (!response.ok) throw new Error('Release not found');

        const data = await response.json();
        const version = data.tag_name;
        const releaseDate = new Date(data.published_at).toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric'
        });
        const releaseUrl = data.html_url;
        const assets = data.assets;

        // Find assets by architecture
        const arm64Asset = assets.find(a =>
            (a.name.includes('aarch64') || a.name.includes('arm64')) && a.name.endsWith('.dmg')
        );
        const x64Asset = assets.find(a =>
            (a.name.includes('x64') || a.name.includes('x86_64')) && a.name.endsWith('.dmg')
        );

        // Header version badge
        const headerVersion = document.getElementById('header-version');
        if (headerVersion) headerVersion.textContent = version;

        // Once Cadence for Windows is out (platform.js sets winLive), a
        // Windows visitor sees the installer's details in the same card.
        const root = document.documentElement.dataset;
        const setupAsset = assets.find(a =>
            (a.name.includes('x64') || a.name.includes('x86_64')) && a.name.endsWith('-setup.exe')
        );
        if (root.os === 'windows' && root.winLive === '1') {
            if (setupAsset) populateCard('arm64', setupAsset, version, releaseDate, releaseUrl, 'Windows x64');
            else {
                // No installer on this release: don't describe the Mac file.
                const title = document.getElementById('arm64-title');
                const file = document.getElementById('arm64-file');
                if (title) title.textContent = 'Cadence for Windows';
                if (file) file.textContent = 'x64 installer';
            }
            return;
        }

        // Populate Apple Silicon card
        if (arm64Asset) {
            populateCard('arm64', arm64Asset, version, releaseDate, releaseUrl);
        }

        // Populate Intel card
        if (x64Asset) {
            populateCard('x64', x64Asset, version, releaseDate, releaseUrl);
        }

    } catch (error) {
        console.error('Failed to load release:', error);
        // Cards keep their placeholder state, download buttons point to releases page
    }
}

function populateCard(arch, asset, version, releaseDate, releaseUrl, labelOverride) {
    const title = document.getElementById(`${arch}-title`);
    const file = document.getElementById(`${arch}-file`);
    const size = document.getElementById(`${arch}-size`);
    const date = document.getElementById(`${arch}-date`);
    const notesBtn = document.getElementById(`release-notes-${arch}`);

    const label = labelOverride || (arch === 'arm64' ? 'Apple Silicon' : 'Intel');
    const sizeInMB = (asset.size / (1024 * 1024)).toFixed(1);

    if (title) title.textContent = `Cadence ${version}, ${label}`;
    if (file) file.textContent = asset.name;
    if (size) size.textContent = `${sizeInMB} MB`;
    if (date) date.textContent = releaseDate;
    // The button keeps pointing at /download: that page starts the newest
    // build and walks through the install (platform.js points it at the
    // Windows page on a PC).
    if (notesBtn) notesBtn.href = releaseUrl;
}

// Count download clicks as a Vercel Web Analytics custom event, so ad
// spend can be measured against downloads. `where` is the button's place on
// the page (nav, hero, try, setup, pro, footer, lighthouse).
document.addEventListener('click', (event) => {
    const link = event.target.closest('a[id^="download-"], a[href="/download"]');
    if (link && link.getAttribute('href') !== '/download/windows' && window.va) {
        const where = window.cadenceWhere ? window.cadenceWhere(link) : 'page';
        window.va('event', { name: 'download', data: { arch: link.id ? link.id.replace('download-', '') : 'arm64', where } });
    }
});

loadDownloadLinks();
