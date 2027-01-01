import OpenAI from 'openai';
import {zodTextFormat} from 'openai/helpers/zod';
import {z} from 'zod/v3';
import {documentModel,interpreter} from './documents';

// A standalone synthetic fixture. Never accept a path or user-supplied PDF.
function sample(){
  const stream='BT /F1 14 Tf 50 700 Td (Synthetic closing balance CAD 15.00) Tj ET';
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'];
  let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n';
  objects.forEach((body,i)=>{
    xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf+=(i+1)+' 0 obj\n'+body+'\nendobj\n';
  });
  return Buffer.from(pdf+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF').toString('base64');
}
async function main(){
  const api=new OpenAI({maxRetries:0,timeout:110000,logLevel:'off'});
  const model=documentModel();
  await api.models.retrieve(model);
  const check=z.object({closingMinor:z.number().int()}).strict();
  const pdf=await api.responses.create({model,store:false,tools:[],text:{format:zodTextFormat(check,'probe')},
    input:[{role:'user',content:[{type:'input_text',text:'Return closing balance in cents.'},
      {type:'input_file',filename:'synthetic.pdf',file_data:'data:application/pdf;base64,'+sample()}]}]});
  if(check.parse(JSON.parse(pdf.output_text)).closingMinor!==1500)throw Error('Fixture mismatch');
  process.stdout.write('Synthetic inline PDF and structured output accepted by '+model+'\n');
  const result=await interpreter(api)({id:crypto.randomUUID(),alias:1,approved:true,pages:[
    ['CAD Chequing statement 2026-01-01 to 2026-01-31','Opening balance 20.00','Date Description Amount','2026-01-03 Fable Works -5.00'],
    ['2026-01-08 Demo Market -2.00','Closing balance 13.00'],
  ]},AbortSignal.timeout(110000));
  const {rows,openingBalance,closingBalance}=result.extraction;
  if(rows.length!==2||rows[0].amount!==-500||rows[1].amount!==-200||rows[1].page!==2||
    openingBalance!==2000||closingBalance!==1300||rows[0].merchant!=='Fable Works')throw Error('Fixture mismatch');
  process.stdout.write('Synthetic two-page evidence verified. Tokens '+result.inputTokens+' / '+result.outputTokens+'\n');
}
main().catch(()=>{process.stderr.write('Synthetic check failed. Check configuration or evidence.\n');process.exitCode=1;});
