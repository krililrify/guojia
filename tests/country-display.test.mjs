import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as countries from '../public/countries.js';
import * as model from '../public/status-model.js';
const DEFAULT_VIP_CARDS = JSON.parse(await readFile(new URL('../public/config.json', import.meta.url), 'utf8')).cards;

test('前台按支持国家去重，节点数量变化不改变国家数量，台湾使用 emoji', async () => {
  const elements = new Map();
  function element() {
    return { textContent: '', children: [], classList: { add() {}, toggle() {} },
      setAttribute() {}, append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = items; },
      querySelector(selector) { return this[selector] ||= element(); } };
  }
  const document = { body: { dataset: { view: 'public' } },
    querySelector(selector) { if (!elements.has(selector)) elements.set(selector, element()); return elements.get(selector); },
    createElement: element, createTextNode: text => ({ textContent: text }), addEventListener() {} };
  const source = (await readFile(new URL('../public/app.js', import.meta.url), 'utf8')).replace(/^import .*;\n/gm, '');
  const context = vm.createContext({ ...countries, ...model, DEFAULT_VIP_CARDS, document, window: { parent: null }, validateConfig: x => x,
    loadConfig: async () => ({ cards: DEFAULT_VIP_CARDS, nodes: [
      { country: 'JP', quantity: 10, tiers: [1] }, { country: 'JP', quantity: 11, tiers: [1] }, { country: 'TW', quantity: 200, tiers: [2] }
    ] }),
    location: { search: '' }, URLSearchParams, setInterval() {},
    fetch: async () => ({ ok: true, json: async () => ({ nodes: [
      { country: 'JP', quantity: 10, tiers: [1] },
      { country: 'JP', quantity: 11, tiers: [1] },
      { country: 'TW', quantity: 200, tiers: [2] }
    ] }) }) });
  await vm.runInContext('(async () => {' + source + '\n})()', context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(elements.get('#vip1-summary').textContent, '支持 1 个国家');
  assert.equal(elements.get('#vip2-summary').textContent, '支持 2 个国家');
  const rows = elements.get('#vip2-regions').children;
  assert.equal(rows.length, 2);
  assert.ok(rows.every(row => row.children[1].textContent === '支持'));
  assert.equal(rows[1].children[0].children[0].textContent, '🇹🇼');
});
