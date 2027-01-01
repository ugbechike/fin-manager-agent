// Loopback only. No real keys, persistence or external providers.
if (process.env.NODE_ENV !== 'test') throw new Error('Set NODE_ENV=test');
const {createApp} = require('../../apps/api/src/app.ts');
const {InMemoryRepository} = require('../../packages/database/src/state.ts');
const {FinancialManager} = require('../../packages/agent/src/manager.ts');
async function start() {
  const manager = new FinancialManager({client: {
    models: {retrieve: async () => ({})},
    responses: {create: async () => ({status:'completed',output:[],output_text:JSON.stringify({
      message:'Let’s protect your emergency fund. I’ve prepared a goal for review.',
      questions:['Is this the amount you want to save?'],card:'goal',suggestedAction:'goals',
    })})},
  }});
  const app = await createApp({repository:new InMemoryRepository(),manager,verifier:{verify:async()=> 'demo'}});
  await app.listen(3988,'127.0.0.1');
  require('node:http').createServer((req,res)=>{
    if (!req.url.startsWith('/auth/v1/')) return res.writeHead(404).end();
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({access_token:'demo-token',token_type:'bearer',refresh_token:'demo',expires_in:3600,
      user:{email:'qa@example.invalid',id:'00000000-0000-4000-8000-000000000002',
        app_metadata:{},user_metadata:{},aud:'authenticated'}}));
  }).listen(3987,'127.0.0.1');
}
void start();
