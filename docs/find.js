// Which sections of the docs fit what someone typed. docs.html runs it for the
// search box and tests/docs-search.test.mjs asks it a newcomer's questions.
(function (root, make) {
    if (typeof module === 'object' && module.exports) module.exports = make();
    else Object.assign(root, make());
})(typeof self === 'undefined' ? this : self, function () {
    const low = (t) => t.toLowerCase().replace(/['’]/g, '');
    // "permissions" also finds "permission".
    const stem = (w) => w.length > 4 ? w.replace(/(ss|x|z|ch|sh)es$|(?:s|ing|ed)$/, '$1') : w;
    // Words around the one that counts: "how do I cancel my plan".
    const FILLER = new Set(('a an the my me i im you your it its is isnt are am be not much do does doesnt dont did didnt can cant cannot could wont ' +
        'to of for in on at with from and or so too very how what which where who why when have has had this that there press ' +
        'work works working want need please use').split(' '));
    function wordsOf(q) {
        const typed = low(q).split(/\s+/).map(w => w.replace(/^["“”‘.,?!]+|["“”‘.,?!]+$/g, '')).filter(Boolean);
        const telling = typed.filter(w => !FILLER.has(w));
        return (telling.length ? telling : typed).map(stem);
    }
    // The list as docs/search.json has it, ready to look through.
    const prepare = (list) => list.map(e => ({ ...e, _page: low(e.page), _head: low(e.head), _text: low(e.lines.join('\n')), _also: low(e.also || '') }));

    function find(index, q) {
        const words = wordsOf(q), phrase = low(q.trim());
        if (!words.length) return [];
        const starts = (t, w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t);
        const scored = (all) => {
            const found = [];
            for (const e of index) {
                let score = 0, missed = 0;
                for (const w of words) {
                    // A short word counts where a word starts: "ai" is not in "again".
                    const has = (t) => w.length < 4 ? starts(t, w) : t.includes(w);
                    const n = has(e._text) ? e._text.split(w).length - 1 : 0;
                    const also = starts(e._also, w);
                    const s = (has(e._page) ? (e.head ? 3 : 14) : 0) + (has(e._head) ? 9 : 0) + (also ? 9 : 0) + Math.min(n, 3) + (n && starts(e._text, w) ? 2 : 0);
                    if (!s || (!n && !also && !has(e._head) && e.head)) missed++;
                    else score += s;
                }
                if (all ? missed : missed * 2 > words.length || missed === words.length) continue;
                if (stem(e._head) === words.join(' ') || stem(e._page) === words.join(' ')) score += 8;
                if (words.length > 1 && (e._text.includes(phrase) || e._head.includes(phrase) || e._also.includes(phrase))) score += 8;
                found.push({ e, score, missed });
            }
            return found.sort((a, b) => a.missed - b.missed || b.score - a.score);
        };
        // Places with every word; when there are none, those with at least half of them.
        let found = scored(true);
        if (!found.length && words.length > 1) found = scored(false);
        // No more than two from one page at the top, so one page can't fill the list.
        const seen = {}, top = [], rest = [];
        for (const f of found) ((seen[f.e.id] = (seen[f.e.id] || 0) + 1) <= 2 ? top : rest).push(f.e);
        return [...top, ...rest];
    }
    return { wordsOf, prepareDocs: prepare, findDocs: find };
});
