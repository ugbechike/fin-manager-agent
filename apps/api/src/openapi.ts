import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { InMemoryRepository } from '@fin/database';
import { createApp } from './app';
async function generate() {
  const app = await createApp({repository:new InMemoryRepository(), verifier:{verify:async()=>{throw new Error('Documentation only');}}});
  const config = new DocumentBuilder().setTitle('Private financial manager').setVersion('0.1.0').addBearerAuth().build();
  const document = SwaggerModule.createDocument(app,config);
  const target = resolve(process.cwd(),'../../docs'); mkdirSync(target,{recursive:true});
  writeFileSync(resolve(target,'openapi.json'),JSON.stringify(document,null,2)+'\n');
  await app.close();
}
generate().catch(error => {console.error('OpenAPI generation failed.', error);process.exitCode=1;});
