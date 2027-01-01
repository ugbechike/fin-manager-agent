import {it,expect,vi} from 'vitest';
import request from 'supertest';
import {InMemoryRepository} from '@fin/database';
import {FinancialManager} from '@fin/agent';
import {understand} from '@fin/api-contracts';
import {previewStatement} from '../../../packages/statement-parser/src';
import {createApp} from '../src/app';
it('takes a reviewed local statement through consent, contextual chat, confirmed records and approval',async()=>{
  const repository=new InMemoryRepository();
  const create=vi.fn().mockResolvedValue({status:'completed',output:[],output_text:JSON.stringify({
    message:'Let’s check the savings target.',questions:['Does that leave enough for your bills?'],card:'goal',suggestedAction:'goals',
  })});
  const manager=new FinancialManager({client:{models:{retrieve:vi.fn()},responses:{create}} as never});
  const app=await createApp({repository,manager,verifier:{verify:async()=> 'test'}});
  const send=(path:string,data:object,method:'post'|'put'='post')=>request(app.getHttpServer())[method](path)
    .set('Authorization','Bearer synthetic').send(data);
  const get=(path:string)=>request(app.getHttpServer()).get(path).set('Authorization','Bearer synthetic');
  try{
    expect((await get('/overview')).body.accounts).toEqual([]);
    const {label,draft,currency}=previewStatement('pdf',[
      'Account type Chequing','Currency CAD','Opening balance 0.00','Closing balance 2900.00',
      'Date Description Amount','2026-06-01 Pay 3000.00','2026-06-15 Netflix PRIVATE -100.00',
    ].join('\n'));
    const {body:account}=await send('/accounts',{label,currency,balance:draft.statement.closingBalance,asOf:'2026-06-30'});
    const batch={statement:draft.statement,transactions:draft.transactions.map(t=>({...t,accountId:account.id}))};
    expect((await send('/imports',batch)).status).toBe(400);
    expect((await send('/imports',{...batch,reviewed:true})).body.added).toBe(2);
    expect((await get('/dashboard')).body.imports).toHaveLength(1);
    const message='I want to save $5000 for an emergency fund by 2028-05-01, $250 per month';
    expect(understand(message)).toMatchObject({target:'5000',purpose:'emergency',monthlyContribution:'250',targetDate:'2028-05-01'});
    expect((await send('/manager',{message,shareWithModel:true})).body.reply.card).toBe('goal');
    expect((await repository.read()).goals).toHaveLength(0);
    await send('/manager',{message:'Is this realistic?',shareWithModel:true});
    const prompt=create.mock.calls[1][0].input[0].content;
    expect(prompt).toContain('emergency');
    expect(JSON.parse(prompt).signals.wantsFeasibility).toBe(true);
    expect(prompt).not.toMatch(/Netflix|PRIVATE|Is this realistic|I want to save/);
    await send('/manager',{message:'Discuss my goals',shareWithModel:false});
    expect(create).toHaveBeenCalledTimes(2);
    expect((await get('/conversations')).body).toHaveLength(3);
    await send('/goals',{currency,target:500000,current:0,purpose:'emergency',targetDate:'2028-05-01',monthlyContribution:25000});
    await send('/baseline',{from:'2026-06-01',to:'2026-06-30',confirmed:true});
    await send('/income',{currency,amountPerPayday:150000,minimumCash:10000,schedule:'semi-monthly',
      anchorDate:'2026-06-15',adjustment:'none',holidays:[]},'put');
    const {body:p}=await send('/plans',{date:'2026-06-30',confirmedBalances:true});
    expect(p.status).toBe('proposed');
    expect((await send('/plans/'+p.id+'/approval',{approved:false})).status).toBe(400);
    expect((await send('/plans/'+p.id+'/approval',{approved:true})).body.status).toBe('approved');
    expect((await get('/overview')).body.plans[0].result.savingsTotal).toBeGreaterThan(0);
  }finally{await app.close();}
});
