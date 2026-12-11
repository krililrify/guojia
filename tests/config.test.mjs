import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { clone, validateConfig, parseConfig, exportConfig, changeConfig, upsertNode, deleteNode, setMetadata } from '../public/config-model.js';
import { coverageOf, groupsForTier } from '../public/status-model.js';
const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');
const production = JSON.parse(await read('docs/production-snapshot.json'));
const config = parseConfig(await read('public/config.json'));

test('迁移保留生产全部节点字段、数量、元数据和真实权益', () => {
  assert.equal(config.nodes.length,15); assert.equal(config.metadata.length,17);
  assert.deepEqual(config.metadata,production.metadata);
  const values = Object.fromEntries(production.metadata.map(row => [row.key,row.value]));
  assert.deepEqual(config.cards,JSON.parse(values.vip_card_settings));
  assert.equal(config.cards[2].devices,'3–20');
  assert.equal(config.updated_at,values.updated_at);
  assert.deepEqual(config.nodes,production.nodes.map(node => ({...node,quantity:Number(values['node_quantity:'+node.id] ?? 1)})));
  assert.deepEqual([1,2,3].map(tier => coverageOf(groupsForTier(config.nodes,tier)).regions.length),[4,7,15]);
});
test('完整 JSON 导出再导入不丢失任何字段或字符串空白', () => {
  const input = clone(config); input.future = { data:[null,true,{'__proto__':'literal'}] }; input.nodes[0].extension = { a:1 }; input.cards[0].future='保留'; input.cards[0].device_note='  保留空格  '; input.metadata.push({key:'future:setting',value:'{"x":1}',extension:true});
  assert.deepEqual(parseConfig(exportConfig(input)),input);
});
test('更新线路组保留扩展字段和其他节点，只同步其数量', () => {
  const original=clone(config); original.nodes[0].extension={region:'Seoul'};
  const next=changeConfig(original,draft=>upsertNode(draft,{...draft.nodes[0],quantity:10,name:'韩国新线路'}));
  assert.equal(next.nodes[0].quantity,10); assert.deepEqual(next.nodes[0].extension,{region:'Seoul'});
  assert.deepEqual(next.nodes.slice(1),original.nodes.slice(1));
  assert.equal(next.metadata.find(row=>row.key==='node_quantity:'+next.nodes[0].id).value,'10');
  assert.equal(original.nodes[0].quantity,1);
});
test('添加、删除线路组与对应数量，不影响其余数据', () => {
  const node={...config.nodes[0],id:'11111111-1111-4111-8111-111111111111',country:'CA',quantity:200,tiers:[1,3]};
  const added=changeConfig(config,draft=>upsertNode(draft,node)); assert.equal(added.nodes.length,16);
  const deleted=changeConfig(added,draft=>deleteNode(draft,node.id));
  assert.deepEqual(deleted.nodes,config.nodes); assert.ok(!deleted.metadata.some(row=>row.key==='node_quantity:'+node.id));
});
test('修改权益仅更新三档与对应元数据，支持清空选填值', () => {
  const changed=changeConfig(config,draft=>{ draft.cards[0].devices='4-8'; draft.cards[0].device_note=''; draft.cards[1].service_enabled=true; setMetadata(draft,'vip_card_settings',JSON.stringify(draft.cards)); });
  assert.deepEqual(changed.nodes,config.nodes); assert.equal(changed.cards[0].devices,'4-8'); assert.equal(changed.cards[0].device_note,'');
  assert.deepEqual(JSON.parse(changed.metadata.find(row=>row.key==='vip_card_settings').value),changed.cards);
});
test('导入拒绝无效国家、数量、设备、排序、重复ID、元数据与版本', () => {
  const changes=[x=>x.schema_version=2,x=>x.nodes[0].country='ZZ',x=>x.nodes[0].quantity=0,x=>x.nodes[0].quantity=201,x=>x.nodes[0].quantity=1.5,x=>x.nodes[0].tiers=[],x=>x.nodes[0].sort_order=.1,x=>x.nodes[0].name='',x=>x.nodes.push(clone(x.nodes[0])),x=>x.cards[0].devices='4–2',x=>x.cards[0].devices='0',x=>x.cards[0].devices='1000',x=>x.cards[0].service_enabled='true',x=>x.cards.pop(),x=>x.metadata.push(clone(x.metadata[0])),x=>delete x.metadata];
  for(const change of changes){ const invalid=clone(config);change(invalid);assert.throws(()=>validateConfig(invalid)); }
  assert.throws(()=>parseConfig('{broken'));
});
test('失败操作不会修改原配置，旧多选套餐和历史状态完整往返', () => {
  const before=exportConfig(config); assert.throws(()=>changeConfig(config,x=>{x.nodes[0].quantity=-1;}));assert.equal(exportConfig(config),before);
  const old=clone(config); old.nodes[0].tiers=[3,1,2];old.nodes[0].status='outage';delete old.nodes[0].quantity;
  assert.deepEqual(parseConfig(exportConfig(old)),old);
  assert.ok(groupsForTier(old.nodes,1).some(node=>node.id===old.nodes[0].id));
});
test('静态目录无服务端入口、数据库绑定、鉴权或在线写入请求', async () => {
  const files=await readdir(new URL('../public',import.meta.url));assert.ok(!files.includes('_worker.js'));
  for(const file of files.filter(file=>/\.(js|html|json)$/.test(file))){const source=await read('public/'+file);assert.doesNotMatch(source,/env\.DB|\.prepare\(|\/admin\/api|\/api\/status|ADMIN_PASSWORD|ADMIN_USERNAME|method:\s*['"](?:POST|PUT|DELETE)/);}
  const rootFiles = await readdir(new URL('../',import.meta.url));
  assert.ok(!rootFiles.some(file => /^wrangler\.(toml|json|jsonc)$/.test(file)));
  const pkg=JSON.parse(await read('package.json'));assert.equal(pkg.dependencies,undefined);assert.equal(pkg.devDependencies,undefined);
});
test('前台和预览加载同一页面，预览来源受校验，配置错误不回退默认数据', async () => {
  const app=await read('public/app.js'),editor=await read('public/editor.js');
  assert.match(await read('public/admin.html'),/src="\/\?preview=1"/);
  assert.match(app,/event\.source !== window\.parent/);assert.match(editor,/event\.source !== \$\('#preview'\)\.contentWindow/);
  assert.doesNotMatch(app,/DEFAULT_VIP_CARDS|readCards/);
});
