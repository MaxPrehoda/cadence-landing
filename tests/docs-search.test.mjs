import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import finish from '../docs/finish.js';
import search from '../docs/find.js';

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

// What someone types who doesn't know Cadence's names for things. The right
// place must be among the first three results.
const TYPED = [
    ["microphone doesn't work", 'troubleshooting#i-speak-and-no-text-appears'],
    ["it doesn't hear me", 'troubleshooting#i-speak-and-no-text-appears'],
    ['nothing happens when I press the key', 'troubleshooting#the-key-does-nothing'],
    ['cancel my plan', 'installation#plans-and-your-license-key'],
    ['cancel subscription', 'installation#plans-and-your-license-key'],
    ['refund', 'installation#plans-and-your-license-key'],
    ['how much does it cost', 'installation#plans-and-your-license-key'],
    ['price', 'installation#plans-and-your-license-key'],
    ['move license to a new mac', 'installation#plans-and-your-license-key'],
    ['lost my license key', 'installation#plans-and-your-license-key'],
    ['is it private', 'privacy#what-stays-on-your-mac'],
    ['where do my recordings go', 'dictation#save-recordings'],
    ['use without internet', 'dictation#good-to-know'],
    ['offline', 'dictation#good-to-know'],
    ['does it work on windows', 'installation#what-you-need'],
    ['intel mac', 'installation#what-you-need'],
    ['android', 'iphone#what-you-need'],
    ['change the shortcut', 'hotkeys#change-the-key'],
    ['change the hotkey', 'hotkeys#change-the-key'],
    ['push to talk', 'hotkeys#what-the-key-does'],
    ['how do I uninstall', 'installation#uninstall'],
    ['delete my data', 'installation#uninstall'],
    ['wrong words', 'dictation#fix-a-word-it-always-gets-wrong'],
    ['teach it a name', 'dictation#teach-it-names'],
    ['add a word', 'dictation#teach-it-names'],
    ['change language', 'dictation#speech-models'],
    ['speak spanish', 'dictation#speech-models'],
    ['airpods', 'dictation#choose-a-microphone'],
    ['use on two computers', 'drive#'],
    ['pair my phone', 'iphone#pair-your-phone'],
    ['iphone app', 'iphone#'],
    ['laptop closed', 'cloud#'],
    ['which agents work', 'agents-and-clis#agents-you-can-run'],
    ['start codex', 'agents-and-clis#start-an-agent'],
    ['stop an agent', 'agents-and-clis#what-stops-an-agent'],
    ['log in to claude', 'agents-and-clis#sign-in-to-claude'],
    ['turn off sounds', 'voice-commands#hear-when-an-agent-finishes'],
    ['hide the toolbar', 'toolbar#the-menu'],
    ['undo', 'inbox#take-an-answer-back'],
    ['update cadence', 'installation#update'],
    ['text goes in the wrong place', 'troubleshooting#my-words-land-in-the-wrong-place'],
    ['punctuation', 'text-polish#pick-a-writing-style'],
    ['permissions', 'installation#permissions'],
    ['contact support', 'troubleshooting#still-stuck'],
    ['password', 'troubleshooting#i-spoke-a-password-and-it-isnt-in-my-history'],
    ['wifi', 'troubleshooting#my-iphone-cant-reach-my-mac'],
    ['slow', 'troubleshooting#still-stuck'],
    ['battery', 'toolbar#the-menu'],
    ['after the trial', 'installation#plans-and-your-license-key'],
    ['log out', 'installation#plans-and-your-license-key'],
    ['notes', 'voice-commands#what-you-can-say'],
    ['reminder', 'voice-commands#what-you-can-say'],
    ['two monitors', 'troubleshooting#the-toolbar-is-gone'],
    ['dark mode', 'settings#terminal'],
    ['bigger text', 'settings#terminal'],
    ['restore a deleted file', 'drive#get-an-old-version-back'],
    ['is my voice sent to the cloud', 'privacy#what-stays-on-your-mac'],
    ['use chatgpt', 'privacy#what-goes-to-the-ai-you-connect'],
    ['credits', 'group-chat#see-and-limit-your-usage'],
    ['how much of my usage is left', 'group-chat#see-and-limit-your-usage'],
    ['family', 'installation#plans-and-your-license-key'],
    ['two people one license', 'installation#plans-and-your-license-key'],
    ['notifications too many', 'settings#general'],
    ['agent deleted my files', 'drive#get-an-old-version-back'],
    ['paste a screenshot', 'talk#what-claude-sees'],
    ['start at login', 'settings#terminal'],
    ['cpu high', 'troubleshooting#still-stuck'],
    ['search my old dictations', 'dictation#find-something-you-dictated'],
    ['delete my history', 'dictation#find-something-you-dictated'],
    ['medical words', 'dictation#teach-it-names'],
    ['long dictation', 'dictation#good-to-know'],
    ['local model', 'agents-and-clis#agents-you-can-run'],
    ['run while i sleep', 'cloud#'],
    ['change voice', 'voice-commands#hear-when-an-agent-finishes'],
    ['stop talking', 'voice-commands#hear-when-an-agent-finishes'],
    ['new project', 'agents-and-clis#start-an-agent'],
    ['error message', 'troubleshooting#cadence-shows-a-message'],
    ['reset everything', 'troubleshooting#start-over-with-default-settings'],
    ['move a file to another folder', 'drive#find-and-manage-files'],
    ['how much storage do I get', 'drive#limits'],
    ['storage full', 'drive#limits'],
    ['symlink', 'drive#limits'],
    ['dotfiles', 'drive#limits'],
    ['shortcuts app', 'agents-and-clis#from-the-dock-finder-and-shortcuts'],
    ['deny a command', 'inbox#answer-from-a-notification'],
    ['cadence.log', 'troubleshooting#see-the-logs'],
    ["what's new", 'installation#update'],
    ['terminal frozen', 'troubleshooting#the-terminal-has-stopped-answering'],
    ['agent ended by mistake', 'agents-and-clis#carry-on-with-an-agent-that-has-ended'],
    ['delete a draft', 'overview#when-it-sends'],
    ['stop agent controlling my mac', 'settings#iphone-computers'],
    ['notification when agent is done', 'settings#general'],
    ['make this more formal', 'voice-commands#ask-for-anything-else'],
    ['install a plugin', 'plugins#install-one-that-somebody-shared'],
    ['same file name twice', 'drive#find-and-manage-files'],
    ['delete account', 'installation#uninstall'],
    ['change credit card', 'installation#plans-and-your-license-key'],
    ['student discount', 'installation#plans-and-your-license-key'],
    ['live activity', 'iphone#what-you-can-do'],
    ['stolen laptop', 'settings#iphone-computers'],
    ['approve everything', 'inbox#the-buttons-at-the-top'],
    ['stop asking me', 'inbox#the-buttons-at-the-top'],
    ['agent is stuck', 'troubleshooting#an-agent-is-stuck-waiting'],
    ['ghostty', 'toolbar#choose-where-a-click-opens-an-agent'],
    ['spending limit', 'group-chat#see-and-limit-your-usage'],
    ['ssh', 'computers#add-a-linux-server'],
    ['keyboard shortcuts', 'hotkeys#keys-in-the-main-window'],
    ['export', 'dictation#find-something-you-dictated'],
    ['change theme', 'settings#terminal'],
    ['my agent is stuck', 'troubleshooting#an-agent-is-stuck-waiting'],
    ['stop it talking', 'voice-commands#hear-when-an-agent-finishes'],
    ['git is not installed', 'troubleshooting#cadence-says-git-doesnt-run'],
    ['agent forgot everything', 'agents-and-clis#carry-on-with-an-agent-that-has-ended'],
    ['agent is waiting for me', 'troubleshooting#an-agent-is-stuck-waiting'],
    ['rename an agent', 'agents-and-clis#names'],
    ['close all agents', 'sets#put-agents-away'],
    ['it keeps asking for permission', 'troubleshooting#an-agent-is-stuck-waiting'],
    ['always allow', 'inbox#the-buttons-at-the-top'],
    ['drag a file into the chat', 'agents-and-clis#find-your-way-around-the-window'],
    ['send a picture to claude', 'talk#what-claude-sees'],
    ['split the screen', 'agents-and-clis#find-your-way-around-the-window'],
    ['agent on my server', 'computers#add-a-linux-server'],
    ['forward a port', 'computers#use-what-runs-on-the-server'],
    ['summary of the day', 'director#ask-it-something'],
    ['too many windows', 'sets#put-agents-away'],
    ['plan mode in the cloud', 'cloud#what-it-cant-do-there'],
    ["my skills don't work in the cloud", 'cloud#what-it-cant-do-there'],
    ['git lfs', 'cloud#what-it-cant-do-there'],
    ['cloud sign in expired', 'cloud#turn-it-on'],
    ['please run /login', 'agents-and-clis#sign-in-to-claude'],
    ['split view', 'agents-and-clis#find-your-way-around-the-window'],
    ['handoff notes', 'drive#pick-up-where-another-agent-stopped'],
    ['continue on another computer', 'drive#pick-up-where-another-agent-stopped'],
    ['question mark in file name', 'drive#find-and-manage-files'],
    ['file not on my pc', 'drive#find-and-manage-files'],
    ['drive slow upload', 'drive#large-files-that-keep-changing'],
    ['put back', 'drive#get-an-old-version-back'],
    ['german keyboard', 'hotkeys#keys-in-the-main-window'],
];
const index = search.prepareDocs(sections);
const places = (q) => search.findDocs(index, q).map(e => e.id + '#' + e.at);

test("a newcomer's words find the right place among the first three", () => {
    assert.ok(TYPED.length >= 40);
    const missed = TYPED.filter(([q, at]) => !places(q).slice(0, 3).includes(at)).map(([q, at]) => `${q} -> ${at}, got ${places(q).slice(0, 3).join(', ') || 'nothing'}`);
    assert.deepEqual(missed, []);
});

test('everyday words belong to a section that is there', () => {
    const at = new Set(sections.map(e => e.id + '#' + e.at));
    assert.deepEqual(Object.keys(JSON.parse(read('search-words.json'))).filter(k => !at.has(k)), []);
});

test('words that are nowhere find nothing', () => {
    for (const q of ['zzzz', 'the zzzz', 'kubernetes']) assert.deepEqual(places(q), [], q);
});
