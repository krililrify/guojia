import { countryName, flag } from './countries.js';
import { loadConfig, validateConfig } from './config-model.js';
import { coverageOf, groupsForTier } from './status-model.js';
const $ = selector => document.querySelector(selector);
const element = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
function flagElement(code, className) {
  return element('span', className, flag(code));
}
function notice(message = '', success = false) { const node = $('#notice'); node.textContent = message; node.hidden = !message; node.classList.toggle('success', success); }
if (document.body.dataset.view === 'public') {
  let nodes = [], cards = [], loaded = false, busy = false;
  const preview = new URLSearchParams(location.search).get('preview') === '1' && window.parent !== window;
  const linkedTier = new URLSearchParams(location.search).get('vip');
  if (['1', '2', '3'].includes(linkedTier)) $('#vip' + linkedTier).classList.add('linked-tier');
  function renderComparison() {
    for (const config of cards) {
      const card = $('#vip' + config.tier);
      card.querySelector('.vip-position').textContent = config.tagline;
      card.querySelector('.device-ribbon span').textContent = `${config.devices} 台在线`;
      card.querySelector('.device-ribbon').setAttribute('aria-label', `${config.devices} 台设备同时在线`);
      for (const [selector, field] of [['.benefit-detail', 'device_note'], ['.service-names', 'service_names'], ['.platforms', 'platforms']]) {
        const value = card.querySelector(selector); value.textContent = config[field]; value.hidden = !config[field];
      }
      const service = card.querySelector('.service-value');
      service.textContent = `${config.service_enabled ? '✓ 支持' : '✕ 不支持'} ${config.service_label}`;
      service.classList.toggle('yes', config.service_enabled); service.classList.toggle('no', !config.service_enabled);
    }
    for (const tier of [1, 2, 3]) {
      const groups = groupsForTier(nodes, tier), coverage = coverageOf(groups), countries = coverage.regions;
      $('#vip' + tier + '-summary').textContent = groups.length ? `支持 ${countries.length} 个国家` : '暂无已发布国家';
      $('#vip' + tier + '-region-count').textContent = `${countries.length} 个国家`;
      const regions = $('#vip' + tier + '-regions'); regions.replaceChildren();
      for (const country of countries) {
        const row = element('div', 'vip-region');
        const name = element('span', 'vip-region-name'); name.append(flagElement(country.country, 'region-flag'), document.createTextNode(countryName(country.country)));
        const state = element('span', 'region-state support-text', '支持');
        row.append(name, state); regions.append(row);
      }
      if (!countries.length) regions.append(element('p', 'regions-placeholder', '地区待发布'));
    }
  }
  async function refresh() {
    if (busy) return; busy = true;
    try { const result = await loadConfig(); nodes = result.nodes; cards = result.cards; loaded = true; notice(); renderComparison(); $('.vip-comparison').hidden = false; }
    catch (error) {
      notice((loaded ? '数据更新暂缓，当前展示上次获取的支持范围。' : '暂时无法加载地区信息。') + error.message);
      if (!loaded) for (const tier of [1, 2, 3]) {
        $('#vip' + tier + '-summary').textContent = '地区信息暂不可用';
        $('#vip' + tier + '-region-count').textContent = '';
        $('#vip' + tier + '-regions').replaceChildren(element('p', 'regions-placeholder', '请稍后重新访问'));
      }
    } finally { busy = false; }
  }
  if (preview) {
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'guojia-preview') return;
      try { const config = validateConfig(event.data.config); nodes = config.nodes; cards = config.cards; loaded = true; notice(); renderComparison(); $('.vip-comparison').hidden = false; }
      catch (error) { notice(error.message); }
    });
    window.parent.postMessage({ type: 'guojia-preview-ready' }, location.origin);
  } else {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, 30000); if (!loaded) refresh();
  }
}
