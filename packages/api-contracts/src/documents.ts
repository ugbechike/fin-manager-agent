import {z} from 'zod/v3';
import {AccountInput,Category,Currency,Day,Id,Money,TransactionKind} from './domain';
import {safeLine} from './redaction';

export const DocumentPages=z.array(z.array(z.string().min(1).max(500).refine(safeLine)).min(1).max(400)).min(1).max(40)
  .refine(p=>p.flat().length<=600&&JSON.stringify(p).length<=64000&&p.flat().some(line=>/\d/.test(line)));
export const AnalysisInput=z.object({
  approved:z.literal(true),id:Id,alias:z.number().int().min(1).max(15),pages:DocumentPages,
}).strict();
const reason=z.enum(['date','amount','merchant','purpose','duplicate','transfer','repayment','refund','missing','conflict']);
export const ExtractedRow=z.object({
  page:z.number().int().min(1).max(40),line:z.number().int().min(1).max(400),
  date:Day.nullable(),amount:Money.nullable(),merchant:z.string().min(1).max(96).nullable(),
  description:z.string().min(1).max(240).nullable(),category:Category.nullable(),
  kind:TransactionKind.nullable(),reason:reason.nullable(),
}).strict();
export const Interpretation=z.object({
  accountType:AccountInput.shape.label.nullable(),currency:Currency.nullable(),
  from:Day.nullable(),to:Day.nullable(),openingBalance:Money.nullable(),closingBalance:Money.nullable(),
  totalDebits:Money.nullable(),totalCredits:Money.nullable(),outstandingDebt:Money.nullable(),
  interestCharges:Money.nullable(),minimumPayment:Money.nullable(),paymentDue:Day.nullable(),
  rows:z.array(ExtractedRow).min(1).max(200),
  observations:z.array(z.enum(['recurring','possible duplicate','check transfers','check repayment','missing activity','ambiguous','fees'])).max(10),
}).strict();
export const AnalysisResult=z.object({
  id:Id,alias:AnalysisInput.shape.alias,extraction:Interpretation,
  inputTokens:z.number().int().nonnegative(),outputTokens:z.number().int().nonnegative(),
}).strict();
export type AnalysisRequest=z.infer<typeof AnalysisInput>;
export type Analysis=z.infer<typeof AnalysisResult>;
export type ParsedDocument=z.infer<typeof Interpretation>;

export const ReviewedDocument=z.object({
  id:Id,accountId:Id.nullable(),reviewed:z.literal(true),
  facts:Interpretation.omit({observations:true}),
}).strict();
export type Reviewed=z.infer<typeof ReviewedDocument>;
