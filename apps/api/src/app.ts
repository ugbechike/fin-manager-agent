import 'reflect-metadata';
import { DynamicModule, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createRepository, Repository } from '@fin/database';
import {DocumentService,INTERPRET} from './documents/service';
import {DocumentsController} from './documents/controller';
import { FinancialManager,type Interpreter } from '@fin/agent';
import { FinanceController } from './finance/finance.controller';
import { PlansController } from './finance/plans.controller';
import { FinanceService, REPOSITORY } from './finance/finance.service';
import { MANAGER, PlansService } from './finance/plans.service';
import { AuthGuard, ManagedTokenVerifier, TokenVerifier, VERIFIER } from './security/auth';
import { SafeErrors } from './security/errors';
import { HealthController } from './health.controller';
export type AppOptions = {repository?: Repository; verifier?: TokenVerifier; interpret?:Interpreter; manager?: FinancialManager};
@Module({})
class AppModule {
  static register(options: AppOptions): DynamicModule {
    return {module: AppModule, controllers:[DocumentsController,FinanceController, PlansController, HealthController], providers:[
      DocumentService,{provide:INTERPRET,useFactory:()=>options.interpret??(async()=>{throw Error('Remote document analysis retired');})},
      FinanceService, PlansService, AuthGuard,
      {provide:REPOSITORY,useFactory:() => options.repository ?? createRepository()},
      {provide:VERIFIER,useFactory:() => options.verifier ?? new ManagedTokenVerifier()},
      {provide:MANAGER,useFactory:() => options.manager ?? new FinancialManager()},
    ]};
  }
}
export async function createApp(options: AppOptions = {}) {
  const app = await NestFactory.create(AppModule.register(options), {logger:false,bodyParser:false,abortOnError:false});
  app.use(helmet());
  app.use(json({limit:'512kb',strict:true}));
  app.use(rateLimit({windowMs:60_000,limit:60,standardHeaders:'draft-7',legacyHeaders:false, skip: req => req.method === 'GET' && req.path === '/health',
    message:{statusCode:429,message:'Too many requests. Please wait a minute.'}}));
  if (process.env.NODE_ENV === 'production') {
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    app.use((req: {secure:boolean;method:string;path:string}, res: {status:(n:number)=>{json:(v:unknown)=>void}}, next:()=>void) => {
      if (!req.secure && !(req.method === 'GET' && req.path === '/health')) return res.status(400).json({statusCode:400,message:'HTTPS is required.'});
      next();
    });
  }
  app.useGlobalFilters(new SafeErrors());
  await app.init();
  return app;
}
