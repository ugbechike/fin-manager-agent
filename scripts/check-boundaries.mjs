import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
const root = process.cwd(), failures = [], sources = [];
function walk(dir) {
  for (const item of readdirSync(dir,{withFileTypes:true})) {
    if (['node_modules','.git','dist','.expo','.turbo','generated'].includes(item.name)) continue;
    const path = join(dir,item.name);
    if (item.isDirectory()) walk(path);
    else if (/\.(tsx?|[cm]?js)$/.test(path)) sources.push(path);
  }
}
walk(root);
const edges = new Map();
for (const path of sources) {
  const text = readFileSync(path,'utf8'), file = relative(root,path);
  if (text.trimEnd().split('\n').length > 200) failures.push(`${file}: exceeds 200 lines`);
  if (file.startsWith('apps/local-ingestion/') &&
      /@fin\/(?:api-client|agent|database)|\bfetch\s*\(|\b(?:openai|supabase|railway)\b|node:(?:https?|net|tls|dgram)\b/i.test(text))
    failures.push(`${file}: offline utility crosses network boundary`);
  if (/controller\.ts$/.test(file) && /from ['"](?:pg|drizzle-orm|@fin\/(?:database|financial-engine))/.test(text)) failures.push(`${file}: controller crosses domain boundary`);
  if (/apps\/mobile\//.test(file) && /from ['"](?:openai|pg|@fin\/(?:database|privacy|agent|financial-engine))/.test(text)) failures.push(`${file}: mobile imports server implementation`);
  if (!/\.test\./.test(file) && /console\.(?:log|debug)\(/.test(text)) failures.push(`${file}: avoid payload logging`);
  const imports = [...text.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)].map(m=>m[1]);
  edges.set(path,imports.filter(p=>p.startsWith('.')).map(p=>{
    const base = resolve(dirname(path),p); return sources.find(s=>s===base || s===base+'.ts' || s===base+'.tsx' || s===join(base,'index.ts'));
  }).filter(Boolean));
}
const visited=new Set(), stack=new Set();
function visit(path) {
  if(stack.has(path)) {failures.push(`${relative(root,path)}: circular source dependency`);return;}
  if(visited.has(path))return;
  stack.add(path);for(const child of edges.get(path)??[])visit(child);stack.delete(path);visited.add(path);
}
for(const path of sources)visit(path);
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
else console.info(`Checked ${sources.length} source files: size, boundary, logging and local cycle rules passed.`);
