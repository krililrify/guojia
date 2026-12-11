export function validateCards(value) {
  if (!Array.isArray(value) || value.length !== 3) throw new Error('必须提交 VIP1、VIP2、VIP3 三档权益');
  return [1, 2, 3].map(tier => {
    const matches = value.filter(card => card?.tier === tier);
    if (matches.length !== 1) throw new Error('每个 VIP 等级必须且只能出现一次');
    const card = matches[0], result = { tier };
    for (const [field, limit, required] of [['tagline', 30, true], ['devices', 20, true], ['device_note', 100, false], ['service_label', 50, true], ['service_names', 150, false], ['platforms', 150, false]]) {
      if (typeof card[field] !== 'string' || card[field].length > limit || (required && !card[field].trim())) throw new Error(`VIP${tier} 的 ${field} 格式无效（最多 ${limit} 字符）`);
      result[field] = card[field].trim();
    }
    if (!/^\d{1,3}(?:[–-]\d{1,3})?$/.test(result.devices)) throw new Error(`VIP${tier} 的设备数请填写数字或范围，如 1、3–4`);
    const bounds = result.devices.split(/[–-]/).map(Number);
    if (bounds.some(number => number < 1) || (bounds.length === 2 && bounds[0] > bounds[1])) throw new Error('设备数量应为正数，范围从小到大填写');
    if (typeof card.service_enabled !== 'boolean') throw new Error('支持服务状态必须为布尔值');
    result.service_enabled = card.service_enabled;
    return result;
  });
}
