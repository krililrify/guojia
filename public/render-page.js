import { countryName, flag } from './countries.js';
import { coverageOf, groupsForTier } from './status-model.js';

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const optional = (className, value) => `<p class="${className}"${value ? '' : ' hidden'}>${escape(value)}</p>`;

// 首次响应即带上当前数据库内容，浏览器无需先展示默认配置再替换。
export function renderPage(template, { cards, nodes }) {
  const articles = cards.map(config => {
    const tier = config.tier, countries = coverageOf(groupsForTier(nodes, tier)).regions;
    const rows = countries.map(({ country }) => {
      const image = country === 'TW' ? `<img class="region-flag flag-image" src="/flags/tw.svg" alt="${escape(countryName(country))}旗帜" width="24" height="16">` : `<span class="region-flag">${flag(country)}</span>`;
      return `<div class="vip-region"><span class="vip-region-name">${image}${escape(countryName(country))}</span><span class="region-state support-text">支持</span></div>`;
    }).join('');
    const inheritance = tier === 2 ? '且包含 VIP1 全部国家' : tier === 3 ? '且包含 VIP1、VIP2 全部国家' : '';
    return `<article class="vip-card vip-${tier}" id="vip${tier}" aria-labelledby="vip${tier}-title">
      <div class="device-ribbon" aria-label="${escape(config.devices)} 台设备同时在线"><span>${escape(config.devices)} 台在线</span></div>
      <div class="vip-card-head"><p class="vip-position">${escape(config.tagline)}</p><h2 id="vip${tier}-title">VIP${tier}</h2><p class="vip-live" id="vip${tier}-summary">${countries.length ? `支持 ${countries.length} 个国家` : '暂无已发布国家'}</p><p class="inheritance-inline"${inheritance ? '' : ' aria-hidden="true"'}>${inheritance}</p>${optional('benefit-detail', config.device_note)}</div>
      <div class="benefit-row services-row"><h3>支持服务</h3><p class="service-value ${config.service_enabled ? 'yes' : 'no'}">${config.service_enabled ? '✓ 支持' : '✕ 不支持'} ${escape(config.service_label)}</p>${optional('service-names', config.service_names)}${optional('platforms', config.platforms)}</div>
      <div class="benefit-row regions-row"><h3>支持国家 <span id="vip${tier}-region-count">${countries.length} 个国家</span></h3><div id="vip${tier}-regions" class="vip-regions" aria-live="polite">${rows || '<p class="regions-placeholder">国家待发布</p>'}</div></div>
    </article>`;
  }).join('\n');
  return template.replace('data-view="public"', 'data-view="public" data-rendered="true"')
    .replace(/(<section class="vip-comparison"[^>]*>)[\s\S]*?(<\/section>)/, (_, start, end) => start + articles + end);
}
