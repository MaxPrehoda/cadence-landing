// Fixed vocabulary only. Never forward URLs, field values, exception messages or DOM text.
(() => {
    if (window.cadenceOutcome) return;
    const seen = new Set();
    function count(name) {
        if (seen.has(name)) return;
        seen.add(name);
        try { window.va?.('event', { name }); } catch { /* analytics cannot block the page */ }
    }
    const allowed = ['link_invalid','link_failed','link_sent','beta_failed','share_failed','download_retry'];
    window.cadenceOutcome = name => { if (allowed.includes(name)) count(name); };
    const path = location.pathname.replace(/\.html$/, '');
    const mobile = /iPhone|iPad|Android|iPod/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent);
    if (path === '/' || path === '/index') count(mobile ? 'home_mobile' : 'home_desktop');
    if (path === '/pricing') {
        count('pricing_view');
        const result = new URLSearchParams(location.search).get('checkout');
        if (['error','slow','cancel'].includes(result)) count('checkout_' + result);
    }
    if (path === '/download' || path === '/windows') count(path === '/download' ? 'mac_install_page' : 'win_install_page');
    // Every email has the same link. No recipient information crosses devices.
    if (!mobile && new URLSearchParams(location.search).get('via') === 'handoff') {
        if (path === '/download') count('handoff_mac_page');
        if (path === '/windows') count('handoff_win_page');
    }
    window.addEventListener('error', () => count('web_error'));
    window.addEventListener('unhandledrejection', () => count('web_rejection'));
    document.addEventListener('click', e => {
        const link = e.target.closest?.('a')?.getAttribute('href');
        if (link === '/download' || link === '/windows' || link === '#maclink') count(mobile ? 'mobile_cta' : 'desktop_cta');
        if (link === '/download/windows') count('win_request');
        if (link === '/download/mac') count('mac_request');
        if (link === '/pricing') count('pricing_intent');
        if (link?.startsWith('/api/checkout?plan=')) count('plan_click');
        if (link === '/docs' || link?.startsWith('/docs/')) count('docs_intent');
    }, true);
    document.addEventListener('play', () => count('video_play'), true);
    document.addEventListener('ended', () => count('video_end'), true);
    for (const [id, name] of [['maclink','handoff'], ['waitlist','beta']]) {
        const form = document.getElementById(id);
        form?.addEventListener('focusin', () => count(name + '_focus'));
        form?.addEventListener('submit', () => count(name + '_submit'));
    }
})();
