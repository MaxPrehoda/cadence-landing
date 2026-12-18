import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import finish from '../docs/finish.js';

const read = name => readFileSync(new URL('../docs/' + name, import.meta.url), 'utf8');
const sections = JSON.parse(read('search.json'));

test('every published doc has a search result and all section links resolve once', () => {
    const manifest = JSON.parse(read('index.json'));
    const pages = manifest.sections.flatMap(group => group.items.map(item => item.id));
    assert.deepEqual(new Set(sections.map(s => s.id)), new Set(pages));
    for (const id of pages) {
        const page = read(id + '.html');
        for (const s of sections.filter(s => s.id === id && s.at)) {
            assert.equal(page.split(' id="' + s.at + '"').length, 2, id + '#' + s.at);
        }
    }
});

test('a word found only in instructions takes you to the microphone entry', () => {
    const entry = sections.find(s => s.id === 'installation' && s.at === 'permissions');
    assert.ok(entry.lines.some(line => /microphone/i.test(line)));
    assert.doesNotMatch(entry.head, /microphone/i);
    assert.doesNotMatch(entry.page, /microphone/i);
});

test('headings stay unique even when a suffix is already taken', () => {
    const html = finish.finishDoc('<h2>Keys</h2><h3>Keys 2</h3><h3><b>Keys</b></h3>');
    assert.deepEqual([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]), ['keys', 'keys-2', 'keys-3']);
});
