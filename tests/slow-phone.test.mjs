// The moving skies are 2 MB and more: they never compete with the page itself,
// and stay stills where a visitor's connection is slow or saves data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../art-anim.js', import.meta.url), 'utf8');

function visit({ connection, reduced = false, readyState = 'interactive' } = {}) {
    const img = { src: 'still.png', dataset: { loop: 'loop.webp' } }, asked = [];
    let loaded = () => {};
    vm.runInNewContext(script, {
        navigator: { connection },
        matchMedia: () => ({ matches: reduced }),
        document: { readyState, querySelectorAll: () => [img] },
        addEventListener: (name, f) => { if (name === 'load') loaded = f; },
        Image: class { set src(v) { asked.push(this.at = v); this.onload(); } get src() { return this.at; } },
        IntersectionObserver: class { constructor(f) { this.f = f; } observe(target) { this.f([{ isIntersecting: true, target }]); } unobserve() {} },
    });
    return { img, asked, load: () => loaded() };
}

test('a moving sky is asked for only when the page itself is there', () => {
    const page = visit();
    assert.deepEqual(page.asked, []);
    page.load();
    assert.deepEqual(page.asked, ['loop.webp']);
    assert.equal(page.img.src, 'loop.webp');
    assert.deepEqual(visit({ readyState: 'complete', connection: { effectiveType: '4g' } }).asked, ['loop.webp']);
});

test('it stays a still on a slow connection, when data is saved, and with reduced motion', () => {
    for (const how of [{ connection: { effectiveType: '3g' } }, { connection: { effectiveType: 'slow-2g' } }, { connection: { effectiveType: '4g', saveData: true } }, { reduced: true }]) {
        const page = visit(how);
        page.load();
        assert.deepEqual(page.asked, []);
        assert.equal(page.img.src, 'still.png');
    }
});
