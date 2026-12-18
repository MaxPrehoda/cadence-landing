// The last step for a docs page, after marked has turned its .md into HTML.
// docs.html runs it in the browser and scripts/build-docs.mjs runs it when the
// pages are built, so links work on first load and after navigation.
(function (root, make) {
    if (typeof module === 'object' && module.exports) module.exports = make();
    else Object.assign(root, make());
})(typeof self === 'undefined' ? this : self, function () {
    const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const slug = (html) => plain(html).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part';
    function finishDoc(html) {
        const used = new Set();
        return html
            .replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, n, inner) => {
                const base = slug(inner);
                let id = base;
                for (let suffix = 2; used.has(id); suffix++) id = base + '-' + suffix;
                used.add(id);
                return `<h${n} id="${id}">${inner}</h${n}>`;
            })
            .replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');
    }
    return { finishDoc, plainText: plain };
});
