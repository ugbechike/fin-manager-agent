import {BadRequestException,Inject,Injectable,ServiceUnavailableException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {type AnalysisRequest,AnalysisInput,AnalysisResult} from '@fin/api-contracts';
import {type Interpreter,maxOutput} from '@fin/agent';
export const INTERPRET=Symbol('INTERPRET');
function limit(name:string,fallback:number){
  const n=Number(process.env[name]??fallback);
  if(!Number.isFinite(n)||n<0)throw new ServiceUnavailableException();
  return n;
}

@Injectable()
export class DocumentService{
  private active=0;
  private spent=0;
  private day='';
  private readonly completed=new Map<string,number>();
  constructor(@Inject(INTERPRET) private readonly run:Interpreter){}
  async analyse(input:AnalysisRequest,disconnect:AbortSignal){
    const req=AnalysisInput.parse(input);
    const now=Date.now(),today=new Date(now).toISOString().slice(0,10);
    if(today!==this.day){this.spent=0;this.day=today;this.completed.clear();}
    const bytes=JSON.stringify(req.pages);
    const fingerprint=createHash('sha256').update(bytes).digest('hex');
    for(const [id,until] of this.completed)if(until<now)this.completed.delete(id);
    if(this.completed.has(fingerprint))throw new BadRequestException('Already analysed recently. Review the existing result.');
    if(this.active>=Math.min(4,limit('DOCUMENT_CONCURRENCY',1)))throw new BadRequestException('Analysis busy. Retry shortly.');
    const priceIn=limit('DOCUMENT_INPUT_USD_PER_MILLION',1);
    const priceOut=limit('DOCUMENT_OUTPUT_USD_PER_MILLION',4);
    const reserve=((Buffer.byteLength(bytes)+req.pages.flat().length*30+6000)*priceIn+maxOutput*priceOut)/1e6;
    if(!reserve||reserve>limit('DOCUMENT_MAX_USD',0.35)||this.spent+reserve>limit('DOCUMENT_DAILY_USD',4))
      throw new BadRequestException('Document budget reached.');
    this.spent+=reserve;
    this.completed.set(fingerprint,now+180000);
    this.active++;
    try{
      const signal=AbortSignal.any([disconnect,AbortSignal.timeout(110000)]);
      signal.throwIfAborted();
      const result=AnalysisResult.parse(await this.run(req,signal));
      signal.throwIfAborted();
      if(result.id!==req.id||result.alias!==req.alias)throw Error('Unexpected document');
      const cost=(result.inputTokens*priceIn+result.outputTokens*priceOut)/1e6;
      if(this.day===today)this.spent+=cost-reserve;
      return result;
    }catch{
      this.completed.delete(fingerprint);
      throw new ServiceUnavailableException();
    }finally{this.active--;}
  }
}
