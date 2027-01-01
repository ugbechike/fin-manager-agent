import {Body,Controller,Inject,Post,Res,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiOperation} from '@nestjs/swagger';
import type {Response} from 'express';
import {AnalysisInput,AnalysisResult,type AnalysisRequest} from '@fin/api-contracts';
import {Contract,Validate} from '../shared/contract';
import {AuthGuard} from '../security/auth';
import {DocumentService} from './service';

@Controller('documents')
@ApiBearerAuth()
@UseGuards(AuthGuard)
export class DocumentsController{
  constructor(@Inject(DocumentService) private readonly service:DocumentService){}
  @Post('analyse') @ApiOperation({operationId:'analyseDocument'}) @Contract(AnalysisResult,AnalysisInput)
  async analyse(@Body(new Validate(AnalysisInput)) input:AnalysisRequest,@Res({passthrough:true}) response:Response){
    response.setHeader('Cache-Control','no-store');
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    response.once('close',cancel);
    try{return await this.service.analyse(input,controller.signal);}
    finally{response.off('close',cancel);}
  }
}
