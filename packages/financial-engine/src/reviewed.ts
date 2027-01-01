import {AccountInput,Statement,ReviewedTransactionInput,type Reviewed} from '@fin/api-contracts';
import {validateStatement} from './statement';

export function normalizeReviewed({facts,id,accountId}:Reviewed,identify:(name:string)=>string){
  const {accountType:label,currency,from,to,openingBalance,closingBalance}=facts;
  if(!label||!currency||!from||!to)throw Error('Confirm account type, currency and dates.');
  if((openingBalance===null)!==(closingBalance===null))throw Error('Check both balances.');
  if(!accountId&&closingBalance===null)throw Error('Select an existing account or confirm both balances.');
  if((label==='Credit card'||label==='Line of credit')&&(closingBalance??0)>0)throw Error('Enter outstanding debt as a negative balance.');
  const statement=Statement.parse({from,to,periodSource:'statement',sourceImportId:id,
    openingBalance:openingBalance??undefined,closingBalance:closingBalance??undefined,
    totalDebits:facts.totalDebits??undefined,totalCredits:facts.totalCredits??undefined,
    minimumPayment:facts.minimumPayment??undefined,interestCharges:facts.interestCharges??undefined,
    paymentDue:facts.paymentDue??undefined,outstandingDebt:facts.outstandingDebt??undefined});
  const counts=new Map<string,number>();
  const transactions=facts.rows.map((r,i)=>{
    const {date,amount,category,kind,merchant:name,description}=r;
    if(!date||!amount||!category||!kind)throw Error('Complete row '+(i+1)+'.');
    const merchant=name?identify(name.trim().toUpperCase()):undefined;
    const key=[date,amount,kind,merchant].join('|');
    const occurrence=(counts.get(key)??0)+1;
    counts.set(key,occurrence);
    const parsed=ReviewedTransactionInput.safeParse({accountId:accountId??id,amount,currency,kind,category,date,merchant,occurrence,
      evidence:{sourceImportId:id,verified:true,page:r.page,merchantName:name??undefined,
        description:description??undefined,resolved:r.reason??undefined}});
    if(!parsed.success)throw Error('Check amount sign and remove private text on row '+(i+1)+'.');
    return parsed.data;
  });
  validateStatement(transactions,statement);
  return {transactions,statement,newAccount:accountId?undefined:AccountInput.parse({label,currency,balance:closingBalance,asOf:to})};
}
