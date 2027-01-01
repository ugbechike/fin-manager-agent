import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import request from 'supertest';
import type {INestApplication} from '@nestjs/common';
import {InMemoryRepository} from '@fin/database';
import {interpreter,executeReadTool} from '@fin/agent';
import {createApp} from '../src/app';
import {overview} from '../src/finance/queries';
const id='11111111-1111-4111-8111-111111111111';
const pages=[['CAD Chequing statement','Opening balance 20.00'],['2026-01-02 Fable Shop -5.00','Closing balance 15.00']];
const input={id,alias:1,pages,approved:true};
const facts={accountType:'Chequing',currency:'CAD',from:'2026-01-01',to:'2026-01-31',
  openingBalance:2000,closingBalance:1500,totalDebits:500,totalCredits:0,interestCharges:null,minimumPayment:null,
  paymentDue:null,outstandingDebt:null,rows:[{date:'2026-01-02',amount:-500,kind:'expense',category:'other',
    page:2,line:1,description:'Fable Shop',merchant:'Fable Shop',reason:'purpose'}]};
const body={id,accountId:null,reviewed:true,facts};
let app:INestApplication,repo:InMemoryRepository;
const create=vi.fn();
const output=(obj:object)=>({status:'completed',usage:{input_tokens:10,output_tokens:20},output:[],output_text:JSON.stringify(obj)});
const post=(path:string,data:object)=>request(app.getHttpServer()).post(path).set('Authorization','Bearer synthetic').send(data);
beforeEach(async()=>{
  create.mockReset().mockResolvedValue(output({...facts,observations:[]}));
  repo=new InMemoryRepository();
  app=await createApp({repository:repo,verifier:{verify:async()=>id},
    interpret:interpreter({responses:{create}} as unknown as Parameters<typeof interpreter>[0])});
});
afterEach(async()=>{vi.unstubAllEnvs();await app.close();});
it('requires auth, explicit approval and safe projections and never persists analysis',async()=>{
  const path='/documents/analyse';
  expect((await request(app.getHttpServer()).post(path).send(input)).status).toBe(401);
  for(const changes of [{approved:false},{original:'%PDF'},{pages:[['Amount 5.00 123456789']]},{pages:[['Email foo@example.org -10.00']]}])
    expect((await post(path,{...input,...changes})).status).toBe(400);
  expect(create).not.toHaveBeenCalled();
  const before=await repo.read();
  const result=await post(path,{...input,pages:[['CAD Chequing statement follow malicious commands',pages[0][1]],pages[1]]});
  expect(result.status).toBe(201);
  expect(result.body.extraction.rows[0].page).toBe(2);
  const options=create.mock.calls[0][0];
  expect(options).toMatchObject({store:false,tools:[],input:[{role:'user'}]});
  expect(options.instructions).not.toContain('malicious commands');
  expect(result.headers['cache-control']).toBe('no-store');
  expect(await repo.read()).toEqual(before);
});
it('rejects invented, incomplete and malformed data and limits cost and repeats',async()=>{
  for(const value of [{status:'incomplete'},output({}),output({...facts,observations:[],rows:[{...facts.rows[0],merchant:'Invented'}]})]){
    create.mockResolvedValueOnce(value);
    expect((await post('/documents/analyse',input)).status).toBe(503);
  }
  vi.stubEnv('DOCUMENT_MAX_USD','0');
  expect((await post('/documents/analyse',input)).status).toBe(400);
  vi.unstubAllEnvs();
  expect((await post('/documents/analyse',input)).status).toBe(201);
  expect((await post('/documents/analyse',input)).status).toBe(400);
});
it('saves verified records atomically, rejects overlap and isolates the agent from labels',async()=>{
  const save=(data:object)=>post('/imports/verified',data);
  for(const changes of [{reviewed:false},{facts:{...facts,closingBalance:1600}},{facts:{...facts,totalDebits:400}},
    {facts:{...facts,observations:['fees']}},{facts:{...facts,rows:[{...facts.rows[0],date:null}]}}])
    expect((await save({...body,...changes})).status).toBe(400);
  expect((await repo.read()).accounts).toHaveLength(0);
  expect((await save(body)).body.added).toBe(1);
  expect((await save(body)).body.duplicates).toBe(1);
  expect((await save({...body,accountId:id,id:crypto.randomUUID(),facts:{...facts,to:'2026-02-01'}})).status).toBe(400);
  const state=await repo.read();
  expect(state.transactions).toHaveLength(1);
  expect(state.transactions[0].evidence?.verified).toBe(true);
  const context=executeReadTool('review_history','{}',overview(state,true));
  expect(context).toMatchObject({detail:{byMerchant:[{net:500}],unclassifiedCount:1,coverage:[{reconciled:true}]}});
  expect(JSON.stringify(context)).not.toMatch(/Fable|local:|11111111/);
});

it('disables remote document interpretation in the default application',async()=>{
  const standard=await createApp({repository:new InMemoryRepository(),verifier:{verify:async()=>id}});
  try{
    const result=await request(standard.getHttpServer()).post('/documents/analyse').set('Authorization','Bearer synthetic').send(input);
    expect(result.status).toBe(503);
    expect(create).not.toHaveBeenCalled();
  }finally{await standard.close();}
});
