import { codes } from './countries.js';
import { validateCards } from './vip-config.js';

export const clone = value => JSON.parse(JSON.stringify(value));
const object = value => value && typeof value === 'object' && !Array.isArray(value);
export function validateNode(node) {
  if (!object(node) || typeof node.id !== 'string' || !/^[a-f0-9-]{36}$/.test(node.id)) throw new Error('线路组 ID 无效');
  if (!codes.includes(node.country)) throw new Error('请选择有效的国家 / 地区代码');
  if (typeof node.name !== 'string' || !node.name.trim() || node.name.length > 60) throw new Error('线路组名称应为 1–60 个字符');
  if (!['available', 'outage'].includes(node.status)) throw new Error('历史状态无效');
  if (!Array.isArray(node.tiers) || !node.tiers.length || node.tiers.length > 3 || node.tiers.some(tier => ![1, 2, 3].includes(tier))) throw new Error('套餐等级无效');
  if (typeof node.note !== 'string' || node.note.length > 200) throw new Error('备注最多 200 个字符');
  if (!Number.isInteger(node.sort_order) || Math.abs(node.sort_order) > 99999) throw new Error('排序需为 -99999 到 99999 的整数');
  if (node.quantity !== undefined && (!Number.isInteger(node.quantity) || node.quantity < 1 || node.quantity > 200)) throw new Error('节点数量需为 1–200 的整数');
  if (typeof node.updated_at !== 'string' || !Number.isFinite(Date.parse(node.updated_at))) throw new Error('线路组更新时间无效');
  return node;
}
// 校验不重建对象、不裁剪字符串，确保扩展字段和历史多选等级无损往返。
export function validateConfig(config) {
  if (!object(config) || config.schema_version !== 1 || !Array.isArray(config.nodes)) throw new Error('配置需包含 schema_version: 1 和 nodes 数组');
  validateCards(config.cards);
  const ids = new Set();
  for (const node of config.nodes) {
    validateNode(node);
    if (ids.has(node.id)) throw new Error('线路组 ID 重复');
    ids.add(node.id);
  }
  if (config.updated_at !== null && (typeof config.updated_at !== 'string' || (config.updated_at !== '' && !Number.isFinite(Date.parse(config.updated_at))))) throw new Error('配置更新时间无效');
  if (!Array.isArray(config.metadata)) throw new Error('缺少完整 metadata 数组');
  const keys = new Set();
  for (const row of config.metadata) {
    if (!object(row) || typeof row.key !== 'string' || typeof row.value !== 'string' || keys.has(row.key)) throw new Error('metadata 格式无效或键重复');
    keys.add(row.key);
  }
  return config;
}
export const parseConfig = text => validateConfig(JSON.parse(text));
export const exportConfig = config => JSON.stringify(validateConfig(config), null, 2) + '\n';
export function sortNodes(nodes) {
  return nodes.sort((a, b) => a.sort_order - b.sort_order || (a.country < b.country ? -1 : a.country > b.country ? 1 : 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || a.id.localeCompare(b.id));
}
export function setMetadata(config, key, value) {
  const existing = config.metadata.find(row => row.key === key);
  if (existing) existing.value = value;
  else config.metadata.push({ key, value });
}
export function changeConfig(config, operation, timestamp = new Date().toISOString()) {
  const next = clone(config);
  operation(next);
  next.updated_at = timestamp;
  setMetadata(next, 'updated_at', timestamp);
  sortNodes(next.nodes);
  return validateConfig(next);
}
export function upsertNode(config, node) {
  validateNode(node);
  const index = config.nodes.findIndex(item => item.id === node.id);
  if (index < 0) config.nodes.push(clone(node)); else config.nodes[index] = { ...config.nodes[index], ...clone(node) };
  setMetadata(config, 'node_quantity:' + node.id, String(node.quantity ?? 1));
}
export function deleteNode(config, id) {
  config.nodes = config.nodes.filter(node => node.id !== id);
  config.metadata = config.metadata.filter(row => row.key !== 'node_quantity:' + id);
}
export async function loadConfig() {
  const response = await fetch('/config.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('无法读取 config.json');
  return validateConfig(await response.json());
}
