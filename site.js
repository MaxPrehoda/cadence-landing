// The bar turns dark once the page moves under it, as on the homepage.
(() => {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const set = () => nav.classList.toggle('solid', scrollY > 40);
    addEventListener('scroll', set, { passive: true }); set();
})();

// Wide tables and code samples scroll sideways. Make that scroll reachable
// from the keyboard, and keep the first column in view while the rest moves.
(() => {
    const labelOf = (el) => {
        if (el.matches('pre')) return 'Code sample, scroll sideways to read the rest';
        const caption = el.querySelector('caption');
        return caption ? caption.textContent.trim() : 'Table, scroll sideways to read the rest';
    };
    const mark = () => {
        document.querySelectorAll('pre, .table-wrap').forEach((el) => {
            const wide = el.scrollWidth > el.clientWidth + 1;
            const more = wide && el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
            el.classList.toggle('is-scrollable', more);
            if (!el.dataset.scrollWatch) {
                el.dataset.scrollWatch = '1';
                el.addEventListener('scroll', mark, { passive: true });
            }
            if (!wide) return;
            if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
            if (!el.hasAttribute('role')) el.setAttribute('role', 'region');
            if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', labelOf(el));
        });
    };
    mark();
    addEventListener('resize', mark);
    new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
})();
