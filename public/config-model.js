import { codes } from './countries.js';
import { validateCards } from './vip-config.js';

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
// 只校验，不重建或修改配置，保留历史记录和扩展字段。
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
export async function loadConfig() {
  const response = await fetch('/config.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('无法读取 config.json');
  return validateConfig(await response.json());
}
