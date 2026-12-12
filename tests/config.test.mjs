import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { validateConfig, loadConfig } from '../public/config-model.js';
import { groupsForTier } from '../public/status-model.js';
const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');
const production = JSON.parse(await read('docs/production-snapshot.json'));
const config = JSON.parse(await read('public/config.json'));
const values=Object.fromEntries(production.metadata.map(row=>[row.key,row.value]));
const fixture={schema_version:1,nodes:production.nodes.map(node=>({...node,quantity:Number(values['node_quantity:'+node.id]??1)})),cards:JSON.parse(values.vip_card_settings),updated_at:values.updated_at,metadata:production.metadata};

test('生产迁移快照独立保留，后续修改当前 JSON 不要求等于历史快照', () => {
  assert.equal(production.nodes.length,15); assert.equal(production.metadata.length,17);
  const values=Object.fromEntries(production.metadata.map(row=>[row.key,row.value]));
  assert.equal(JSON.parse(values.vip_card_settings)[2].devices,'3–20');
  validateConfig(config);
  for (const tier of [1,2]) {
    const lower=groupsForTier(config.nodes,tier), higher=groupsForTier(config.nodes,tier+1);
    assert.ok(lower.every(node=>higher.includes(node)));
  }
});
test('校验保留扩展字段、字符串空白和旧多选权益，不修改原对象', () => {
  const value=structuredClone(fixture);value.future={keep:true};value.nodes[0].extension={region:'Seoul'};value.cards[0].device_note='  保留空白  ';value.nodes[0].tiers=[3,1,2];delete value.nodes[0].quantity;
  const before=JSON.stringify(value);assert.equal(validateConfig(value),value);assert.equal(JSON.stringify(value),before);
});
test('手动编辑配置时拒绝非法国家、数量、设备、排序、重复 ID 和版本', () => {
  const changes=[x=>x.schema_version=2,x=>x.nodes[0].country='ZZ',x=>x.nodes[0].quantity=0,x=>x.nodes[0].quantity=201,x=>x.nodes[0].quantity=1.5,x=>x.nodes[0].tiers=[],x=>x.nodes[0].sort_order=.1,x=>x.nodes[0].name='',x=>x.nodes.push(structuredClone(x.nodes[0])),x=>x.cards[0].devices='4–2',x=>x.cards[0].devices='0',x=>x.cards[0].devices='1000',x=>x.cards[0].service_enabled='true',x=>x.cards.pop(),x=>x.metadata.push(structuredClone(x.metadata[0])),x=>delete x.metadata];
  for(const change of changes){const invalid=structuredClone(fixture);change(invalid);assert.throws(()=>validateConfig(invalid));}
});
test('前台通过静态 JSON 加载，返回完整配置；错误输入不回退默认值', async () => {
  const original=globalThis.fetch;
  try {
    let requests=0;
    globalThis.fetch=async (path,options)=>{requests++;assert.equal(path,'/config.json');assert.deepEqual(options,{cache:'no-store'});return {ok:true,json:async()=>structuredClone(config)}};
    assert.deepEqual(await loadConfig(),config);assert.equal(requests,1);
    globalThis.fetch=async()=>({ok:false});await assert.rejects(loadConfig(),/无法读取/);
    globalThis.fetch=async()=>({ok:true,json:async()=>({})});await assert.rejects(loadConfig(),/schema_version/);
  } finally {globalThis.fetch=original;}
});
test('部署目录没有后台、服务端、鉴权、预览通信或在线写入接口', async () => {
  const files=await readdir(new URL('../public',import.meta.url));
  for(const file of ['admin.html','editor.js','_worker.js'])assert.ok(!files.includes(file));
  for(const file of files.filter(file=>/\.(js|html|json)$/.test(file))){const source=await read('public/'+file);assert.doesNotMatch(source,/env\.DB|\.prepare\(|\/admin\/api|\/api\/status|ADMIN_PASSWORD|ADMIN_USERNAME|guojia-preview|postMessage|method:\s*['"](?:POST|PUT|DELETE)/);}
  assert.doesNotMatch(await read('scripts/serve.mjs'),/admin/);
  const redirects=await read('public/_redirects');
  assert.match(redirects,/^\/admin \/ 302$/m);
  assert.match(redirects,/^\/admin\/ \/ 302$/m);
  assert.match(redirects,/^\/editor\.js \/404\.html 302$/m);
  assert.match(await read('public/_headers'),/frame-ancestors 'none'/);
  const root=await readdir(new URL('../',import.meta.url));assert.ok(!root.some(file=>/^wrangler\.(toml|json|jsonc)$/.test(file)));
  const pkg=JSON.parse(await read('package.json'));assert.equal(pkg.dependencies,undefined);assert.equal(pkg.devDependencies,undefined);
});
