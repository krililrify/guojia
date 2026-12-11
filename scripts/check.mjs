import { readFile, readdir } from 'node:fs/promises';
import { validateConfig } from '../public/config-model.js';
const config = validateConfig(JSON.parse(await readFile(new URL('../public/config.json',import.meta.url),'utf8')));
const files = await readdir(new URL('../public/',import.meta.url));
if (files.includes('_worker.js')) throw new Error('静态目录不应包含服务端入口');
const pkg = JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
if (pkg.dependencies || pkg.devDependencies) throw new Error('本项目应无依赖');
console.log(`配置校验通过：${config.nodes.length} 个线路组，${config.cards.length} 档权益，无运行或构建依赖。`);
