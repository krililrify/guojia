import { codes, countryName, flag } from './countries.js';
import { quantityOf, coverageOf, minimumTierOf } from './status-model.js';
import { clone, loadConfig, parseConfig, exportConfig, changeConfig, upsertNode, deleteNode, setMetadata } from './config-model.js';
const $ = selector => document.querySelector(selector);
const element = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
const form = $('#node-form');
let config, baseline, dirty = false, previewReady = false;
function notice(message = '', success = false) { $('#notice').textContent = message; $('#notice').hidden = !message; $('#notice').classList.toggle('success', success); }
const countryLabel = code => `${countryName(code)} · ${code}`;
function resolveCountry(value) { return codes.find(code => value.trim().toUpperCase() === code || value.trim() === countryName(code) || value.trim() === countryLabel(code)); }
for (const code of [...codes].sort((a, b) => countryName(a).localeCompare(countryName(b), 'zh-CN'))) {
  const option = element('option'); option.value = countryLabel(code); option.label = flag(code) + ' ' + countryName(code); $('#country-options').append(option);
}
function reset() { form.reset(); form.elements.id.value = ''; $('#editor-title').textContent = '添加线路组'; }
function postPreview(data) {
  if (previewReady) $('#preview').contentWindow.postMessage({ type: 'guojia-preview', config: data }, location.origin);
}
window.addEventListener('message', event => {
  if (event.source !== $('#preview').contentWindow || event.origin !== location.origin || event.data?.type !== 'guojia-preview-ready') return;
  previewReady = true; if (config) postPreview(config);
});
function showDraft() { $('#draft-state').textContent = dirty ? '有本地修改：尚未提交到项目。请导出 JSON。' : '当前为项目配置；任何修改均不会写入线上。'; }
function readCardsForm() {
  return config.cards.map(card => {
    const next = { ...card };
    for (const key of ['tagline', 'devices', 'device_note', 'service_label', 'service_names', 'platforms']) next[key] = $('#cards-form').elements[`vip${card.tier}_${key}`].value;
    next.service_enabled = $('#cards-form').elements[`vip${card.tier}_service_enabled`].value === 'true';
    return next;
  });
}
function cardsEditor() {
  $('#cards-editor').replaceChildren();
  for (const card of config.cards) {
    const panel = element('section', 'card-setting-panel'); panel.append(element('h3', '', `VIP${card.tier}`));
    for (const [key, title, limit] of [['tagline','卡片简介',30],['devices','同时在线设备数（如 1 或 3–20）',20],['device_note','设备补充说明',100],['service_label','服务类别',50],['service_names','具体服务',150],['platforms','支持平台',150]]) {
      const label = element('label', '', title), input = element('input'); input.name = `vip${card.tier}_${key}`; input.value = card[key]; input.maxLength = limit; input.required = ['tagline','devices','service_label'].includes(key); label.append(input); panel.append(label);
    }
    const label = element('label', '', '是否支持上述服务'), select = element('select'); select.name = `vip${card.tier}_service_enabled`;
    for (const [value, text] of [['true','支持'],['false','不支持']]) { const option = element('option','',text); option.value = value; select.append(option); }
    select.value = String(card.service_enabled); label.append(select); panel.append(label); $('#cards-editor').append(panel);
  }
}
function nodeFromForm() {
  const data = new FormData(form), id = data.get('id'), old = config.nodes.find(node => node.id === id);
  const country = resolveCountry(data.get('country')); if (!country) throw new Error('请选择国家 / 地区或填写有效 ISO 代码');
  const tier = Number(data.get('tiers'));
  // 未改变最低等级时保留旧记录的完整 tiers 数组。
  return { ...old, id: id || crypto.randomUUID(), country, name: data.get('name'), status: data.get('status'), tiers: old && minimumTierOf(old) === tier ? [...old.tiers] : [tier], note: data.get('note'), sort_order: Number(data.get('sort_order')), quantity: Number(data.get('quantity')), updated_at: new Date().toISOString() };
}
function display() {
  $('#json-editor').value = exportConfig(config); showDraft(); postPreview(config);
  $('#admin-count').textContent = `(${config.nodes.length} 组 / ${coverageOf(config.nodes).regions.length} 个国家 / ${coverageOf(config.nodes).total} 个节点)`;
  $('#admin-nodes').replaceChildren();
  for (const node of config.nodes) {
    const item = element('article','admin-node'), head = element('div','admin-node-head');
    head.append(element('span','flag',flag(node.country)), element('strong','',node.name));
    item.append(head, element('p','',`${countryLabel(node.country)} · ${quantityOf(node)} 个节点 · VIP${minimumTierOf(node)} 起 · 排序 ${node.sort_order}`));
    if (node.note) item.append(element('p','',node.note));
    const actions = element('div','admin-node-actions'), edit = element('button','secondary','编辑'), remove = element('button','secondary danger','删除');
    edit.type = remove.type = 'button';
    edit.addEventListener('click', () => {
      reset(); for (const key of ['id','name','note','sort_order','status']) form.elements[key].value = node[key];
      form.elements.quantity.value = quantityOf(node); form.elements.tiers.value = minimumTierOf(node); $('#country').value = countryLabel(node.country); $('#editor-title').textContent = '编辑线路组'; form.scrollIntoView({behavior:'smooth',block:'start'});
    });
    remove.addEventListener('click', () => { if (confirm(`从本地配置删除“${node.name}”？`)) apply(next => deleteNode(next,node.id), '已从本地配置删除线路组'); });
    actions.append(edit,remove); item.append(actions); $('#admin-nodes').append(item);
  }
  if (!config.nodes.length) $('#admin-nodes').append(element('p','empty','暂无线路组，请添加国家 / 地区及线路组。'));
  const selected = $('#country-current').value; $('#country-current').replaceChildren();
  for (const code of [...new Set(config.nodes.map(node => node.country))]) { const option = element('option','',countryLabel(code)); option.value = code; $('#country-current').append(option); }
  if ([...$('#country-current').options].some(option => option.value === selected)) $('#country-current').value = selected;
}
function apply(operation, message, renderCards = false) {
  try { if ($('#json-editor').value !== exportConfig(config)) throw new Error('请先校验并应用完整 JSON 草稿，再修改表单'); config = changeConfig(config,operation); dirty = true; if (renderCards) cardsEditor(); display(); notice(message,true); return true; }
  catch(error) { notice(error.message); return false; }
}
function replace(next, message) { config = clone(next); dirty = true; reset(); cardsEditor(); display(); notice(message,true); }
function guard() { return !dirty || confirm('这会覆盖当前本地修改，请先导出需要保留的 JSON。继续吗？'); }
$('#country').addEventListener('change', () => { const code = resolveCountry($('#country').value); if (code) { $('#country').value = countryLabel(code); if (!form.elements.name.value.trim()) form.elements.name.value = countryName(code) + '线路'; } });
form.addEventListener('submit', event => { event.preventDefault(); try { const node = nodeFromForm(); if (apply(next => upsertNode(next,node),'线路组已应用到本地配置')) reset(); } catch(error) { notice(error.message); } });
// 输入时只推送校验通过的临时预览；应用按钮才把线路组草稿写入本地配置。
form.addEventListener('input', () => {
  if (!config) return; dirty = true; showDraft();
  try { const next = changeConfig(config, draft => upsertNode(draft,nodeFromForm())); postPreview(next); $('#preview-state').textContent = '正在预览线路组草稿；应用到本地后才会包含在导出文件中。'; }
  catch { $('#preview-state').textContent = '线路组草稿尚未完整，预览保留上次有效配置。'; }
});
$('#cards-form').addEventListener('input', () => {
  dirty = true; showDraft();
  if (apply(next => { next.cards = readCardsForm(); setMetadata(next,'vip_card_settings',JSON.stringify(next.cards)); },'权益已在本地更新，预览同步')) $('#preview-state').textContent = '';
});
$('#cards-form').addEventListener('submit', event => { event.preventDefault(); apply(next => { next.cards = readCardsForm(); setMetadata(next,'vip_card_settings',JSON.stringify(next.cards)); },'权益已应用到本地配置'); });
$('#reload-cards').addEventListener('click', () => { if (confirm('恢复项目配置中的权益文案？')) apply(next => { next.cards = clone(baseline.cards); setMetadata(next,'vip_card_settings',JSON.stringify(next.cards)); },'已恢复项目权益',true); });
$('#reset-form').addEventListener('click', () => { reset(); postPreview(config); $('#preview-state').textContent = ''; });
$('#import-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try { const next = parseConfig(await file.text()); if (guard()) replace(next,'已完整导入 JSON，仅在本地生效'); } catch(error) { notice('导入失败：'+error.message); }
  event.target.value = '';
});
$('#apply-json').addEventListener('click', () => { try { const next = parseConfig($('#json-editor').value); replace(next,'JSON 校验通过，全部字段已应用'); } catch(error) { notice('JSON 校验失败：'+error.message); } });
$('#json-editor').addEventListener('input', () => { dirty = true; showDraft(); });
$('#export-config').addEventListener('click', () => {
  try {
    if (JSON.stringify(readCardsForm()) !== JSON.stringify(config.cards)) throw new Error('权益草稿包含无效内容，请修正后导出');
    // 禁止静默丢弃尚未应用的 JSON / 线路组草稿。
    if (form.elements.name.value || form.elements.id.value) throw new Error('请先应用线路组草稿，或点击清空 / 取消编辑');
    if ($('#json-editor').value !== exportConfig(config)) throw new Error('请先校验并应用完整 JSON 草稿');
    const url = URL.createObjectURL(new Blob([exportConfig(config)],{type:'application/json;charset=utf-8'}));
    const link = element('a'); link.href = url; link.download = 'config.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url),1000); dirty = false; showDraft(); $('#draft-state').textContent = 'JSON 已导出。请替换项目 public/config.json 并提交 GitHub；线上尚未更新。'; notice('已导出完整 config.json',true);
  } catch(error) { notice(error.message); }
});
$('#restore-default').addEventListener('click', () => { if (guard()) replace(baseline,'已恢复本次载入的项目配置（迁移后的生产数据）'); });
$('#reload-admin').addEventListener('click', async () => { if (!guard()) return; try { const next = await loadConfig(); baseline = clone(next); replace(next,'已重新载入项目配置'); dirty = false; showDraft(); } catch(error) { notice(error.message); } });
$('#country-form').addEventListener('submit', event => {
  event.preventDefault(); const before = $('#country-current').value, after = resolveCountry($('#country-replacement').value);
  if (!before || !after) { notice('请选择国家 / 地区并填写有效的新代码'); return; }
  apply(next => { for (const node of next.nodes) if (node.country === before) { node.country = after; node.updated_at = new Date().toISOString(); } },'国家 / 地区已在本地更换');
});
$('#delete-country').addEventListener('click', () => { const code = $('#country-current').value; if (code && confirm(`从本地配置删除 ${countryLabel(code)} 及其全部线路组？`)) apply(next => { for (const node of [...next.nodes]) if (node.country === code) deleteNode(next,node.id); },'已从本地删除国家 / 地区'); });
window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
$('#admin-panel').querySelectorAll('button,input,select,textarea').forEach(input => { input.disabled = true; });
try { config = await loadConfig(); baseline = clone(config); cardsEditor(); display(); $('#admin-panel').querySelectorAll('button,input,select,textarea').forEach(input => { input.disabled = false; }); }
catch(error) { notice('项目配置加载失败，未使用默认数据替代：'+error.message); }
