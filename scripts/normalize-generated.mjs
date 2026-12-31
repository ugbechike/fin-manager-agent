import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
function normalize(dir) {
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const path = join(dir,entry.name);
    if (entry.isDirectory()) normalize(path);
    else if (path.endsWith('.ts')) {
      const source = readFileSync(path,'utf8');
      writeFileSync(path,source.split('\n').map(line=>line.trimEnd()).join('\n').trimEnd()+'\n');
    }
  }
}
normalize('packages/api-client/src/generated');
